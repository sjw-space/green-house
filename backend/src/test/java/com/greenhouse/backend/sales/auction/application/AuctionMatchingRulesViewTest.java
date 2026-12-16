package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi.Identity;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.AuctionHouseScope;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.GradeField;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MarketRule;
import com.greenhouse.backend.sales.auction.repository.AuctionMatchingRulesRepository;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AuctionMatchingRulesViewTest {

  @Test
  void pairsAuctionHousesWithRuleMarketsAndListsSupportedFirst() {
    var repository = mock(AuctionMatchingRulesRepository.class);
    var partners = mock(BusinessPartnerQueryApi.class);
    when(repository.current()).thenReturn(rules());
    when(partners.listActiveAuctionHouses(AuctionMatchingRulesService.AUCTION_HOUSE_LIMIT))
        .thenReturn(List.of(house(1, "고양"), house(2, "부산"), house(3, "유통(양재)"), house(4, "음성")));

    var view = new AuctionMatchingRulesService(repository, partners).currentView();

    assertThat(view.rules().version()).isEqualTo(3);
    assertThat(view.auctionHouses())
        .containsExactly(
            new AuctionHouseScope(3L, "유통(양재)", true, "유통(양재)"),
            new AuctionHouseScope(4L, "음성", true, "음성"),
            new AuctionHouseScope(1L, "고양", false, null),
            new AuctionHouseScope(2L, "부산", false, null));
  }

  @Test
  void ruleMarketsWithoutPartnerStayEditable() {
    var repository = mock(AuctionMatchingRulesRepository.class);
    var partners = mock(BusinessPartnerQueryApi.class);
    when(repository.current()).thenReturn(rules());
    when(partners.listActiveAuctionHouses(AuctionMatchingRulesService.AUCTION_HOUSE_LIMIT))
        .thenReturn(List.of(house(9, "강남")));

    var view = new AuctionMatchingRulesService(repository, partners).currentView();

    assertThat(view.auctionHouses())
        .containsExactly(
            new AuctionHouseScope(null, "음성", true, "음성"),
            new AuctionHouseScope(null, "유통(양재)", true, "유통(양재)"),
            new AuctionHouseScope(9L, "강남", false, null));
  }

  private static Identity house(long id, String name) {
    return new Identity(id, name, PartnerType.AUCTION_HOUSE);
  }

  private static AuctionMatchingRules rules() {
    return new AuctionMatchingRules(
        3,
        Map.of(),
        Map.of(),
        List.of(),
        List.of(
            new MarketRule("음성", true, true, List.of(GradeField.GRADE), Set.of("특")),
            new MarketRule("유통(양재)", false, false, List.of(GradeField.VARIETY_SUFFIX), Set.of())),
        Set.of(),
        6);
  }
}
