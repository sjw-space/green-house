package com.greenhouse.backend.farm.variety.application;

import com.greenhouse.backend.audit.application.AuditEvent;
import com.greenhouse.backend.audit.application.AuditEventWriter;
import com.greenhouse.backend.audit.domain.AuditAction;
import com.greenhouse.backend.audit.domain.AuditSource;
import com.greenhouse.backend.farm.variety.domain.Variety;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class VarietyAuditSupport {

  private final AuditEventWriter auditWriter;

  public Map<String, Object> snapshot(Variety variety) {
    var data = new LinkedHashMap<String, Object>();
    data.put("code", variety.getCode());
    data.put("genus", variety.getGenus());
    data.put("name", variety.getName());
    data.put("kind", variety.getKind());
    data.put("alias", variety.getAlias());
    data.put("defaultPotSize", variety.getDefaultPotSize());
    data.put("color", variety.getColor());
    data.put("active", variety.isActive());
    data.put("description", variety.getDescription());
    data.put("memo", variety.getMemo());
    return data;
  }

  public Long record(
      AuditAction action, Variety variety, Map<String, Object> before, Map<String, Object> after) {
    return record(action, variety, before, after, Map.of());
  }

  /** The kept variety's new aliases and the last state of the one that goes away. */
  public void recordMerged(
      Variety kept,
      Map<String, Object> keptBefore,
      Variety merged,
      Map<String, Object> mergedBefore,
      Map<String, Object> context) {
    record(AuditAction.UPDATED, kept, keptBefore, snapshot(kept), context);
    record(AuditAction.MERGED, merged, mergedBefore, null, context);
  }

  private Long record(
      AuditAction action,
      Variety variety,
      Map<String, Object> before,
      Map<String, Object> after,
      Map<String, Object> context) {
    return auditWriter.record(
        action,
        AuditSource.VARIETY_MANAGEMENT,
        new AuditEvent.Target("VARIETY", variety.getId(), null, null, null, variety.getId()),
        before,
        after,
        context);
  }
}
