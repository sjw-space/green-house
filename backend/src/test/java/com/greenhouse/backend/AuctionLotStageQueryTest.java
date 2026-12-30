package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionDataReader;
import com.greenhouse.backend.sales.auction.application.AuctionTrackingService;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionFollowUpMethod;
import com.greenhouse.backend.sales.auction.domain.AuctionLotReviewStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionLotStage;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLineInput;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionLotReviewItemRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.auction.web.dto.AuctionLotResponse;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** The stage filter must select exactly the lots whose computed stage matches. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuctionLotStageQueryTest extends FarmFixtureIntegrationTest {

  private static final String MARKET = "단계 조회 경매장";
  private static final LocalDate SHIPPED = LocalDate.of(2026, 6, 1);
  private static final LocalDate AUCTION = SHIPPED.plusDays(2);
  private static final LocalDateTime AT = LocalDateTime.of(2026, 6, 3, 1, 0);

  @Autowired AuctionTrackingService trackingService;

  @Autowired AuctionDataReader dataReader;

  @Autowired AuctionShipmentRepository shipmentRepository;

  @Autowired BusinessPartnerRepository partnerRepository;

  @Autowired AuctionLotReviewItemRepository reviewItems;

  @Autowired EntityManager entityManager;

  @Autowired MockMvc mockMvc;

  @Test
  void stageFiltersAgreeWithTheComputedStage() {
    var shipment = shipment();
    var lots =
        List.of(
            lot(shipment, lot -> {}),
            lot(shipment, lot -> lot.inferRoundFailure(AUCTION, 10)),
            lot(shipment, lot -> result(lot, AuctionAttemptStatus.FAILED, 0)),
            lot(shipment, lot -> result(lot, AuctionAttemptStatus.PARTIALLY_SOLD, 4)),
            lot(shipment, lot -> result(lot, AuctionAttemptStatus.RETURN_INFERRED, 0)),
            lot(
                shipment,
                lot -> {
                  result(lot, AuctionAttemptStatus.FAILED, 0);
                  lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, null, "반환", AT);
                }),
            lot(
                shipment,
                lot -> {
                  result(lot, AuctionAttemptStatus.FAILED, 0);
                  lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, null, "재경매", AT);
                }),
            lot(shipment, lot -> result(lot, AuctionAttemptStatus.SOLD, 10)),
            lot(
                shipment,
                lot -> {
                  result(lot, AuctionAttemptStatus.FAILED, 0);
                  lot.decideFollowUp(
                      AuctionFollowUpMethod.AUCTION_DISPOSAL, false, null, "경매장 처리", AT);
                }));
    shipmentRepository.saveAndFlush(shipment);
    entityManager.clear();

    var expected =
        lots.stream()
            .collect(
                Collectors.groupingBy(
                    lot -> trackingService.getLot(lot.getId()).stage(),
                    Collectors.mapping(AuctionShipmentLot::getId, Collectors.toSet())));
    assertThat(expected.keySet()).containsExactlyInAnyOrder(AuctionLotStage.values());
    for (var stage : AuctionLotStage.values()) {
      assertThat(ids(stage, false, false)).as(stage.name()).isEqualTo(expected.get(stage));
    }
    assertThat(ids(null, false, true))
        .containsExactlyInAnyOrderElementsOf(
            union(
                expected.get(AuctionLotStage.AWAITING_AUCTION),
                expected.get(AuctionLotStage.REAUCTION_WAITING)));
    assertThat(ids(null, true, false)).isEqualTo(expected.get(AuctionLotStage.RETURN_PENDING));
    // Slip and matching summaries compute the stage from one batch lookup of results.
    var summaries =
        dataReader.getLotSummaries(lots.stream().map(AuctionShipmentLot::getId).toList());
    expected.forEach(
        (stage, lotIds) ->
            lotIds.forEach(
                id ->
                    assertThat(summaries.get(id).stage()).as("lot " + id).isEqualTo(stage.name())));
  }

  @Test
  void dismissesAReviewOnceWithoutChangingTheLot() throws Exception {
    var shipment = shipment();
    var lot = lot(shipment, it -> result(it, AuctionAttemptStatus.RETURN_INFERRED, 0));
    shipmentRepository.saveAndFlush(shipment);
    var itemId = lot.getOpenReviewItems().getFirst().getId();
    String url = "/api/auction-lots/" + lot.getId() + "/review-items/" + itemId + "/dismiss";

    mockMvc
        .perform(post(url).contentType(MediaType.APPLICATION_JSON).content(reason("경매장에 재경매 확인")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.openReviews.length()").value(0))
        .andExpect(jsonPath("$.data.waitingQuantity").value(10))
        .andExpect(jsonPath("$.data.stage").value("REAUCTION_WAITING"));
    // A retry finds the item closed; the first reason stays.
    mockMvc
        .perform(post(url).contentType(MediaType.APPLICATION_JSON).content(reason("다시 닫기")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("AUCTION_REVIEW_ALREADY_CLOSED"));
    mockMvc
        .perform(post(url).contentType(MediaType.APPLICATION_JSON).content(reason(" ")))
        .andExpect(status().isBadRequest());

    var item = reviewItems.findById(itemId).orElseThrow();
    assertThat(item.getStatus()).isEqualTo(AuctionLotReviewStatus.DISMISSED);
    assertThat(item.getResolutionNote()).isEqualTo("경매장에 재경매 확인");
    assertThat(
            trackingService
                .getLots(null, null, MARKET, null, null, null, true, false, false, null, 0, 20)
                .content())
        .isEmpty();
  }

  @Test
  void listsTheLatestShipmentFirstWhateverTheRegistrationOrder() {
    var newer = shipment();
    var first = lot(newer, lot -> {});
    var second = lot(newer, lot -> {});
    shipmentRepository.saveAndFlush(newer);
    // Registered later, shipped earlier: a past slip entered afterwards.
    var older =
        new AuctionShipment(
            SHIPPED.minusMonths(1), newer.getAuctionHouseId(), PartnerType.AUCTION_HOUSE);
    var past = lot(older, lot -> {});
    shipmentRepository.saveAndFlush(older);

    assertThat(page(0)).containsExactly(second.getId(), first.getId());
    assertThat(page(1)).containsExactly(past.getId());
  }

  private List<Long> page(int page) {
    return trackingService
        .getLots(null, null, MARKET, null, null, null, false, false, false, null, page, 2)
        .content()
        .stream()
        .map(AuctionLotResponse::id)
        .toList();
  }

  private static String reason(String reason) {
    return "{\"reason\": \"%s\"}".formatted(reason);
  }

  private Set<Long> ids(AuctionLotStage stage, boolean returnOnly, boolean waitingOnly) {
    return trackingService
        .getLots(
            null, null, MARKET, null, null, stage, false, returnOnly, waitingOnly, null, 0, 100)
        .content()
        .stream()
        .map(AuctionLotResponse::id)
        .collect(Collectors.toSet());
  }

  private static Set<Long> union(Set<Long> first, Set<Long> second) {
    var all = new HashSet<>(first);
    all.addAll(second);
    return all;
  }

  private AuctionShipment shipment() {
    var market =
        partnerRepository.saveAndFlush(
            new BusinessPartner(MARKET, PartnerType.AUCTION_HOUSE, null, null, null, null));
    return new AuctionShipment(SHIPPED, market.getId(), PartnerType.AUCTION_HOUSE);
  }

  private static AuctionShipmentLot lot(
      AuctionShipment shipment, Consumer<AuctionShipmentLot> history) {
    var lot = new AuctionShipmentLot("난", "단계 품종", "A", 1, 10);
    shipment.addLot(lot);
    history.accept(lot);
    return lot;
  }

  private static void result(AuctionShipmentLot lot, AuctionAttemptStatus status, int sold) {
    lot.recordResult(
        AUCTION,
        null,
        status,
        sold == 0 ? null : List.of(new AuctionResultLineInput("A", sold, 1_000, null, null)),
        null,
        null,
        AT);
  }
}
