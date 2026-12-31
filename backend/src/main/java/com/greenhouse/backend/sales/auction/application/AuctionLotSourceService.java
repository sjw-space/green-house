package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import com.greenhouse.backend.sales.auction.domain.AuctionAttempt;
import com.greenhouse.backend.sales.auction.domain.AuctionAttemptStatus;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.LotLine;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.WorkspaceRow;
import com.greenhouse.backend.sales.document.api.AuctionDocumentAmountApi;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The papers behind a shipped lot: its sales slip and the result sheets of each auction. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AuctionLotSourceService {

  private final AuctionShipmentLotRepository lots;
  private final AuctionDocumentAmountApi documents;
  private final CollectedAuctionResultRepository collected;
  private final FaxAuctionResultSource source;

  public record AuctionLotSources(
      @Schema(nullable = true, description = "출하 품목이 적힌 판매 전표. 전표 없는 출하는 null") Long slipId,
      long auctionHouseId,
      List<AuctionAttemptSource> attempts) {}

  public record AuctionAttemptSource(
      long attemptId,
      @Schema(description = "그 회차의 결과지. 연결된 결과가 없으면 같은 경매일·경매장의 결과지이고, 받은 결과지가 없으면 비어 있다")
          List<AuctionSheet> sheets,
      @Schema(description = "수집 결과와 연결된 결과 행") List<AuctionLineSource> lines) {}

  public record AuctionSheet(
      String documentId,
      @Schema(description = "결과지 사진을 여는 수집 결과") long resultId,
      @Schema(description = "먼저 볼 쪽") int page) {}

  public record AuctionLineSource(
      long lineId,
      long resultId,
      String auctionNumber,
      @Schema(nullable = true, description = "결과지에서의 위치. 직접 추가한 줄은 null")
          AuctionSheetPosition position) {}

  public AuctionLotSources sources(long lotId) {
    var lot =
        lots.findWithDetailsById(lotId)
            .orElseThrow(() -> new NotFoundException("출하 품목을 찾을 수 없습니다."));
    var shipment = lot.getShipment();
    long house = shipment.getAuctionHouseId();
    // An inferred return is not an auction, so no sheet belongs to it.
    var attempts =
        lot.getAttempts().stream()
            .filter(attempt -> !attempt.isCancelledInference())
            .filter(attempt -> attempt.getAttemptStatus() != AuctionAttemptStatus.RETURN_INFERRED)
            .sorted(AuctionAttempt.CHRONOLOGICAL_ORDER)
            .toList();
    var lines = lines(lotId);
    var linkedSheets =
        attempts.stream()
            .collect(
                Collectors.toMap(
                    AuctionAttempt::getId,
                    attempt -> sheets(lines.getOrDefault(attempt.getId(), List.of()))));
    var datesWithoutSheet =
        attempts.stream()
            .filter(attempt -> linkedSheets.get(attempt.getId()).isEmpty())
            .map(AuctionAttempt::getAuctionDate)
            .distinct()
            .toList();
    var daySheets =
        source.configured()
            ? collected.daySheets(house, datesWithoutSheet).stream()
                .collect(
                    Collectors.groupingBy(
                        CollectedAuctionResultRepository.DaySheet::auctionDate,
                        Collectors.mapping(
                            day -> new AuctionSheet(day.documentId(), day.resultId(), day.page()),
                            Collectors.toList())))
            : Map.<LocalDate, List<AuctionSheet>>of();
    return new AuctionLotSources(
        documents.findDocumentIdsByShipmentIds(List.of(shipment.getId())).get(shipment.getId()),
        house,
        attempts.stream()
            .map(
                attempt -> {
                  var linked = linkedSheets.get(attempt.getId());
                  return new AuctionAttemptSource(
                      attempt.getId(),
                      linked.isEmpty()
                          ? daySheets.getOrDefault(attempt.getAuctionDate(), List.of())
                          : linked,
                      lines.getOrDefault(attempt.getId(), List.of()));
                })
            .toList());
  }

  private Map<Long, List<AuctionLineSource>> lines(long lotId) {
    var links = collected.lotLines(lotId);
    var rows =
        collected
            .workspaceRowsByIds(links.stream().map(LotLine::resultId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(row -> row.current().id(), Function.identity()));
    return links.stream()
        .collect(
            Collectors.groupingBy(
                LotLine::attemptId,
                Collectors.mapping(
                    link -> line(link, rows.get(link.resultId())), Collectors.toList())));
  }

  private static AuctionLineSource line(LotLine link, WorkspaceRow row) {
    return new AuctionLineSource(
        link.lineId(),
        link.resultId(),
        row.values().auctionNumber(),
        AuctionSheetPosition.of(row.current()));
  }

  private List<AuctionSheet> sheets(List<AuctionLineSource> lines) {
    if (!source.configured()) return List.of();
    var sheets = new LinkedHashMap<String, AuctionSheet>();
    for (var line : lines) {
      var position = line.position();
      if (position != null)
        sheets.putIfAbsent(
            position.documentId(),
            new AuctionSheet(position.documentId(), line.resultId(), position.page()));
    }
    return List.copyOf(sheets.values());
  }
}
