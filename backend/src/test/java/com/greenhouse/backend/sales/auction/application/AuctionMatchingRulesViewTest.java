package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi.Identity;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.AuctionHouseScope;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.GradeField;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.HouseRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.ResultForm;
import com.greenhouse.backend.sales.auction.repository.AuctionMatchingRulesRepository;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AuctionMatchingRulesViewTest {

  @Test
  void listsAuctionHousesByIdWithSupportedHousesFirst() {
    var repository = mock(AuctionMatchingRulesRepository.class);
    var partners = mock(BusinessPartnerQueryApi.class);
    when(repository.current()).thenReturn(rules());
    when(partners.listActiveAuctionHouses(AuctionMatchingRulesService.AUCTION_HOUSE_LIMIT))
        .thenReturn(List.of(house(1, "고양"), house(2, "부산"), house(3, "가나"), house(4, "다라")));
    when(partners.getIdentities(anyCollection())).thenReturn(Map.of());

    var view = new AuctionMatchingRulesService(repository, partners).currentView();

    assertThat(view.rules().version()).isEqualTo(3);
    assertThat(view.auctionHouses())
        .containsExactly(
            new AuctionHouseScope(3L, "가나", true),
            new AuctionHouseScope(4L, "다라", true),
            new AuctionHouseScope(1L, "고양", false),
            new AuctionHouseScope(2L, "부산", false));
  }

  @Test
  void keepsInactiveHousesThatStillHaveARule() {
    var repository = mock(AuctionMatchingRulesRepository.class);
    var partners = mock(BusinessPartnerQueryApi.class);
    when(repository.current()).thenReturn(rules());
    when(partners.listActiveAuctionHouses(AuctionMatchingRulesService.AUCTION_HOUSE_LIMIT))
        .thenReturn(List.of(house(9, "강남"), house(4, "다라")));
    when(partners.getIdentities(List.of(3L))).thenReturn(Map.of(3L, house(3, "가나")));

    var view = new AuctionMatchingRulesService(repository, partners).currentView();

    assertThat(view.auctionHouses())
        .containsExactly(
            new AuctionHouseScope(4L, "다라", true),
            new AuctionHouseScope(3L, "가나", true),
            new AuctionHouseScope(9L, "강남", false));
  }

  private static Identity house(long id, String name) {
    return new Identity(id, name, PartnerType.AUCTION_HOUSE);
  }

  private static AuctionMatchingRules rules() {
    return new AuctionMatchingRules(
        3,
        List.of(),
        Map.of(),
        List.of(),
        List.of(
            new HouseRule(
                4, ResultForm.EUMSEONG, true, true, true, List.of(GradeField.GRADE), List.of("특")),
            new HouseRule(
                3,
                ResultForm.YANGJAE,
                false,
                false,
                false,
                List.of(GradeField.VARIETY_SUFFIX),
                List.of())),
        Set.of(),
        6);
  }
}
