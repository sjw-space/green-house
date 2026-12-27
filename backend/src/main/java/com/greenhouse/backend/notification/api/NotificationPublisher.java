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

  /**
   * Adds the draft's counts and targets to the notification with the same group key, as a later
   * finding about the same occurrence: the notification stays read if it was, keeps its time and
   * queues no push. A push still waiting shows the new counts. Does nothing when the group has no
   * notification.
   *
   * @throws org.springframework.transaction.IllegalTransactionStateException outside a transaction
   */
  void supplement(NotificationDraft draft);
}
