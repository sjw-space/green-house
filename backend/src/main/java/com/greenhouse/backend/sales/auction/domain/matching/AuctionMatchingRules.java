package com.greenhouse.backend.sales.auction.domain.matching;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Matching rules shared by every auction house plus the rules of each house that has a result sheet
 * form. A house without a rule does not support automatic matching.
 */
public record AuctionMatchingRules(
    long version,
    List<VarietyAlias> varietyAliases,
    Map<String, String> genusAliases,
    List<MemoAlias> memoAliases,
    List<HouseRule> houseRules,
    Set<String> printedNamesAllowMemo,
    int maxRounds) {

  public enum GradeField {
    VARIETY_SUFFIX,
    GRADE,
    MEMO
  }

  /** The layout of an auction house's result sheet; it decides only that a house is supported. */
  public enum ResultForm {
    EUMSEONG,
    YANGJAE
  }

  /**
   * Reads printed {@code source} as {@code target}. With a genus, only rows and lots whose genus is
   * unknown or that genus.
   */
  public record VarietyAlias(String source, String target, String genus) {}

  /**
   * @param groupByNumberPrefix rows whose auction numbers share the part before the last {@code -}
   *     are one shipment batch
   * @param relativeGrades printed grades that are not lot grades, lowest first. They are skipped
   *     when reading grades, and adjacent pairs are compared by price.
   */
  public record HouseRule(
      long auctionHouseId,
      ResultForm form,
      boolean inheritMemo,
      boolean readMemoVariety,
      boolean groupByNumberPrefix,
      List<GradeField> gradeOrder,
      List<String> relativeGrades) {
    public HouseRule {
      gradeOrder = List.copyOf(gradeOrder);
      relativeGrades = List.copyOf(relativeGrades);
    }

    public boolean readsVarietySuffix() {
      return gradeOrder.contains(GradeField.VARIETY_SUFFIX);
    }
  }

  public record MemoAlias(
      long auctionHouseId, String genus, String source, Set<String> varieties) {}

  public Optional<HouseRule> house(long auctionHouseId) {
    return houseRules.stream().filter(rule -> rule.auctionHouseId() == auctionHouseId).findFirst();
  }

  public HouseRule forHouse(long auctionHouseId) {
    return house(auctionHouseId).orElseThrow();
  }

  public boolean supports(Long auctionHouseId) {
    return auctionHouseId != null && house(auctionHouseId).isPresent();
  }

  public boolean inheritsMemo(long auctionHouseId) {
    return house(auctionHouseId).map(HouseRule::inheritMemo).orElse(false);
  }

  public boolean readsVarietySuffix(Long auctionHouseId) {
    return auctionHouseId != null
        && house(auctionHouseId).map(HouseRule::readsVarietySuffix).orElse(false);
  }

  /**
   * Whether a variety alias reads printed {@code name} as {@code variety} for a lot of {@code
   * genus}. Used by the simple candidate search; the matcher also resolves genus aliases.
   */
  public boolean aliasesVariety(String name, String variety, String genus) {
    var source = comparisonKey(name);
    var target = comparisonKey(variety);
    var lotGenus = comparisonKey(genus);
    return !source.isEmpty()
        && varietyAliases.stream()
            .anyMatch(
                alias ->
                    comparisonKey(alias.source()).equals(source)
                        && comparisonKey(alias.target()).equals(target)
                        && (comparisonKey(alias.genus()).isEmpty()
                            || comparisonKey(alias.genus()).equals(lotGenus)));
  }

  public static String comparisonKey(String value) {
    return value == null
        ? ""
        : Normalizer.normalize(value, Normalizer.Form.NFKC)
            .replaceAll("[\\s()·,~\\-]", "")
            .toUpperCase(Locale.ROOT);
  }

  public AuctionMatchingRules {
    if (maxRounds < 1) throw new IllegalArgumentException("maxRounds must be positive");
    varietyAliases = List.copyOf(varietyAliases);
    genusAliases = Map.copyOf(genusAliases);
    memoAliases = List.copyOf(memoAliases);
    houseRules = List.copyOf(houseRules);
    printedNamesAllowMemo = Set.copyOf(printedNamesAllowMemo);
  }
}
