package com.greenhouse.backend.sales.auction.application;

import static com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.comparisonKey;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.domain.AuctionGrade;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.GradeField;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.HouseRule;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.MemoAlias;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.ResultForm;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules.VarietyAlias;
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
import java.util.Set;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuctionMatchingRulesService {
  /** Upper bound for the auction houses listed beside the rules. */
  static final int AUCTION_HOUSE_LIMIT = 100;

  static final int VARIETY_ALIAS_LIMIT = 200;

  private final AuctionMatchingRulesRepository repository;
  private final BusinessPartnerQueryApi partners;

  /**
   * An auction house the rules can apply to. {@code autoMatching} is true when the house has a rule
   * (a result sheet form); otherwise automatic matching is unsupported.
   */
  public record AuctionHouseScope(long partnerId, String name, boolean autoMatching) {}

  public record RulesView(AuctionMatchingRules rules, List<AuctionHouseScope> auctionHouses) {}

  public record UpdateRules(
      @Positive long version,
      @NotNull @Size(max = VARIETY_ALIAS_LIMIT)
          List<@NotNull @Valid VarietyAliasRule> varietyAliases,
      @NotNull @Size(max = 200)
          Map<@NotBlank @Size(max = 150) String, @NotBlank @Size(max = 150) String> genusAliases,
      @NotNull @Size(max = 200) List<@NotNull @Valid MemoRule> memoAliases,
      @NotNull @Size(max = AUCTION_HOUSE_LIMIT) List<@NotNull @Valid HouseRuleSettings> houseRules,
      @NotNull @Size(max = 300) Set<@NotBlank @Size(max = 150) String> printedNamesAllowMemo,
      @Min(1) @Max(30) int maxRounds) {}

  public record VarietyAliasRule(
      @NotBlank @Size(max = 150) String source,
      @NotBlank @Size(max = 150) String target,
      @Size(max = 150) String genus) {}

  public record HouseRuleSettings(
      @Positive long auctionHouseId,
      @NotNull ResultForm form,
      boolean inheritMemo,
      boolean readMemoVariety,
      boolean groupByNumberPrefix,
      @NotNull @Size(min = 1, max = 3) List<@NotNull GradeField> gradeOrder,
      @NotNull @Size(max = 5) List<@NotBlank @Size(max = 10) String> relativeGrades) {}

  public record MemoRule(
      @Positive long auctionHouseId,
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

  /** Active auction houses, plus inactive ones that still have a rule, supported houses first. */
  private RulesView view(AuctionMatchingRules rules) {
    var active = partners.listActiveAuctionHouses(AUCTION_HOUSE_LIMIT);
    var listed = active.stream().map(BusinessPartnerQueryApi.Identity::id).toList();
    var inactive =
        partners
            .getIdentities(
                rules.houseRules().stream()
                    .map(HouseRule::auctionHouseId)
                    .filter(id -> !listed.contains(id))
                    .toList())
            .values()
            .stream()
            .sorted(Comparator.comparing(BusinessPartnerQueryApi.Identity::name));
    var houses =
        Stream.concat(active.stream(), inactive)
            .map(
                house ->
                    new AuctionHouseScope(house.id(), house.name(), rules.supports(house.id())))
            .sorted(Comparator.comparing(AuctionHouseScope::autoMatching).reversed())
            .toList();
    return new RulesView(rules, houses);
  }

  @Transactional
  public AuctionMatchingRules update(UpdateRules request) {
    if (request.version() == Long.MAX_VALUE)
      throw new IllegalArgumentException("경매 매칭 규칙 버전을 확인해주세요.");
    var houseIds = new HashSet<Long>();
    for (var house : request.houseRules()) {
      if (!houseIds.add(house.auctionHouseId())
          || house.gradeOrder().size() != new HashSet<>(house.gradeOrder()).size())
        throw new IllegalArgumentException("경매장과 규격 비교 순서를 확인해주세요.");
      var grades = house.relativeGrades().stream().map(AuctionMatchingRulesService::gradeKey);
      if (grades.distinct().count() != house.relativeGrades().size()
          || house.relativeGrades().stream().map(String::strip).anyMatch(String::isEmpty))
        throw new IllegalArgumentException("상대 등급은 서로 다른 값으로 입력해주세요.");
    }
    var identities = partners.getIdentities(houseIds);
    if (houseIds.stream()
        .anyMatch(
            id ->
                identities.get(id) == null
                    || identities.get(id).partnerType() != PartnerType.AUCTION_HOUSE))
      throw new IllegalArgumentException("경매장 거래처를 확인해주세요.");
    var houseRules =
        request.houseRules().stream()
            .map(
                house ->
                    new HouseRule(
                        house.auctionHouseId(),
                        house.form(),
                        house.inheritMemo(),
                        house.readMemoVariety(),
                        house.groupByNumberPrefix(),
                        house.gradeOrder(),
                        house.relativeGrades().stream().map(String::strip).toList()))
            .toList();

    var aliasKeys = new HashSet<List<String>>();
    var varietyAliases =
        request.varietyAliases().stream()
            .map(
                alias -> {
                  var key = List.of(comparisonKey(alias.source()), comparisonKey(alias.genus()));
                  if (key.getFirst().isEmpty()
                      || !aliasKeys.add(key)
                      || comparisonKey(alias.target()).isEmpty())
                    throw new IllegalArgumentException("같은 표기가 여러 번 등록됐거나 별칭이 비어 있습니다.");
                  return new VarietyAlias(
                      alias.source().strip(), alias.target().strip(), clean(alias.genus()));
                })
            .toList();
    validateAliases(request.genusAliases());

    var memoKeys = new HashSet<List<Object>>();
    var memoAliases =
        request.memoAliases().stream()
            .map(
                alias -> {
                  var key =
                      List.<Object>of(
                          alias.auctionHouseId(),
                          comparisonKey(alias.genus()),
                          comparisonKey(alias.source()));
                  if (!houseIds.contains(alias.auctionHouseId())
                      || comparisonKey(alias.source()).isEmpty()
                      || !memoKeys.add(key)
                      || alias.varieties().stream()
                          .map(AuctionMatchingRules::comparisonKey)
                          .anyMatch(String::isEmpty))
                    throw new IllegalArgumentException("메모 별칭의 경매장·속·입력값과 대상 품종을 확인해주세요.");
                  return new MemoAlias(
                      alias.auctionHouseId(),
                      clean(alias.genus()),
                      alias.source(),
                      Set.copyOf(alias.varieties()));
                })
            .toList();
    var updated =
        new AuctionMatchingRules(
            request.version() + 1,
            varietyAliases,
            request.genusAliases(),
            memoAliases,
            houseRules,
            request.printedNamesAllowMemo(),
            request.maxRounds());
    if (!repository.append(updated))
      throw new ConflictException(
          "AUCTION_MATCHING_RULES_CHANGED", "매칭 규칙이 변경됐습니다. 최신 규칙을 다시 확인해주세요.");
    return updated;
  }

  private static String gradeKey(String value) {
    var grade = AuctionGrade.parse(value);
    return grade == null ? comparisonKey(value) : grade.normalized();
  }

  private static String clean(String value) {
    return value == null || value.isBlank() ? null : value.strip();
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
