package com.greenhouse.backend.notification.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;

@Embeddable
public record NotificationTargetId(
    @Column(name = "notification_id") Long notificationId,
    @Column(length = 50) String kind,
    @Column(length = 200) String ref)
    implements Serializable {}
