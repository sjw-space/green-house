package com.greenhouse.backend.sales.auction.web.dto;

import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.AuctionHouseScope;
import com.greenhouse.backend.sales.auction.application.AuctionMatchingRulesService.RulesView;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MarketRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MemoAlias;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Current matching rules with the auction houses they apply to. */
public record AuctionMatchingRulesResponse(
    long version,
    Map<String, String> varietyAliases,
    Map<String, String> genusAliases,
    List<MemoAlias> memoAliases,
    List<MarketRule> markets,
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
        rules.markets(),
        rules.printedNamesAllowMemo(),
        rules.maxRounds(),
        view.auctionHouses());
  }
}
