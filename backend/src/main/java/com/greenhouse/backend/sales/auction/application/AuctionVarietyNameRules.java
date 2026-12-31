package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.farm.spi.variety.VarietyNameRules;
import com.greenhouse.backend.sales.auction.repository.AuctionMatchingRulesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Saves the matching rules as a new version when they name a merged variety. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class AuctionVarietyNameRules implements VarietyNameRules {

  private final AuctionMatchingRulesRepository repository;

  @Override
  public void merge(MergedName merged) {
    var current = repository.current();
    var updated =
        current.withMergedVariety(merged.from(), merged.to(), merged.genus(), merged.stillUsed());
    if (updated == current) return;
    if (updated.varietyAliases().size() > AuctionMatchingRulesService.VARIETY_ALIAS_LIMIT)
      throw new IllegalArgumentException("경매 매칭 규칙의 품종 별칭이 가득 찼습니다. 쓰지 않는 별칭을 먼저 지워 주세요.");
    if (!repository.append(updated))
      throw new ConflictException(
          "AUCTION_MATCHING_RULES_CHANGED", "매칭 규칙이 변경됐습니다. 다시 확인하고 합쳐 주세요.");
  }
}
