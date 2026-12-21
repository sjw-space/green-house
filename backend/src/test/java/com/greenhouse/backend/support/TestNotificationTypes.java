package com.greenhouse.backend.support;

import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationTypeDefinition.optional;

import com.greenhouse.backend.notification.api.NotificationAudience;
import com.greenhouse.backend.notification.api.NotificationTypeCatalog;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import java.util.List;

/** A person-addressed type, so tests cover recipients no production type uses yet. */
public class TestNotificationTypes implements NotificationTypeCatalog {

  public static final NotificationTypeDefinition PERSONAL =
      NotificationTypeDefinition.of("TEST_PERSONAL", INFO)
          .audience(NotificationAudience.person())
          .counts("items")
          .attributes(optional("note"))
          .build();

  @Override
  public List<NotificationTypeDefinition> types() {
    return List.of(PERSONAL);
  }
}
