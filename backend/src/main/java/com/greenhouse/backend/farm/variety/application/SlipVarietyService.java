package com.greenhouse.backend.farm.variety.application;

import com.greenhouse.backend.audit.domain.AuditAction;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.farm.api.variety.VarietyKind;
import com.greenhouse.backend.farm.spi.variety.VarietySalesItems;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import com.greenhouse.backend.farm.variety.repository.VarietySearchNameProjection;
import com.greenhouse.backend.farm.variety.web.dto.SlipVarietyRequest;
import com.greenhouse.backend.farm.variety.web.dto.SlipVarietyResponse;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Entries for slip lines that cannot name one cultivar: no name, only the genus, or a mix. Every
 * genus offers them, and one is registered when it is first chosen.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class SlipVarietyService {

  /** Shown before anything is typed, the ones slips use most. */
  private static final int USUAL = 3;

  private static final int MAX_RESULTS = 50;

  /** In the order they are offered. */
  private static final List<VarietyKind> KINDS =
      List.of(VarietyKind.SLIP_GENUS, VarietyKind.SLIP_MIXED, VarietyKind.SLIP_NAMELESS);

  private final VarietyRepository varieties;
  private final VarietySalesItems salesItems;
  private final VarietyCodes codes;
  private final VarietyAuditSupport audit;

  private record Entry(Long id, String genus, String name, VarietyKind kind, long used) {}

  @Transactional(readOnly = true)
  public List<SlipVarietyResponse> search(String keyword) {
    String wanted = key(keyword);
    var registered = registered();
    var byKind = Comparator.comparingInt((Entry entry) -> KINDS.indexOf(entry.kind()));
    var byUse = Comparator.comparingLong(Entry::used).reversed().thenComparing(Entry::genus);
    Stream<Entry> found =
        wanted.isEmpty()
            ? registered.values().stream()
                .filter(entry -> entry.used() > 0)
                .sorted(byUse.thenComparing(byKind))
                .limit(USUAL)
            : offered(registered).stream().filter(entry -> matches(entry, wanted));
    return found
        .sorted(byKind.thenComparing(byUse))
        .limit(MAX_RESULTS)
        .map(
            entry -> new SlipVarietyResponse(entry.id(), entry.genus(), entry.name(), entry.kind()))
        .toList();
  }

  /** Returns the entry of the genus and registers it when no slip has used it yet. */
  public SlipVarietyResponse use(SlipVarietyRequest request) {
    if (!request.kind().slipOnly()) {
      throw new IllegalArgumentException("전표에서만 쓰는 종류를 골라 주세요.");
    }
    String genus = request.genus().strip();
    varieties
        .findFirstByGenusOrderByIdAsc(genus)
        .orElseThrow(() -> new NotFoundException("등록된 속이 아닙니다."));
    var variety =
        varieties
            .findByGenusAndName(genus, Variety.slipName(genus, request.kind()))
            .orElseGet(
                () -> {
                  var added = varieties.save(Variety.slipOnly(codes.next(), genus, request.kind()));
                  audit.record(AuditAction.CREATED, added, null, audit.snapshot(added));
                  return added;
                });
    return new SlipVarietyResponse(
        variety.getId(), variety.getGenus(), variety.getName(), variety.getKind());
  }

  /** The name and the genus can be typed together, in either order. */
  private static boolean matches(Entry entry, String wanted) {
    String name = key(entry.name());
    String genus = key(entry.genus());
    return (name + genus).contains(wanted) || (genus + name).contains(wanted);
  }

  /** Registered entries by genus and kind, with the number of slip items that use them. */
  private Map<String, Entry> registered() {
    var rows = varieties.findSearchNames().stream().filter(row -> row.kind().slipOnly()).toList();
    if (rows.isEmpty()) return Map.of();
    var used =
        salesItems.countByVarietyIds(rows.stream().map(VarietySearchNameProjection::id).toList());
    return rows.stream()
        .map(
            row ->
                new Entry(
                    row.id(), row.genus(), row.name(), row.kind(), used.getOrDefault(row.id(), 0L)))
        .collect(Collectors.toMap(row -> id(row.genus(), row.kind()), Function.identity()));
  }

  private List<Entry> offered(Map<String, Entry> registered) {
    var entries = new ArrayList<Entry>();
    for (String genus : varieties.findDistinctGenera())
      for (var kind : KINDS)
        entries.add(
            registered.getOrDefault(
                id(genus, kind), new Entry(null, genus, Variety.slipName(genus, kind), kind, 0)));
    return entries;
  }

  private static String id(String genus, VarietyKind kind) {
    return kind + ":" + genus;
  }

  private static String key(String value) {
    return value == null ? "" : value.replaceAll("[\\s/]", "").toLowerCase(Locale.ROOT);
  }
}
