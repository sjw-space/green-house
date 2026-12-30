package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.auction.application.port.out.FaxAuctionResultSource;
import com.greenhouse.backend.sales.auction.application.port.out.FaxOriginalImageSource;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CollectedAuctionReadService {

  private final FaxAuctionResultSource source;
  private final CollectedAuctionResultRepository results;
  private final FaxOriginalImageSource originals;
  private final BusinessPartnerQueryApi partners;

  public void requireReviewEnabled() {
    if (!source.configured()) throw new NotFoundException("팩스 경매 결과 연동이 설정되지 않았습니다.");
  }

  public FaxAuctionResultGroupPage groups(
      LocalDate from,
      LocalDate to,
      Long auctionHouseId,
      String number,
      boolean review,
      int page,
      int size) {
    if (!source.configured()) return new FaxAuctionResultGroupPage(false, List.of(), false, 0);
    long offset = (long) page * size;
    var result = results.groups(from, to, auctionHouseId, number, review, offset, size);
    var houses =
        partners.getIdentities(
            result.items().stream()
                .map(CollectedAuctionResultRepository.Group::auctionHouseId)
                .filter(Objects::nonNull)
                .toList());
    return new FaxAuctionResultGroupPage(
        true,
        result.items().stream()
            .map(
                group ->
                    response(
                        group,
                        group.auctionHouseId() == null
                            ? null
                            : houses.get(group.auctionHouseId()).name()))
            .toList(),
        offset + size < result.totalElements(),
        result.totalElements());
  }

  /**
   * One group by auction date and house (null for results without one) with its position in the
   * unfiltered group list; 404 when it has no rows.
   */
  public FaxAuctionResultGroupLocation group(LocalDate auctionDate, Long auctionHouseId) {
    if (!source.configured()) throw new NotFoundException("경매 결과를 찾을 수 없습니다.");
    var located =
        results
            .group(auctionDate, auctionHouseId)
            .orElseThrow(() -> new NotFoundException("경매 결과를 찾을 수 없습니다."));
    var group = located.group();
    var house =
        group.auctionHouseId() == null
            ? null
            : partners.getIdentities(List.of(group.auctionHouseId())).get(group.auctionHouseId());
    return new FaxAuctionResultGroupLocation(
        response(group, house == null ? null : house.name()), located.position());
  }

  public FaxResultPage<FaxAuctionResultRow> rows(
      LocalDate date, Long auctionHouseId, String number, ReviewStatus status, int page, int size) {
    if (!source.configured()) return new FaxResultPage<>(false, List.of(), false);
    var items =
        results.rows(
            date,
            auctionHouseId,
            number,
            status == null ? null : status.name(),
            (long) page * size,
            size + 1);
    return new FaxResultPage<>(
        true,
        items.stream()
            .limit(size)
            .map(
                item -> {
                  var row = item.raw();
                  return new FaxAuctionResultRow(
                      item.entered() ? null : item.documentId(),
                      item.entered() ? null : item.path(),
                      item.entered() ? null : item.version(),
                      item.entered() ? null : item.page(),
                      item.entered() ? null : item.row(),
                      row.auctionNumber(),
                      row.marketOriginal(),
                      row.itemName(),
                      item.printedVariety(),
                      row.grade(),
                      row.memo(),
                      null,
                      null,
                      row.quantity(),
                      row.unitPrice(),
                      row.saleAmount(),
                      ReviewStatus.valueOf(item.status()),
                      row.reviewFields(),
                      row.checks(),
                      item.id(),
                      row.shipmentDate(),
                      item.added());
                })
            .toList(),
        items.size() > size);
  }

  public FaxOriginalPage originalPage(long resultId, Integer requestedPage) {
    requireReviewEnabled();
    var result = results.get(resultId);
    int page = requestedPage == null ? result.page() : requestedPage;
    if (result.entered()) throw new NotFoundException("직접 추가한 줄에는 팩스 원본 사진이 없습니다.");
    var image = originals.read(result.documentId(), result.path(), page);
    return new FaxOriginalPage(
        page,
        image.pageCount(),
        image.width(),
        image.height(),
        Base64.getEncoder().encodeToString(image.png()));
  }

  public record FaxOriginalPage(
      int page, int pageCount, int width, int height, String contentBase64) {}

  public enum ReviewStatus {
    MATCH_PENDING,
    REVIEW_REQUIRED,
    CONFIRMED,
    CORRECTION_REQUIRED,
    EXCLUDED
  }

  public record FaxResultPage<T>(boolean sourceConfigured, List<T> items, boolean hasNext) {}

  public record FaxAuctionResultGroupPage(
      boolean sourceConfigured,
      List<FaxAuctionResultGroup> items,
      boolean hasNext,
      long totalElements) {}

  private static FaxAuctionResultGroup response(
      CollectedAuctionResultRepository.Group group, String houseName) {
    return new FaxAuctionResultGroup(
        group.auctionDate(),
        group.auctionHouseId(),
        houseName,
        group.resultCount(),
        group.pendingCount(),
        group.reviewCount(),
        group.confirmedCount(),
        group.excludedCount(),
        group.totalSaleAmount(),
        group.auctionDate() != null && group.auctionHouseId() != null);
  }

  public record FaxAuctionResultGroupLocation(
      FaxAuctionResultGroup group,
      @Schema(description = "필터 없는 묶음 목록에서의 순서(0부터). 목록 페이지를 고를 때 쓴다") long position) {}

  public record FaxAuctionResultGroup(
      LocalDate auctionDate,
      @Schema(nullable = true, description = "결과가 연결된 경매장 거래처. 연결되지 않은 기존 결과는 null")
          Long auctionHouseId,
      @Schema(nullable = true, description = "경매장 거래처 이름") String auctionHouseName,
      @Schema(description = "제외한 줄을 뺀 결과 수") long resultCount,
      long pendingCount,
      long reviewCount,
      long confirmedCount,
      @Schema(description = "제외한 줄 수. 다른 수와 합계에는 들어가지 않는다") long excludedCount,
      @Schema(nullable = true, description = "묶음의 최신 수집 결과에서 판독된 판매금액 합계. 제외한 줄은 뺀다")
          Long totalSaleAmount,
      @Schema(description = "이 묶음에 결과 줄을 직접 추가할 수 있는지") boolean rowAddable) {}

  public record FaxAuctionResultRow(
      @Schema(nullable = true, description = "결과지 문서. 직접 추가한 줄은 결과지 위치(문서·쪽·행)가 없다")
          String documentId,
      String originalPath,
      Integer version,
      Integer pageNumber,
      Integer rowNumber,
      String auctionNumber,
      String marketOriginal,
      String itemName,
      String variety,
      String grade,
      String memo,
      String effectiveItemName,
      String effectiveMemo,
      Long quantity,
      Long unitPrice,
      Long saleAmount,
      ReviewStatus status,
      List<String> reviewFields,
      List<String> checks,
      Long resultId,
      LocalDate shipmentDate,
      @Schema(description = "사람이 직접 추가한 줄인지. 나중에 결과지에서 같은 번호를 읽어도 유지한다") boolean added) {}
}
