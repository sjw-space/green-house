package com.greenhouse.backend.sales.auction.application;

import static com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.comparisonKey;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionNormalization;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.GradeField;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MarketRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MemoAlias;
import com.greenhouse.backend.sales.auction.repository.AuctionMatchingRulesRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuctionMatchingRulesService {
  /** Upper bound for the auction houses listed beside the rules. */
  static final int AUCTION_HOUSE_LIMIT = 100;

  private final AuctionMatchingRulesRepository repository;
  private final BusinessPartnerQueryApi partners;

  /**
   * A place the rules apply to: an {@code AUCTION_HOUSE} partner, or a rule market no partner maps
   * to ({@code partnerId} null), so every rule market stays editable. {@code market} is null when
   * the partner has no rule, which means automatic matching is unsupported.
   */
  public record AuctionHouseScope(
      Long partnerId, String name, boolean autoMatching, String market) {}

  public record RulesView(AuctionMatchingRules rules, List<AuctionHouseScope> auctionHouses) {}

  public record UpdateRules(
      @Positive long version,
      @NotNull @Size(max = 200)
          Map<@NotBlank @Size(max = 150) String, @NotBlank @Size(max = 150) String> varietyAliases,
      @NotNull @Size(max = 200)
          Map<@NotBlank @Size(max = 150) String, @NotBlank @Size(max = 150) String> genusAliases,
      @NotNull @Size(max = 200) List<@NotNull @Valid MemoRule> memoAliases,
      @NotNull @Size(min = 2, max = 2) List<@NotNull @Valid MarketSettings> markets,
      @NotNull @Size(max = 300) Set<@NotBlank @Size(max = 150) String> printedNamesAllowMemo,
      @Min(1) @Max(30) int maxRounds) {}

  public record MarketSettings(
      @NotBlank String market,
      boolean inheritMemo,
      boolean readMemoVariety,
      @NotNull @Size(min = 1, max = 3) List<@NotNull GradeField> gradeOrder,
      @NotNull @Size(max = 5) Set<@NotBlank @Size(max = 10) String> ignoredPrintedGrades) {}

  public record MemoRule(
      @NotBlank @Size(max = 150) String market,
      @Size(max = 150) String genus,
      @NotBlank @Size(max = 150) String source,
      @NotNull @Size(max = 20) Set<@NotBlank @Size(max = 150) String> varieties) {}

  @Transactional(readOnly = true)
  public AuctionMatchingRules current() {
    return repository.current();
  }

  @Transactional(readOnly = true)
  public RulesView currentView() {
    return view(repository.current());
  }

  @Transactional
  public RulesView updateView(UpdateRules request) {
    return view(update(request));
  }

  /**
   * Pairs auction house partners with rule markets. This is the only place partner names are
   * compared with rule market names; clients use the returned market key.
   */
  private RulesView view(AuctionMatchingRules rules) {
    var ruleMarkets = rules.markets().stream().map(MarketRule::market).collect(Collectors.toSet());
    var houses =
        partners.listActiveAuctionHouses(AUCTION_HOUSE_LIMIT).stream()
            .map(
                house -> {
                  var market = CollectedAuctionNormalization.market(house.name());
                  var supported = market != null && ruleMarkets.contains(market);
                  return new AuctionHouseScope(
                      house.id(), house.name(), supported, supported ? market : null);
                })
            .toList();
    var mapped = houses.stream().map(AuctionHouseScope::market).filter(Objects::nonNull).toList();
    var unmapped =
        rules.markets().stream()
            .map(MarketRule::market)
            .filter(market -> !mapped.contains(market))
            .map(market -> new AuctionHouseScope(null, market, true, market));
    houses =
        Stream.concat(houses.stream(), unmapped)
            .sorted(Comparator.comparing(AuctionHouseScope::autoMatching).reversed())
            .toList();
    return new RulesView(rules, houses);
  }

  @Transactional
  public AuctionMatchingRules update(UpdateRules request) {
    validateAliases(request.varietyAliases());
    validateAliases(request.genusAliases());
    var memoKeys = new HashSet<List<String>>();
    var memoAliases =
        request.memoAliases().stream()
            .map(
                alias -> {
                  var market = CollectedAuctionNormalization.market(alias.market());
                  var key =
                      List.of(market, comparisonKey(alias.genus()), comparisonKey(alias.source()));
                  if (key.getLast().isEmpty()
                      || !memoKeys.add(key)
                      || alias.varieties().stream()
                          .map(AuctionMatchingRules::comparisonKey)
                          .anyMatch(String::isEmpty))
                    throw new IllegalArgumentException("메모 별칭의 경매장·속·입력값과 대상 품종을 확인해주세요.");
                  return new MemoAlias(
                      market, alias.genus(), alias.source(), Set.copyOf(alias.varieties()));
                })
            .toList();
    if (request.version() == Long.MAX_VALUE)
      throw new IllegalArgumentException("경매 매칭 규칙 버전을 확인해주세요.");
    var marketNames = new HashSet<String>();
    var markets =
        request.markets().stream()
            .map(
                market -> {
                  var name = CollectedAuctionNormalization.market(market.market());
                  if (!Set.of("음성", "유통(양재)").contains(name)
                      || !marketNames.add(name)
                      || market.gradeOrder().size() != new HashSet<>(market.gradeOrder()).size())
                    throw new IllegalArgumentException("경매장과 규격 비교 순서를 확인해주세요.");
                  return new MarketRule(
                      name,
                      market.inheritMemo(),
                      market.readMemoVariety(),
                      List.copyOf(market.gradeOrder()),
                      Set.copyOf(market.ignoredPrintedGrades()));
                })
            .toList();
    var updated =
        new AuctionMatchingRules(
            request.version() + 1,
            request.varietyAliases(),
            request.genusAliases(),
            memoAliases,
            markets,
            request.printedNamesAllowMemo(),
            request.maxRounds());
    if (!repository.append(updated))
      throw new ConflictException(
          "AUCTION_MATCHING_RULES_CHANGED", "매칭 규칙이 변경됐습니다. 최신 규칙을 다시 확인해주세요.");
    return updated;
  }

  private static void validateAliases(Map<String, String> aliases) {
    var keys = new HashSet<String>();
    aliases.forEach(
        (source, target) -> {
          var key = comparisonKey(source);
          if (key.isEmpty() || !keys.add(key) || comparisonKey(target).isEmpty())
            throw new IllegalArgumentException("같은 표기가 여러 번 등록됐거나 별칭이 비어 있습니다.");
        });
  }
}
