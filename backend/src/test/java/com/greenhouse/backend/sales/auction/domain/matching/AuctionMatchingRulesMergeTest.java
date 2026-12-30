package com.greenhouse.backend.sales.auction.domain.matching;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MemoAlias;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.VarietyAlias;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AuctionMatchingRulesMergeTest {

  @Test
  void aliasesOfTheMergedNameLeadToTheKeptOneAndTheNameItselfBecomesAnAlias() {
    var before = rules(List.of(alias("인쇄이름", "노을빛", null), alias("기타", "혼합", null)), List.of());

    var after = before.withMergedVariety("노을빛", "저녁놀", "가속", false);

    assertThat(after.version()).isEqualTo(before.version() + 1);
    assertThat(after.varietyAliases())
        .containsExactly(
            alias("인쇄이름", "저녁놀", null), alias("기타", "혼합", null), alias("노을빛", "저녁놀", null));
    // A lot shipped under the old name, and one shipped under the kept name.
    for (var printed : List.of("인쇄이름", "노을빛", "저녁놀"))
      for (var lot : List.of("노을빛", "저녁놀"))
        assertThat(after.aliasesVariety(printed, lot, "가속")).as(printed + "/" + lot).isTrue();
    assertThat(after.aliasesVariety("기타", "저녁놀", "가속")).isFalse();
  }

  @Test
  void anAliasBetweenTheTwoNamesIsNotRepeatedOrTurnedIntoItself() {
    var known = rules(List.of(alias("노을빛", "저녁놀", null)), List.of());
    assertThat(known.withMergedVariety("노을빛", "저녁놀", "가속", false)).isSameAs(known);

    var reversed = rules(List.of(alias("저녁놀", "노을빛", null)), List.of());
    assertThat(reversed.withMergedVariety("노을빛", "저녁놀", "가속", false).varietyAliases())
        .containsExactly(alias("노을빛", "저녁놀", null));
  }

  @Test
  void onlyRulesOfTheGenusMoveWhileAnotherVarietyHasTheName() {
    var before =
        rules(
            List.of(alias("표기", "노을빛", null), alias("가표기", "노을빛", "가속"), alias("나표기", "노을빛", "나속")),
            List.of(new MemoAlias(1, null, "노", Set.of("노을빛"))));

    var after = before.withMergedVariety("노을빛", "저녁놀", "가속", true);

    assertThat(after.varietyAliases())
        .containsExactly(
            alias("표기", "노을빛", null),
            alias("가표기", "저녁놀", "가속"),
            alias("나표기", "노을빛", "나속"),
            alias("표기", "저녁놀", "가속"),
            alias("노을빛", "저녁놀", "가속"));
    assertThat(after.memoAliases())
        .containsExactly(new MemoAlias(1, null, "노", Set.of("노을빛", "저녁놀")));
  }

  @Test
  void memoAliasesNameTheKeptVariety() {
    var before =
        rules(
            List.of(),
            List.of(
                new MemoAlias(1, "가속", "노", Set.of("노을빛", "하늘별")),
                new MemoAlias(1, "나속", "노", Set.of("노을빛"))));

    assertThat(before.withMergedVariety("노을빛", "저녁놀", "가속", false).memoAliases())
        .containsExactly(
            new MemoAlias(1, "가속", "노", Set.of("저녁놀", "하늘별")),
            new MemoAlias(1, "나속", "노", Set.of("노을빛")));
  }

  @Test
  void sameNameInTwoGeneraNeedsNoRule() {
    var before = rules(List.of(alias("표기", "노을빛", null)), List.of());
    assertThat(before.withMergedVariety("노을빛", "노을 빛", "가속", false)).isSameAs(before);
  }

  private static VarietyAlias alias(String source, String target, String genus) {
    return new VarietyAlias(source, target, genus);
  }

  private static AuctionMatchingRules rules(List<VarietyAlias> varieties, List<MemoAlias> memos) {
    return new AuctionMatchingRules(3, varieties, Map.of(), memos, List.of(), Set.of(), 6);
  }
}
