package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.config.TimeConfig;
import com.greenhouse.backend.notification.api.NotificationTargetState;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AtAuctionObservationService;
import com.greenhouse.backend.sales.auction.application.AuctionNotificationTargetReader;
import com.greenhouse.backend.sales.auction.application.AuctionNotificationTypes;
import com.greenhouse.backend.sales.auction.application.AuctionWindowExpiryService;
import com.greenhouse.backend.sales.auction.domain.AtAuctionObservation;
import com.greenhouse.backend.sales.auction.domain.AtAuctionObservation.Source;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.domain.AuctionFollowUpMethod;
import com.greenhouse.backend.sales.auction.domain.AuctionResultLineInput;
import com.greenhouse.backend.sales.auction.domain.AuctionShipment;
import com.greenhouse.backend.sales.auction.domain.AuctionShipmentLot;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentRepository;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.sql.ResultSet;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

@Tag("work-e2e")
class AuctionWindowExpiryPostgresE2ETest extends WorkE2ETestBase {

  private static final LocalDateTime AT = LocalDateTime.of(2026, 1, 1, 0, 0);

  @Autowired AuctionWindowExpiryService expiry;
  @Autowired AtAuctionObservationService observations;
  @Autowired BusinessPartnerRepository partners;
  @Autowired AuctionShipmentRepository shipments;
  @Autowired JdbcTemplate jdbc;
  @Autowired Clock clock;
  @Autowired AuctionNotificationTargetReader targetReader;

  /** Review item targets of today's expiry notification, by lot. */
  private Map<Long, String> expiryTargets(Set<Long> lotIds) {
    var refs = new HashMap<Long, String>();
    jdbc.query(
        """
        SELECT t.ref, i.lot_id FROM notification_targets t
          JOIN notification_events e ON e.id = t.notification_id
          JOIN auction_lot_review_items i ON t.ref = i.lot_id || ':' || i.id
         WHERE e.type = 'AUCTION_WINDOW_EXPIRED' AND t.kind = 'AUCTION_REVIEW_ITEM'
        """,
        (ResultSet rs) -> {
          long lot = rs.getLong("lot_id");
          if (lotIds.contains(lot)) refs.put(lot, rs.getString("ref"));
        });
    return refs;
  }

  @Test
  void opensOneExpiryPerLotWhoseWindowEndedByRoundsOrAge() {
    var today = TimeConfig.farmToday(clock);
    long held = house();
    long unrecorded = house();
    // Six held days after the shipment end the window at the sixth; a later day does not count.
    observations.store(
        held,
        Source.STATISTICS,
        Instant.now(),
        List.of(18, 16, 14, 12, 10, 8, 6).stream()
            .map(days -> new AtAuctionObservation(today.minusDays(days), true, 10L))
            .toList());

    long roundsEnded = lot(held, today.minusDays(20), lot -> {});
    long roundsOpen = lot(held, today.minusDays(9), lot -> {});
    long reauctioned =
        lot(
            held,
            today.minusDays(20),
            lot -> {
              lot.recordResult(
                  today.minusDays(18), null, AuctionAttemptStatus.FAILED, null, null, null, AT);
              lot.decideFollowUp(AuctionFollowUpMethod.REAUCTION, false, null, "재경매", AT);
            });
    long farmReturn =
        lot(
            held,
            today.minusDays(20),
            lot -> {
              lot.recordResult(
                  today.minusDays(18), null, AuctionAttemptStatus.FAILED, null, null, null, AT);
              lot.decideFollowUp(AuctionFollowUpMethod.FARM_RETURN, false, null, "반환", AT);
            });
    long sold =
        lot(
            held,
            today.minusDays(20),
            lot ->
                lot.recordResult(
                    today.minusDays(18),
                    null,
                    AuctionAttemptStatus.SOLD,
                    List.of(new AuctionResultLineInput(null, 10, 100, null, null)),
                    null,
                    null,
                    AT));
    // Without any recorded auction day the 30-day age limit ends the window.
    long ageEnded = lot(unrecorded, today.minusDays(31), lot -> {});
    long ageOpen = lot(unrecorded, today.minusDays(30), lot -> {});

    var mine = Set.of(roundsEnded, roundsOpen, reauctioned, farmReturn, sold, ageEnded, ageOpen);
    expiry.expire(6, 5L);

    assertThat(windowEnds(mine))
        .containsExactlyInAnyOrderEntriesOf(
            Map.of(
                roundsEnded, today.minusDays(8),
                reauctioned, today.minusDays(8),
                ageEnded, today.minusDays(1)));
    // The window ends once: a later run opens nothing more for these lots.
    expiry.expire(6, 5L);
    assertThat(windowEnds(mine)).hasSize(3);
    assertThat(
            jdbc.queryForObject(
                """
                SELECT count(*) FROM auction_lot_review_items
                 WHERE review_type = 'WINDOW_EXPIRED' AND status = 'OPEN' AND rule_version = 5
                   AND lot_id IN (?, ?, ?)
                """,
                Long.class,
                roundsEnded,
                reauctioned,
                ageEnded))
        .isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "SELECT waiting_quantity FROM auction_shipment_lots WHERE id = ?",
                Integer.class,
                roundsEnded))
        .isEqualTo(10);

    // The day's notification points at each opened item, and the auction module judges them.
    var targets = expiryTargets(Set.of(roundsEnded, reauctioned, ageEnded));
    assertThat(targets).hasSize(3);
    assertThat(targetReader.read(AuctionNotificationTypes.REVIEW_ITEM, targets.values()))
        .containsOnlyKeys(targets.values())
        .allSatisfy((ref, state) -> assertThat(state).isEqualTo(NotificationTargetState.OPEN));
    // The detail shows each item by its lot, in one batch.
    assertThat(targetReader.describe(AuctionNotificationTypes.REVIEW_ITEM, targets.values()))
        .containsOnlyKeys(targets.values())
        .allSatisfy(
            (ref, facts) ->
                assertThat(facts)
                    .containsKeys("shipmentDate", "itemName", "quantity", "windowEndDate"));
    assertThat(
            targetReader
                .describe(AuctionNotificationTypes.REVIEW_ITEM, List.of(targets.get(roundsEnded)))
                .get(targets.get(roundsEnded)))
        .containsEntry("windowEndDate", today.minusDays(8).toString());

    // The window ends once: the database keeps a second expiry item out even once resolved.
    jdbc.update(
        """
        UPDATE auction_lot_review_items
           SET status = 'RESOLVED', resolution = 'RESULT', resolved_at = now()
         WHERE lot_id = ?
        """,
        roundsEnded);
    assertThat(
            targetReader.read(
                AuctionNotificationTypes.REVIEW_ITEM,
                List.of(targets.get(roundsEnded), roundsEnded + ":0", "broken")))
        .containsExactlyEntriesOf(Map.of(targets.get(roundsEnded), NotificationTargetState.CLOSED));
    assertThatThrownBy(
            () ->
                jdbc.update(
                    """
                    INSERT INTO auction_lot_review_items (
                      id, version, lot_id, review_type, status, reason, opened_at,
                      window_end_date, rule_version, created_at, updated_at)
                    VALUES (nextval('auction_lot_review_items_id_seq'), 0, ?, 'WINDOW_EXPIRED',
                      'OPEN', '중복', now(), CURRENT_DATE, 5, now(), now())
                    """,
                    roundsEnded))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("uk_auction_lot_review_window_expired");
  }

  private long house() {
    return partners
        .saveAndFlush(
            new BusinessPartner(
                "기간 " + UUID.randomUUID(), PartnerType.AUCTION_HOUSE, null, null, null, null))
        .getId();
  }

  private long lot(long houseId, LocalDate shipped, Consumer<AuctionShipmentLot> history) {
    var shipment = new AuctionShipment(shipped, houseId, PartnerType.AUCTION_HOUSE);
    var lot = new AuctionShipmentLot("난", "품종", null, null, 10);
    history.accept(lot);
    shipment.addLot(lot);
    shipments.saveAndFlush(shipment);
    return lot.getId();
  }

  private Map<Long, LocalDate> windowEnds(Set<Long> lotIds) {
    var ends = new HashMap<Long, LocalDate>();
    jdbc.query(
        "SELECT lot_id, window_end_date FROM auction_lot_review_items"
            + " WHERE review_type = 'WINDOW_EXPIRED'",
        row -> {
          long lotId = row.getLong("lot_id");
          if (lotIds.contains(lotId))
            ends.put(lotId, row.getObject("window_end_date", LocalDate.class));
        });
    return ends;
  }
}
