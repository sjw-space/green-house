package com.greenhouse.backend.ai.tool.application;

import com.greenhouse.backend.ai.api.AgentException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class AgentToolGateway {
  private static final int MAX_STEPS = 40;
  private static final int SEARCH_LIMIT = 10;
  private final VarietySearchApi varieties;
  private final BusinessPartnerQueryApi partners;
  private final Clock clock;
  private final int maxCalls;
  private final long timeoutSeconds;
  private final Map<String, Scope> scopes = new ConcurrentHashMap<>();
  private final SecureRandom random = new SecureRandom();

  public AgentToolGateway(
      VarietySearchApi varieties,
      BusinessPartnerQueryApi partners,
      Clock clock,
      @Value("${app.ai.max-tool-calls:20}") int maxCalls,
      @Value("${app.ai.timeout-seconds:120}") long timeoutSeconds) {
    this.varieties = varieties;
    this.partners = partners;
    this.clock = clock;
    if (maxCalls < 1 || maxCalls > 300 || timeoutSeconds < 1 || timeoutSeconds > 600)
      throw new IllegalArgumentException("AI limits are outside their supported range");
    this.maxCalls = maxCalls;
    this.timeoutSeconds = timeoutSeconds;
  }

  public Scope open(String requestId, String actor) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    var token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    var scope = new Scope(requestId, actor, token, clock.instant().plusSeconds(timeoutSeconds));
    scopes.put(token, scope);
    return scope;
  }

  public List<?> execute(String authorization, String name, Arguments args) {
    String token =
        authorization != null && authorization.startsWith("Bearer ")
            ? authorization.substring(7)
            : "";
    var scope = requireScope(token);
    if (!Set.of("search_varieties", "search_partners").contains(name))
      throw new AgentException(403, "AI_TOOL_NOT_ALLOWED", "허용되지 않은 AI 도구입니다.");
    if (scope.calls.incrementAndGet() > maxCalls)
      throw new AgentException(429, "AI_TOOL_LIMIT", "도구 호출 한도를 초과했습니다.");
    if (args == null
        || args.query() == null
        || args.query().isBlank()
        || args.query().length() > 100
        || (args.genus() != null && args.genus().length() > 100))
      throw new AgentException(400, "AI_TOOL_ARGUMENT_INVALID", "검색어는 1~100자여야 합니다.");
    var log = LoggerFactory.getLogger(AgentToolGateway.class);
    long started = System.nanoTime();
    scope.runningCalls.incrementAndGet();
    var lookup = new Lookup(name, args.query().trim(), null);
    scope.latestLookup = lookup;
    scope.changed();
    try {
      List<?> result;
      if (name.equals("search_varieties")) {
        result = scope.lookupVarieties(args.query(), args.genus());
      } else {
        result = scope.lookupPartners(args.query(), args.auctionHouse());
      }
      log.info(
          "ai_tool requestId={} tool={} durationMs={} success=true count={}",
          scope.requestId,
          name,
          (System.nanoTime() - started) / 1000000,
          result.size());
      lookup = new Lookup(name, lookup.query(), result.size());
      scope.latestLookup = lookup;
      scope.step(StepKind.LOOKUP_DONE, List.of(), lookup);
      return result;
    } catch (RuntimeException e) {
      log.info(
          "ai_tool requestId={} tool={} durationMs={} success=false",
          scope.requestId,
          name,
          (System.nanoTime() - started) / 1000000);
      throw e;
    } finally {
      scope.runningCalls.decrementAndGet();
      scope.changed();
    }
  }

  /**
   * @param results number of entries found, or null while searching
   */
  @Schema(name = "AiSlipLookup")
  public record Lookup(
      String tool,
      String query,
      @Schema(nullable = true, description = "찾은 후보 수. 검색 중이면 null") Integer results) {}

  /** Things that really happened during one execution. Nothing here is estimated. */
  public enum StepKind {
    READING_STARTED,
    LOOKUP_DONE,
    FIRST_READ_DONE,
    REREAD_STARTED,
    REREAD_DONE,
    REREAD_FAILED,
    CHECKING_STARTED;

    private static final Set<StepKind> FROM_RUNTIME =
        EnumSet.of(FIRST_READ_DONE, REREAD_STARTED, REREAD_DONE, REREAD_FAILED);
  }

  @Schema(name = "AiSlipProgressStep")
  public record Step(
      @Schema(description = "요청 안에서 1부터 증가하는 순번") int sequence,
      StepKind kind,
      Instant at,
      List<String> photoIds,
      @Schema(nullable = true) Lookup lookup) {}

  public record Activity(Lookup latestLookup, boolean searching, int calls, String summary) {}

  public void reportSummary(String authorization, String summary) {
    String token =
        authorization != null && authorization.startsWith("Bearer ")
            ? authorization.substring(7)
            : "";
    var scope = requireScope(token);
    if (summary == null || summary.isBlank() || summary.length() > 2000)
      throw new AgentException(400, "AI_PROGRESS_INVALID", "진행 설명을 확인해주세요.");
    scope.summary = summary.trim();
    scope.changed();
  }

  /** A stage only the runtime can see, such as reading blurred photos again in high resolution. */
  public void reportStep(String authorization, StepKind kind, List<String> photoIds) {
    String token =
        authorization != null && authorization.startsWith("Bearer ")
            ? authorization.substring(7)
            : "";
    var scope = requireScope(token);
    if (!StepKind.FROM_RUNTIME.contains(kind)
        || photoIds == null
        || photoIds.size() > 10
        || photoIds.stream().anyMatch(id -> id == null || !id.matches("[-a-zA-Z0-9]{1,64}")))
      throw new AgentException(400, "AI_PROGRESS_INVALID", "진행 단계를 확인해주세요.");
    scope.step(kind, photoIds, null);
    scope.changed();
  }

  private Scope requireScope(String token) {
    var scope = scopes.get(token);
    if (scope == null || !scope.expiresAt.isAfter(clock.instant()))
      throw new AgentException(403, "AI_TOOL_ACCESS_DENIED", "유효한 AI 실행 권한이 필요합니다.");
    return scope;
  }

  public record Arguments(String query, String genus, Boolean auctionHouse) {}

  public final class Scope implements AutoCloseable {
    public final String requestId;
    public final String actor;
    private final String token;
    private final Instant expiresAt;
    private final AtomicInteger calls = new AtomicInteger();
    private final AtomicInteger runningCalls = new AtomicInteger();
    private volatile Lookup latestLookup;
    private volatile String summary;
    private final Deque<Step> steps = new ArrayDeque<>();
    private int sequence;
    private volatile Runnable activityListener = () -> {};

    public void onActivity(Runnable listener) {
      activityListener = listener;
    }

    public void step(StepKind kind, List<String> photoIds) {
      step(kind, photoIds, null);
    }

    private void step(StepKind kind, List<String> photoIds, Lookup lookup) {
      synchronized (steps) {
        if (steps.size() == MAX_STEPS) steps.removeFirst();
        steps.addLast(new Step(++sequence, kind, clock.instant(), List.copyOf(photoIds), lookup));
      }
    }

    /** The latest steps, oldest first. */
    public List<Step> steps() {
      synchronized (steps) {
        return List.copyOf(steps);
      }
    }

    private void changed() {
      activityListener.run();
    }

    private final Map<Long, VarietySearchApi.Option> varieties = new ConcurrentHashMap<>();
    private final Map<Long, BusinessPartnerQueryApi.Option> partners = new ConcurrentHashMap<>();
    private final Map<Long, Optional<BusinessPartnerQueryApi.Option>> partnerIdLookups =
        new ConcurrentHashMap<>();
    private NameIndex<VarietySearchApi.Option> varietyNames;
    private NameIndex<BusinessPartnerQueryApi.Option> partnerNames;

    private Scope(String requestId, String actor, String token, Instant expiresAt) {
      this.requestId = requestId;
      this.actor = actor;
      this.token = token;
      this.expiresAt = expiresAt;
    }

    public String token() {
      return token;
    }

    public Activity activity() {
      return new Activity(latestLookup, runningCalls.get() > 0, calls.get(), summary);
    }

    public int calls() {
      return calls.get();
    }

    public VarietySearchApi.Option variety(Long id) {
      return id == null ? null : varieties.get(id);
    }

    /** Resolve configured defaults independently of names and agent search candidates. */
    public BusinessPartnerQueryApi.Option lookupPartnerById(long id) {
      if (id <= 0) return null;
      return partnerIdLookups
          .computeIfAbsent(
              id,
              key -> {
                try {
                  var found = AgentToolGateway.this.partners.getInfo(key);
                  return Optional.of(
                      new BusinessPartnerQueryApi.Option(
                          found.id(), found.name(), found.partnerType(), found.active()));
                } catch (NotFoundException e) {
                  return Optional.empty();
                }
              })
          .orElse(null);
    }

    /** Registered names as of the first lookup, read once per execution. */
    public synchronized NameIndex<VarietySearchApi.Option> varietyNames() {
      if (varietyNames == null) varietyNames = AgentToolGateway.this.varieties.openNameIndex();
      return varietyNames;
    }

    public synchronized NameIndex<BusinessPartnerQueryApi.Option> partnerNames() {
      if (partnerNames == null) partnerNames = AgentToolGateway.this.partners.openNameIndex();
      return partnerNames;
    }

    private List<VarietySearchApi.Option> lookupVarieties(String query, String genus) {
      String hint = genus == null ? "" : genus.trim();
      var found =
          varietyNames().search(query, v -> true, v -> v.genus().equals(hint), SEARCH_LIMIT);
      found.forEach(v -> varieties.put(v.id(), v));
      return found;
    }

    private List<BusinessPartnerQueryApi.Option> lookupPartners(
        String query, Boolean auctionHouse) {
      var found =
          partnerNames()
              .search(
                  query,
                  p ->
                      auctionHouse == null
                          || auctionHouse == (p.partnerType() == PartnerType.AUCTION_HOUSE),
                  p -> false,
                  SEARCH_LIMIT);
      found.forEach(p -> partners.put(p.id(), p));
      return found;
    }

    public BusinessPartnerQueryApi.Option partner(Long id) {
      return id == null ? null : partners.get(id);
    }

    public void close() {
      scopes.remove(token, this);
      activityListener = () -> {};
    }
  }
}
