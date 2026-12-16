package com.greenhouse.backend.sales.auction.web.dto;

import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.AuctionHouseScope;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.RulesView;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.HouseRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MemoAlias;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.VarietyAlias;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Current matching rules with the auction houses they can apply to. {@code houseRules} holds the
 * houses with a result sheet form; the other {@code auctionHouses} do not support automatic
 * matching.
 */
public record AuctionMatchingRulesResponse(
    long version,
    List<VarietyAlias> varietyAliases,
    Map<String, String> genusAliases,
    List<MemoAlias> memoAliases,
    List<HouseRule> houseRules,
    Set<String> printedNamesAllowMemo,
    int maxRounds,
    List<AuctionHouseScope> auctionHouses) {

  public static AuctionMatchingRulesResponse from(RulesView view) {
    var rules = view.rules();
    return new AuctionMatchingRulesResponse(
        rules.version(),
        rules.varietyAliases(),
        rules.genusAliases(),
        rules.memoAliases(),
        rules.houseRules(),
        rules.printedNamesAllowMemo(),
        rules.maxRounds(),
        view.auctionHouses());
  }
}
