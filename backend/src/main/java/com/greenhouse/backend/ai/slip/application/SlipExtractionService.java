package com.greenhouse.backend.ai.slip.application;

import static com.greenhouse.backend.ai.slip.application.SlipFieldReview.Field.*;

import com.greenhouse.backend.ai.api.AgentException;
import com.greenhouse.backend.ai.slip.application.SlipFieldReview.Cause;
import com.greenhouse.backend.ai.slip.application.port.out.AgentRuntimePort;
import com.greenhouse.backend.ai.tool.application.AgentToolGateway;
import com.greenhouse.backend.common.image.UploadImage;
import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import jakarta.validation.Validator;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.Semaphore;
import kr.co.slip.api.DocumentForm;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class SlipExtractionService {
  private final AgentRuntimePort runtime;
  private final AgentToolGateway tools;
  private final Validator validator;
  private final SlipPriceCheck priceCheck;
  private final long defaultAuctionPartnerId;
  private final Semaphore slot = new Semaphore(1);

  public SlipExtractionService(
      AgentRuntimePort runtime,
      AgentToolGateway tools,
      Validator validator,
      DirectPriceHistoryApi priceHistory,
      @Value("${app.ai.default-auction-partner-id:0}") long defaultAuctionPartnerId) {
    this.runtime = runtime;
    this.tools = tools;
    this.validator = validator;
    this.priceCheck = new SlipPriceCheck(priceHistory);
    if (defaultAuctionPartnerId < 0)
      throw new IllegalArgumentException(
          "Default auction partner ID must be positive or zero (disabled)");
    this.defaultAuctionPartnerId = defaultAuctionPartnerId;
  }

  public SlipExtractionResult extract(String actor, String contentType, byte[] image) {
    UploadImage.validate(contentType, image);
    if (!slot.tryAcquire())
      throw new AgentException(429, "AI_BUSY", "다른 전표를 읽고 있습니다. 잠시 후 다시 시도해주세요.");
    String requestId = UUID.randomUUID().toString();
    long started = System.nanoTime();
    boolean success = false;
    try (var scope = tools.open(requestId, actor)) {
      var result = runtime.extract(requestId, scope.token(), contentType, image);
      var validated = validate(requestId, result, scope);
      success = true;
      return validated;
    } finally {
      slot.release();
      LoggerFactory.getLogger(SlipExtractionService.class)
          .info(
              "ai_slip requestId={} durationMs={} success={}",
              requestId,
              (System.nanoTime() - started) / 1000000,
              success);
    }
  }

  SlipExtractionResult validate(
      String requestId, SlipModelResult result, AgentToolGateway.Scope scope) {
    return validate(requestId, result, scope, DocumentForm.UNKNOWN);
  }

  SlipExtractionResult validate(
      String requestId, SlipModelResult result, AgentToolGateway.Scope scope, DocumentForm form) {
    if (result == null || !validator.validate(result).isEmpty())
      throw new AgentException(502, "AI_INVALID_RESULT", "인식 결과 형식이 올바르지 않습니다. 다시 시도해주세요.");
    var warnings = new ArrayList<>(result.warnings());
    var reviews = new SlipReviews();
    for (var review : result.reviewFields()) {
      if (review.field().itemField() != (review.itemIndex() != null)
          || (review.itemIndex() != null && review.itemIndex() >= result.items().size()))
        throw new AgentException(502, "AI_INVALID_RESULT", "확인 대상 항목이 올바르지 않습니다.");
      reviews.add(review.field(), review.itemIndex(), review.cause(), review.reason());
    }
    SalesType type = result.salesType() == null ? null : SalesType.valueOf(result.salesType());
    String date = result.saleDate();
    if (date != null)
      try {
        if (!LocalDate.parse(date).toString().equals(date)) throw new IllegalArgumentException();
      } catch (RuntimeException e) {
        date = null;
        warnings.add("판매일·출하일을 확인해주세요.");
      }
    if (date == null) reviews.add(SALE_DATE, null, Cause.MISSING, "판매일·출하일 확인 필요");
    boolean fixedConsignmentPartner =
        form == DocumentForm.CONSIGNMENT_RECEIPT
            && type == SalesType.AUCTION
            && (result.partnerName() == null || result.partnerName().isBlank());
    BusinessPartnerQueryApi.Option partner;
    List<NameIndex.Candidate<BusinessPartnerQueryApi.Option>> partnerCandidates = List.of();
    if (fixedConsignmentPartner) {
      partner = scope.lookupPartnerById(defaultAuctionPartnerId);
      if (partner != null
          && (!partner.active()
              || partner.partnerType() != PartnerType.AUCTION_HOUSE
              || partner.name() == null
              || partner.name().isBlank())) partner = null;
      if (partner != null) reviews.remove(PARTNER, null);
    } else {
      var proposed = scope.partner(result.partnerId());
      if (proposed != null && (!proposed.active() || proposed.partnerType() == null))
        proposed = null;
      if (proposed != null && !fits(proposed, type)) {
        proposed = null;
        warnings.add("전표 가격 기재 여부와 거래처 유형 불일치·거래처 확인 필요");
      }
      var link =
          SlipNameLink.of(
              result.partnerName() == null
                  ? NameIndex.none()
                  : scope.partnerNames().match(result.partnerName(), p -> fits(p, type)),
              proposed,
              BusinessPartnerQueryApi.Option::id);
      partner = link.linked();
      partnerCandidates = link.candidates();
      if (link.review() == SlipNameLink.Review.CONFLICT)
        reviews.add(PARTNER, null, Cause.MISMATCH, "사진의 거래처명과 선택 후보 불일치");
      if (link.review() == SlipNameLink.Review.DIFFERENT_TEXT && result.partnerName() != null)
        reviews.add(PARTNER, null, Cause.UNCLEAR, "사진 표기와 등록 거래처명이 다름");
    }
    if (partner == null) reviews.add(PARTNER, null, Cause.MISSING, "거래처 직접 선택 필요");
    if (type == null) reviews.add(SALES_TYPE, null, Cause.MISSING, "가격 기재 여부·판매 유형 확인 필요");
    if (result.items().stream().anyMatch(Objects::isNull))
      throw new AgentException(502, "AI_INVALID_RESULT", "품목 인식 결과가 올바르지 않습니다.");
    var corrector = new SlipRowCorrector(type, reviews);
    var noteCorrections = new ArrayList<SlipCorrection>();
    var items = new ArrayList<SlipExtractionResult.Item>();
    for (var row : corrector.correct(result)) {
      var item = row.read;
      var link =
          SlipNameLink.of(
              row.itemName == null ? NameIndex.none() : scope.varietyNames().match(row.itemName),
              scope.variety(row.varietyId),
              VarietySearchApi.Option::id);
      var variety = link.linked();
      if (link.review() == SlipNameLink.Review.CONFLICT)
        reviews.add(ITEM_NAME, row.index, Cause.MISMATCH, "사진의 품종명과 선택 후보 불일치");
      if (link.review() == SlipNameLink.Review.DIFFERENT_TEXT)
        reviews.add(ITEM_NAME, row.index, Cause.UNCLEAR, "사진 표기와 등록 품종명이 다름");
      if (variety == null) reviews.add(ITEM_NAME, row.index, Cause.MISSING, "품종 매칭 확인 필요");
      var notes = new ArrayList<>(row.traits);
      for (String note : link.notes()) {
        String sized = SlipSpecNotation.withPot(note, row.spec);
        if (sized == null) notes.add(note);
        else {
          noteCorrections.add(
              new SlipCorrection(
                  GRADE, row.index, row.spec, SlipCorrection.Rule.NOTATION, "품종명 옆 큰 분·작은 분 표시"));
          row.spec = sized;
        }
      }
      String memo = SlipNameLink.memoWithNotes(item.memo(), notes);
      if (!Objects.equals(memo, item.memo()))
        noteCorrections.add(
            new SlipCorrection(
                ITEM_MEMO,
                row.index,
                item.memo(),
                SlipCorrection.Rule.NOTATION,
                row.traits.isEmpty() ? "품종명 옆 부가 설명" : "규격 칸의 특성"));
      if (row.quantity == null) reviews.add(QUANTITY, row.index, Cause.MISSING, "수량 확인 필요");
      if (type == SalesType.DIRECT && row.unitPrice == null)
        reviews.add(UNIT_PRICE, row.index, Cause.MISSING, "단가 확인 필요");
      items.add(
          new SlipExtractionResult.Item(
              variety == null ? row.itemName : variety.name(),
              variety == null ? row.genus : variety.genus(),
              variety == null ? null : variety.id(),
              item.itemName(),
              item.genus(),
              row.spec,
              row.unit,
              row.boxes,
              item.looseQuantity(),
              row.quantity,
              row.unitPrice,
              item.amount(),
              row.quantity != null && row.unitPrice != null
                  ? (long) row.quantity * row.unitPrice
                  : null,
              memo,
              item.mark(),
              link.candidates().stream()
                  .map(
                      c ->
                          new SlipExtractionResult.NameCandidate(
                              c.value().id(), c.value().name(), c.value().genus(), c.kind()))
                  .toList()));
    }
    if (type == SalesType.DIRECT)
      priceCheck.check(items, date == null ? null : LocalDate.parse(date), reviews);
    var corrections = new ArrayList<>(corrector.corrections());
    corrections.addAll(noteCorrections);
    return new SlipExtractionResult(
        requestId,
        type,
        date,
        partner == null ? result.partnerName() : partner.name(),
        partner == null ? null : partner.id(),
        result.partnerName(),
        result.memo(),
        List.copyOf(items),
        List.copyOf(warnings),
        result.confidence(),
        result.imageLongEdge(),
        result.attempts(),
        reviews.list(),
        List.copyOf(corrections),
        corrector.sharedQuantities(),
        partnerCandidates.stream()
            .map(
                c ->
                    new SlipExtractionResult.NameCandidate(
                        c.value().id(), c.value().name(), null, c.kind()))
            .toList());
  }

  private static boolean fits(BusinessPartnerQueryApi.Option partner, SalesType type) {
    return type == null
        || (partner.partnerType() == PartnerType.AUCTION_HOUSE) == (type == SalesType.AUCTION);
  }
}
