package com.greenhouse.backend.notification.api;

/**
 * Records notifications in the caller's transaction, so a notification exists exactly when the
 * business change it reports commits.
 */
public interface NotificationPublisher {

  /**
   * Stores the draft or merges it into the notification with the same group key.
   *
   * @throws org.springframework.transaction.IllegalTransactionStateException outside a transaction
   */
  void publish(NotificationDraft draft);
}
