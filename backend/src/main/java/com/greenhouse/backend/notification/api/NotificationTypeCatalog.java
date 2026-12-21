package com.greenhouse.backend.notification.api;

import java.util.List;

/**
 * Registers the notification types a module publishes. The notification module collects every
 * catalog bean at startup and refuses drafts of types no catalog declared.
 */
public interface NotificationTypeCatalog {

  List<NotificationTypeDefinition> types();
}
