/**
 * Notifications: committed business facts that a person did not cause and can act on. Producers
 * publish through {@code notification.api} inside their own transaction; this module stores, groups
 * and tracks reading per user. It never owns business state.
 */
package com.greenhouse.backend.notification;
