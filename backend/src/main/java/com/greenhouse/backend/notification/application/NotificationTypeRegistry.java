package com.greenhouse.backend.notification.application;

import com.greenhouse.backend.notification.api.NotificationTypeCatalog;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import org.springframework.stereotype.Component;

/** Every notification type the modules declared, collected once at startup. */
@Component
public class NotificationTypeRegistry {

  private final Map<String, NotificationTypeDefinition> byCode = new TreeMap<>();

  public NotificationTypeRegistry(List<NotificationTypeCatalog> catalogs) {
    for (var catalog : catalogs) {
      for (var type : catalog.types()) {
        if (byCode.putIfAbsent(type.code(), type) != null)
          throw new IllegalStateException(
              "notification type " + type.code() + " is declared twice");
      }
    }
  }

  /** Types in code order. */
  public List<NotificationTypeDefinition> all() {
    return List.copyOf(byCode.values());
  }

  public Optional<NotificationTypeDefinition> find(String code) {
    return Optional.ofNullable(byCode.get(code));
  }

  /** Refuses definitions no catalog registered, so every published type is known to clients. */
  void requireRegistered(NotificationTypeDefinition type) {
    if (byCode.get(type.code()) != type)
      throw new IllegalArgumentException("notification type " + type.code() + " is not registered");
  }
}
