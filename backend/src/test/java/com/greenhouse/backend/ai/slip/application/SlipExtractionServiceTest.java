package com.greenhouse.backend.ai.slip.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.greenhouse.backend.ai.RegisteredNames;
import com.greenhouse.backend.ai.api.AgentException;
import com.greenhouse.backend.ai.slip.application.port.out.AgentRuntimePort;
import com.greenhouse.backend.ai.tool.application.AgentToolGateway;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.SalesType;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerInfo;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import jakarta.validation.Validation;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.*;
import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import javax.imageio.ImageIO;
import kr.co.slip.api.DocumentForm;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.provider.Arguments;

class SlipExtractionServiceTest {
  @Test
  void keepsUniquePrefixCandidatesSourceReadingsAndRequiredReviews() {
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(3L, "대구 싱싱", PartnerType.WHOLESALE, true));
    var varieties =
        RegisteredNames.varieties(new VarietySearchApi.Option(5L, "하니 문", "테스트속", true));
    var tools = new AgentToolGateway(varieties, partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("short-fragment", "worker")) {
      String authorization = "Bearer " + scope.token();
      tools.execute(
          authorization, "search_partners", new AgentToolGateway.Arguments("대구 상상", null, null));
      tools.execute(
          authorization, "search_varieties", new AgentToolGateway.Arguments("하니 몬", null, null));
      var partnerReview =
          new SlipFieldReview(
              SlipFieldReview.Field.PARTNER,
              null,
              "거래처 판독 보정·확인 필요",
              SlipFieldReview.Cause.UNCLEAR);
      var varietyReview =
          new SlipFieldReview(
              SlipFieldReview.Field.ITEM_NAME, 0, "품종 판독 보정·확인 필요", SlipFieldReview.Cause.UNCLEAR);
      var model =
          new SlipModelResult(
              "DIRECT",
              "2026-10-21",
              "대구 상상",
              3L,
              null,
              List.of(
                  new SlipModelResult.Item(
                      "하니 몬", "테스트속", 5L, null, null, null, null, 1, 10, 10L, null, List.of(),
                      null)),
              List.of(),
              List.of(),
              80,
              1024,
              1,
              List.of(partnerReview, varietyReview));
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var result = service.validate("short-fragment", model, scope);
      assertThat(result.partnerId()).isEqualTo(3L);
      assertThat(result.partnerName()).isEqualTo("대구 싱싱");
      assertThat(result.rawPartnerName()).isEqualTo("대구 상상");
      assertThat(result.items().getFirst().varietyId()).isEqualTo(5L);
      assertThat(result.items().getFirst().rawItemName()).isEqualTo("하니 몬");
      assertThat(result.reviewFields())
          .filteredOn(r -> r.field() != SlipFieldReview.Field.SALE_DATE)
          .extracting(SlipFieldReview::reason)
          .satisfiesExactlyInAnyOrder(
              reason -> assertThat(reason).contains(partnerReview.reason()),
              reason -> assertThat(reason).contains(varietyReview.reason()));
    }
  }

  @Test
  void movesGradeCellTraitsToTheMemoAndJoinsThePotSizeBesideTheName() {
    var varieties = RegisteredNames.varieties(new VarietySearchApi.Option(1L, "가람 핑크", "속", true));
    var partners = RegisteredNames.partners();
    var tools = new AgentToolGateway(varieties, partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var items =
          Stream.of(
                  new String[] {"가람핑크", "(실생)", "종료"},
                  new String[] {"가람핑크", "실생", "실생"},
                  new String[] {"가람핑크(小)", "4대", null},
                  new String[] {"가람핑크(진핑크)", "2대이상(노랑끈)", null})
              .map(
                  cell ->
                      new SlipModelResult.Item(
                          cell[0], null, null, cell[1], null, null, null, 7, 100, 700L, cell[2],
                          null, null))
              .toList();
      var result =
          service.validate(
              "r",
              new SlipModelResult(
                  "DIRECT", null, null, null, null, items, null, List.of(), 90, 1024, 1, List.of()),
              scope);
      assertThat(result.items())
          .extracting(SlipExtractionResult.Item::spec, SlipExtractionResult.Item::memo)
          .containsExactly(
              tuple(null, "종료, 실생"),
              tuple(null, "실생"),
              tuple("소 4", null),
              tuple("2대~", "노랑끈, 진핑크"));
      assertThat(result.corrections())
          .contains(
              new SlipCorrection(
                  SlipFieldReview.Field.GRADE,
                  2,
                  "4대",
                  SlipCorrection.Rule.NOTATION,
                  "품종명 옆 큰 분·작은 분 표시"),
              new SlipCorrection(
                  SlipFieldReview.Field.ITEM_MEMO,
                  0,
                  "종료",
                  SlipCorrection.Rule.NOTATION,
                  "규격 칸의 특성"));
    }
  }

  @Test
  void linksExactNamesOnItsOwnAndOffersCandidatesForTheRest() {
    var varieties =
        RegisteredNames.varieties(
            new VarietySearchApi.Option(1L, "가람 핑크", "속", true),
            new VarietySearchApi.Option(2L, "나래(중투)", "속", true),
            new VarietySearchApi.Option(3L, "다솜", "속", false));
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(1L, "하늘", PartnerType.WHOLESALE, true),
            new BusinessPartnerQueryApi.Option(2L, "하늘", PartnerType.AUCTION_HOUSE, true));
    var tools = new AgentToolGateway(varieties, partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var items =
          Stream.of("가람핑크(실생)", "나래(중투)", "다솜(7)", "가람", "전혀 다름")
              .map(
                  name ->
                      new SlipModelResult.Item(
                          name, null, null, null, null, null, null, 7, 100, 700L, "메모", null, null))
              .toList();
      var result =
          service.validate(
              "r",
              new SlipModelResult(
                  "DIRECT",
                  "2026-01-15",
                  "하 늘",
                  null,
                  null,
                  items,
                  null,
                  List.of(),
                  90,
                  1024,
                  1,
                  List.of()),
              scope);
      assertThat(result.partnerId()).isEqualTo(1L);
      assertThat(result.items())
          .extracting(SlipExtractionResult.Item::varietyId)
          .containsExactly(1L, 2L, 3L, null, null);
      assertThat(result.items())
          .extracting(SlipExtractionResult.Item::memo)
          .containsExactly("메모, 실생", "메모", "메모", "메모", "메모");
      assertThat(result.items().get(3).varietyCandidates())
          .extracting(SlipExtractionResult.NameCandidate::id)
          .containsExactly(1L);
      assertThat(result.items().get(4).varietyCandidates()).isEmpty();
      assertThat(result.reviewFields())
          .extracting(SlipFieldReview::field, SlipFieldReview::itemIndex)
          .containsExactly(
              tuple(SlipFieldReview.Field.ITEM_NAME, 3), tuple(SlipFieldReview.Field.ITEM_NAME, 4));
      assertThat(scope.calls()).isZero();
    }
  }

  @Test
  void leavesTheLinkOpenWhenTheModelChoiceContradictsTheWrittenName() {
    var varieties =
        RegisteredNames.varieties(
            new VarietySearchApi.Option(1L, "가람", "속", true),
            new VarietySearchApi.Option(2L, "가람 핑크", "속", true));
    var tools =
        new AgentToolGateway(varieties, RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      tools.execute(
          "Bearer " + scope.token(),
          "search_varieties",
          new AgentToolGateway.Arguments("가람", null, null));
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var item =
          new SlipModelResult.Item(
              "가람", null, 2L, null, null, null, null, 7, 100, 700L, null, null, null);
      var result =
          service.validate(
              "r",
              new SlipModelResult(
                  "DIRECT",
                  "2026-01-15",
                  null,
                  null,
                  null,
                  List.of(item),
                  null,
                  List.of(),
                  90,
                  1024,
                  1,
                  List.of()),
              scope);
      assertThat(result.items().getFirst().varietyId()).isNull();
      assertThat(result.items().getFirst().varietyCandidates())
          .extracting(SlipExtractionResult.NameCandidate::id)
          .containsExactly(1L, 2L);
    }
  }

  static Stream<Arguments> arithmeticChecks() {
    return Stream.of(
        Arguments.of(50, 2, 100, 3000, 300000L, false, false),
        Arguments.of(50, 2, 99, 3000, 297000L, true, false),
        Arguments.of(50, 2, 100, 3000, 299000L, false, true),
        Arguments.of(50, 2, 99, 3000, 300000L, true, true),
        Arguments.of(null, 2, 100, 3000, 299000L, false, true),
        Arguments.of(50, null, 100, 3000, 299000L, false, true),
        Arguments.of(50, 2, 99, null, 300000L, true, false),
        Arguments.of(50, 2, 99, 3000, null, true, false),
        Arguments.of(50, 2, null, 3000, 300000L, false, false),
        Arguments.of(50, 2, 100, 0, 0L, false, false),
        Arguments.of(Integer.MAX_VALUE, 2, 1, 1, 1L, true, false),
        Arguments.of(
            1,
            Integer.MAX_VALUE,
            Integer.MAX_VALUE,
            Integer.MAX_VALUE,
            4611686014132420609L,
            false,
            false));
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.MethodSource("arithmeticChecks")
  void checksQuantityAndAmountIndependentlyAndFillsOnlyBlankQuantities(
      Integer unit,
      Integer boxes,
      Integer quantity,
      Integer unitPrice,
      Long amount,
      boolean quantityMismatch,
      boolean amountMismatch) {
    var tools =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var item =
          new SlipModelResult.Item(
              "하니문", null, null, null, unit, boxes, null, quantity, unitPrice, amount, null,
              List.of(), null);
      var raw =
          new SlipModelResult(
              "DIRECT",
              "2026-10-15",
              null,
              null,
              null,
              List.of(item),
              List.of(),
              List.of(),
              95,
              1024,
              1,
              List.of());
      var result = service.validate("r", raw, scope);
      var actual = result.items().getFirst();
      assertThat(actual.unit()).isEqualTo(unit);
      assertThat(actual.boxes()).isEqualTo(boxes);
      assertThat(actual.quantity()).isEqualTo(quantity == null ? Integer.valueOf(100) : quantity);
      assertThat(actual.unitPrice()).isEqualTo(unitPrice);
      assertThat(actual.amount()).isEqualTo(amount);
      for (var field :
          List.of(
              SlipFieldReview.Field.UNIT,
              SlipFieldReview.Field.BOXES,
              SlipFieldReview.Field.QUANTITY))
        assertThat(
                result.reviewFields().stream()
                    .anyMatch(
                        r ->
                            r.field() == field
                                && Integer.valueOf(0).equals(r.itemIndex())
                                && r.reason().contains("단위 × 상자 수")))
            .isEqualTo(quantityMismatch);
      for (var field :
          List.of(
              SlipFieldReview.Field.QUANTITY,
              SlipFieldReview.Field.UNIT_PRICE,
              SlipFieldReview.Field.AMOUNT))
        assertThat(
                result.reviewFields().stream()
                    .anyMatch(
                        r ->
                            r.field() == field
                                && Integer.valueOf(0).equals(r.itemIndex())
                                && (r.reason().contains("수량 × 단가")
                                    || (field == SlipFieldReview.Field.AMOUNT
                                        && r.reason().contains("금액 대조")))))
            .isEqualTo(amountMismatch);
    }
  }

  @Test
  void acceptsConfirmedFixedPartnerWithoutInventingAReviewAndPreservesExplicitReviews() {
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(3L, "양재", PartnerType.AUCTION_HOUSE, true));
    var tools =
        new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      tools.execute(
          "Bearer " + scope.token(),
          "search_partners",
          new AgentToolGateway.Arguments("양재", null, true));
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var explicitReview =
          new SlipFieldReview(
              SlipFieldReview.Field.PARTNER, null, "거래처 확인 필요", SlipFieldReview.Cause.UNCLEAR);
      for (var reviews : List.of(List.<SlipFieldReview>of(), List.of(explicitReview))) {
        var raw =
            new SlipModelResult(
                "AUCTION",
                "2026-10-19",
                null,
                3L,
                null,
                List.of(),
                List.of(),
                List.of(),
                90,
                1024,
                1,
                reviews);
        var result = service.validate("r", raw, scope);
        assertThat(result.partnerId()).isEqualTo(3L);
        assertThat(result.partnerName()).isEqualTo("양재");
        assertThat(result.rawPartnerName()).isNull();
        assertThat(result.warnings()).isEmpty();
        assertThat(result.reviewFields()).containsExactlyElementsOf(reviews);
      }
      var unknown =
          new SlipModelResult(
              "AUCTION",
              "2026-10-19",
              null,
              99L,
              null,
              List.of(),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of());
      assertThat(service.validate("r", unknown, scope).reviewFields())
          .anyMatch(review -> review.field() == SlipFieldReview.Field.PARTNER);
    }
  }

  @Test
  void serverAssignsConsignmentPartnerWithoutAiLookupOrReviewAndQueriesOncePerBatch() {
    var partners = RegisteredNames.partners();
    when(partners.getInfo(3L))
        .thenReturn(
            new BusinessPartnerInfo(
                3L, "이름을 변경한 경매장", PartnerType.AUCTION_HOUSE, true, null, null, null, null, null));
    var tools =
        new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              3);
      var raw =
          new SlipModelResult(
              "AUCTION",
              "2026-10-19",
              null,
              null,
              null,
              List.of(),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of(
                  new SlipFieldReview(
                      SlipFieldReview.Field.PARTNER,
                      null,
                      "원문 거래처명 없음",
                      SlipFieldReview.Cause.UNCLEAR)));
      for (int i = 0; i < 16; i++) {
        var result = service.validate("r", raw, scope, DocumentForm.CONSIGNMENT_RECEIPT);
        assertThat(result.partnerId()).isEqualTo(3L);
        assertThat(result.partnerName()).isEqualTo("이름을 변경한 경매장");
        assertThat(result.rawPartnerName()).isNull();
        assertThat(result.reviewFields()).isEmpty();
        assertThat(result.warnings()).isEmpty();
      }
      assertThat(scope.calls()).isZero();
      verify(partners, times(1)).getInfo(3L);
      verifyNoMoreInteractions(partners);
      assertThat(scope.partner(3L)).isNull();
    }
  }

  @Test
  void formDefaultsNeverOverrideReadableNamesOrApplyToOtherFormsAndSalesTypes() {
    var partners = RegisteredNames.partners();
    var tools =
        new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              3);
      for (DocumentForm form : DocumentForm.values()) {
        for (String type : Arrays.asList("DIRECT", "AUCTION", null)) {
          if (form == DocumentForm.CONSIGNMENT_RECEIPT && "AUCTION".equals(type)) continue;
          var raw =
              new SlipModelResult(
                  type,
                  "2026-10-19",
                  null,
                  null,
                  null,
                  List.of(),
                  List.of(),
                  List.of(),
                  90,
                  1024,
                  1,
                  List.of());
          var result = service.validate("r", raw, scope, form);
          assertThat(result.partnerId()).isNull();
          assertThat(result.reviewFields())
              .anyMatch(r -> r.field() == SlipFieldReview.Field.PARTNER);
        }
      }
      var explicit =
          new SlipModelResult(
              "AUCTION",
              "2026-10-19",
              "다른 경매장",
              null,
              null,
              List.of(),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of());
      var result = service.validate("r", explicit, scope, DocumentForm.CONSIGNMENT_RECEIPT);
      assertThat(result.partnerId()).isNull();
      assertThat(result.rawPartnerName()).isEqualTo("다른 경매장");
      verify(partners, never()).getInfo(any());
    }
  }

  @Test
  void unsetMissingInactiveOrNonAuctionFixedPartnersRemainUnselected() {
    for (int scenario = 0; scenario < 4; scenario++) {
      var partners = RegisteredNames.partners();
      if (scenario == 1) {
        when(partners.getInfo(3L)).thenThrow(new NotFoundException("거래처를 찾을 수 없습니다."));
      } else if (scenario > 1) {
        when(partners.getInfo(3L))
            .thenReturn(
                new BusinessPartnerInfo(
                    3L,
                    "양재",
                    scenario == 2 ? PartnerType.AUCTION_HOUSE : PartnerType.WHOLESALE,
                    scenario != 2,
                    null,
                    null,
                    null,
                    null,
                    null));
      }
      var tools =
          new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
      try (var factory = Validation.buildDefaultValidatorFactory();
          var scope = tools.open("r", "worker")) {
        var service =
            new SlipExtractionService(
                mock(AgentRuntimePort.class),
                tools,
                factory.getValidator(),
                (ids, asOf) -> List.of(),
                scenario == 0 ? 0 : 3);
        var raw =
            new SlipModelResult(
                "AUCTION",
                "2026-10-19",
                null,
                null,
                null,
                List.of(),
                List.of(),
                List.of(),
                90,
                1024,
                1,
                List.of());
        for (int i = 0; i < 2; i++) {
          var result = service.validate("r", raw, scope, DocumentForm.CONSIGNMENT_RECEIPT);
          assertThat(result.partnerId()).isNull();
          assertThat(result.reviewFields())
              .anyMatch(r -> r.field() == SlipFieldReview.Field.PARTNER);
        }
        if (scenario == 0) verifyNoInteractions(partners);
        else {
          verify(partners, times(1)).getInfo(3L);
          verifyNoMoreInteractions(partners);
        }
      }
    }
  }

  @Test
  void preservesUncertainValuesAndReturnsSpecificReviewTargets() {
    var tools =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var item =
          new SlipModelResult.Item(
              "하니문", "속", null, "중", 10, 2, null, 20, 100, 2000L, null, List.of(), null);
      var review =
          new SlipFieldReview(
              SlipFieldReview.Field.QUANTITY, 0, "수량 끝자리 불명확", SlipFieldReview.Cause.UNCLEAR);
      var raw =
          new SlipModelResult(
              "DIRECT",
              "2026-10-15",
              "거래처",
              null,
              null,
              List.of(item),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of(review, review));
      var result = service.validate("r", raw, scope);
      assertThat(result.items().getFirst().quantity()).isEqualTo(20);
      assertThat(result.reviewFields()).contains(review);
      assertThat(
              result.reviewFields().stream()
                  .filter(r -> r.field() == SlipFieldReview.Field.QUANTITY))
          .hasSize(1);
      assertThat(result.reviewFields())
          .anySatisfy(
              r -> {
                assertThat(r.field()).isEqualTo(SlipFieldReview.Field.PARTNER);
                assertThat(r.itemIndex()).isNull();
              });
      assertThat(result.reviewFields())
          .anySatisfy(
              r -> {
                assertThat(r.field()).isEqualTo(SlipFieldReview.Field.ITEM_NAME);
                assertThat(r.itemIndex()).isZero();
              });
    }
  }

  @Test
  void rejectsReviewTargetsOutsideTheirSlipOrItemScope() {
    var tools =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      for (var review :
          List.of(
              new SlipFieldReview(
                  SlipFieldReview.Field.SALE_DATE, 0, "날짜 확인 필요", SlipFieldReview.Cause.UNCLEAR),
              new SlipFieldReview(
                  SlipFieldReview.Field.QUANTITY, null, "수량 확인 필요", SlipFieldReview.Cause.UNCLEAR),
              new SlipFieldReview(
                  SlipFieldReview.Field.QUANTITY, 0, "수량 확인 필요", SlipFieldReview.Cause.UNCLEAR),
              new SlipFieldReview(
                  SlipFieldReview.Field.SALE_DATE, null, " ", SlipFieldReview.Cause.UNCLEAR))) {
        var raw =
            new SlipModelResult(
                null,
                null,
                null,
                null,
                null,
                List.of(),
                List.of(),
                List.of(),
                90,
                1024,
                1,
                List.of(review));
        assertThatThrownBy(() -> service.validate("r", raw, scope))
            .isInstanceOf(AgentException.class)
            .extracting("code")
            .isEqualTo("AI_INVALID_RESULT");
      }
    }
  }

  @Test
  void acceptsOnlyCandidatesReturnedByThisRunAndKeepsRawValuesAndAmountWarning() {
    var varieties =
        RegisteredNames.varieties(new VarietySearchApi.Option(7L, "정식 품종", "온시디움", true));
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(3L, "정식 거래처", PartnerType.WHOLESALE, true));
    var tools = new AgentToolGateway(varieties, partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("request", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      tools.execute(
          "Bearer " + scope.token(),
          "search_varieties",
          new AgentToolGateway.Arguments("정식", null, null));
      tools.execute(
          "Bearer " + scope.token(),
          "search_partners",
          new AgentToolGateway.Arguments("정식", null, false));
      var raw =
          new SlipModelResult(
              "DIRECT",
              "2026-02-30",
              "원문 거래처",
              3L,
              null,
              List.of(
                  new SlipModelResult.Item(
                      "오독 품종", "오독 속", 7L, "A", 10, null, null, 2, 100, 999L, null, List.of(),
                      null)),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of());
      var result = service.validate("request", raw, scope);
      assertThat(result.saleDate()).isNull();
      assertThat(result.partnerName()).isEqualTo("정식 거래처");
      assertThat(result.rawPartnerName()).isEqualTo("원문 거래처");
      assertThat(result.items().getFirst().itemName()).isEqualTo("정식 품종");
      assertThat(result.items().getFirst().rawItemName()).isEqualTo("오독 품종");
      assertThat(result.items().getFirst().calculatedAmount()).isEqualTo(200L);
      assertThat(result.items().getFirst().amount()).isEqualTo(999L);
      assertThat(result.reviewFields())
          .anyMatch(r -> r.cause() == SlipFieldReview.Cause.MISMATCH && r.reason().contains("금액"));
      try (var other = tools.open("other", "worker")) {
        var rejected = service.validate("other", raw, other);
        assertThat(rejected.partnerId()).isNull();
        assertThat(rejected.items().getFirst().varietyId()).isNull();
      }
    }
    // Once per execution, however many names the slip has.
    verify(varieties, times(2)).openNameIndex();
    verify(partners, times(2)).openNameIndex();
    verifyNoMoreInteractions(varieties, partners);
  }

  @Test
  void rejectsMalformedModelNumbersInsteadOfApplyingThemToTheForm() {
    var tools =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "a")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var raw =
          new SlipModelResult(
              "DIRECT",
              null,
              null,
              null,
              null,
              List.of(
                  new SlipModelResult.Item(
                      null, null, null, null, null, null, null, -1, 0, null, null, List.of(),
                      null)),
              List.of(),
              List.of(),
              90,
              1024,
              1,
              List.of());
      assertThatThrownBy(() -> service.validate("r", raw, scope))
          .isInstanceOf(AgentException.class)
          .extracting("code")
          .isEqualTo("AI_INVALID_RESULT");
    }
  }

  @Test
  void concurrentExtractionIsRejectedWhileTheFirstRunCanCallTools() throws Exception {
    var varieties = RegisteredNames.varieties();
    var partners = RegisteredNames.partners();
    var tools = new AgentToolGateway(varieties, partners, Clock.systemUTC(), 5, 120);
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    AgentRuntimePort runtime = mock(AgentRuntimePort.class);
    when(runtime.extract(anyString(), anyString(), anyString(), any()))
        .thenAnswer(
            call -> {
              String token = call.getArgument(1);
              tools.execute(
                  "Bearer " + token,
                  "search_varieties",
                  new AgentToolGateway.Arguments("난", null, null));
              entered.countDown();
              try {
                if (!release.await(5, TimeUnit.SECONDS))
                  throw new IllegalStateException("Test timed out");
              } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
              }
              return new SlipModelResult(
                  null, null, null, null, null, List.of(), List.of(), List.of(), 90, 1024, 1,
                  List.of());
            });
    var png = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", png);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var service =
          new SlipExtractionService(
              runtime, tools, factory.getValidator(), (ids, asOf) -> List.of(), 0);
      var first = executor.submit(() -> service.extract("worker", "image/png", png.toByteArray()));
      try {
        assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();
        assertThatThrownBy(() -> service.extract("worker", "image/png", png.toByteArray()))
            .isInstanceOf(AgentException.class)
            .extracting("code")
            .isEqualTo("AI_BUSY");
      } finally {
        release.countDown();
      }
      assertThat(first.get(5, TimeUnit.SECONDS).items()).isEmpty();
    }
  }

  @Test
  void validatesSelfRatedConfidenceAndPassesImageResolutionMetadataToReview() {
    var tools =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var valid =
          new SlipModelResult(
              null, null, null, null, null, List.of(), List.of(), List.of(), 65, 2048, 2,
              List.of());
      var result = service.validate("r", valid, scope);
      assertThat(result.confidence()).isEqualTo(65);
      assertThat(result.imageLongEdge()).isEqualTo(2048);
      assertThat(result.attempts()).isEqualTo(2);
      for (Integer confidence : Arrays.asList(-1, 101, null)) {
        var invalid =
            new SlipModelResult(
                null,
                null,
                null,
                null,
                null,
                List.of(),
                List.of(),
                List.of(),
                confidence,
                1024,
                1,
                List.of());
        assertThatThrownBy(() -> service.validate("r", invalid, scope))
            .isInstanceOf(AgentException.class)
            .extracting("code")
            .isEqualTo("AI_INVALID_RESULT");
      }
    }
  }

  static Stream<Arguments> partnerTypes() {
    return Arrays.stream(PartnerType.values())
        .flatMap(
            partnerType ->
                Arrays.asList("DIRECT", "AUCTION", null).stream()
                    .map(modelType -> Arguments.of(partnerType, modelType)));
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.MethodSource("partnerTypes")
  void preservesPriceBasedSalesTypeAndRejectsIncompatiblePartners(
      PartnerType partnerType, String modelType) {
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(3L, "등록 거래처", partnerType, true));
    var tools =
        new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      tools.execute(
          "Bearer " + scope.token(),
          "search_partners",
          new AgentToolGateway.Arguments("거래처", null, null));
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      var raw =
          new SlipModelResult(
              modelType, null, "사진 원문", 3L, null, List.of(), List.of(), List.of(), 90, 1024, 1,
              List.of());
      var result = service.validate("r", raw, scope);
      var expected = modelType == null ? null : SalesType.valueOf(modelType);
      assertThat(result.salesType()).isEqualTo(expected);
      boolean incompatible =
          expected != null
              && (partnerType == PartnerType.AUCTION_HOUSE) != (expected == SalesType.AUCTION);
      assertThat(result.partnerId()).isEqualTo(incompatible ? null : 3L);
      assertThat(result.rawPartnerName()).isEqualTo("사진 원문");
      if (incompatible) assertThat(result.warnings()).anyMatch(w -> w.contains("거래처 유형 불일치"));
      assertThat(
              result.reviewFields().stream()
                  .anyMatch(r -> r.field() == SlipFieldReview.Field.SALES_TYPE))
          .isEqualTo(modelType == null);
    }
  }

  @Test
  void preservesPriceBasedSalesTypeForUnmatchedInactiveOrUnselectedPartners() {
    var partners =
        RegisteredNames.partners(
            new BusinessPartnerQueryApi.Option(3L, "비활성 거래처", PartnerType.AUCTION_HOUSE, false));
    var tools =
        new AgentToolGateway(RegisteredNames.varieties(), partners, Clock.systemUTC(), 5, 120);
    try (var factory = Validation.buildDefaultValidatorFactory();
        var scope = tools.open("r", "worker")) {
      tools.execute(
          "Bearer " + scope.token(),
          "search_partners",
          new AgentToolGateway.Arguments("거래처", null, null));
      var service =
          new SlipExtractionService(
              mock(AgentRuntimePort.class),
              tools,
              factory.getValidator(),
              (ids, asOf) -> List.of(),
              0);
      for (Long id : Arrays.asList(3L, 99L, null)) {
        var result =
            service.validate(
                "r",
                new SlipModelResult(
                    "AUCTION", null, "사진 원문", id, null, List.of(), List.of(), List.of(), 90, 1024,
                    1, List.of()),
                scope);
        assertThat(result.partnerId()).isNull();
        assertThat(result.salesType()).isEqualTo(SalesType.AUCTION);
        assertThat(result.partnerName()).isEqualTo("사진 원문");
      }
    }
  }
}
