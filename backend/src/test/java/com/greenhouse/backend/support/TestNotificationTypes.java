package com.greenhouse.backend.support;

import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationTypeDefinition.optional;

import com.greenhouse.backend.notification.api.NotificationAudience;
import com.greenhouse.backend.notification.api.NotificationTargetReader;
import com.greenhouse.backend.notification.api.NotificationTargetState;
import com.greenhouse.backend.notification.api.NotificationTypeCatalog;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * A person-addressed type pointing at test items, so tests cover recipients and targets no
 * production type uses. Item refs starting with {@code open}/{@code closed} have that state; others
 * are gone. Open items are described by their ref as {@code label}.
 */
public class TestNotificationTypes implements NotificationTypeCatalog, NotificationTargetReader {

  public static final String ITEM = "TEST_ITEM";

  public static final NotificationTypeDefinition PERSONAL =
      NotificationTypeDefinition.of("TEST_PERSONAL", INFO)
          .audience(NotificationAudience.person())
          .counts("items")
          .attributes(optional("note"))
          .targets(ITEM)
          .build();

  @Override
  public List<NotificationTypeDefinition> types() {
    return List.of(PERSONAL);
  }

  @Override
  public Set<String> kinds() {
    return Set.of(ITEM);
  }

  @Override
  public Map<String, NotificationTargetState> read(String kind, Collection<String> refs) {
    var states = new HashMap<String, NotificationTargetState>();
    for (String ref : refs) {
      if (ref.startsWith("open")) states.put(ref, NotificationTargetState.OPEN);
      if (ref.startsWith("closed")) states.put(ref, NotificationTargetState.CLOSED);
    }
    return states;
  }

  @Override
  public Map<String, Map<String, String>> describe(String kind, Collection<String> refs) {
    var facts = new HashMap<String, Map<String, String>>();
    for (String ref : refs) if (ref.startsWith("open")) facts.put(ref, Map.of("label", ref));
    return facts;
  }
}
