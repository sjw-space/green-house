package com.greenhouse.backend.notification.domain;

import com.greenhouse.backend.notification.api.NotificationSeverity;
import com.greenhouse.backend.notification.api.NotificationSourceKind;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One notification. Rows are first inserted by the group key (see the repository) and then
 * completed or merged under a row lock, so concurrent producers of the same group never lose a
 * count.
 */
@Getter
@Entity
@Table(name = "notification_events")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class NotificationEventEntity {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  /** Code of a registered {@code NotificationTypeDefinition}. */
  @Column(nullable = false, length = 60)
  private String type;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private NotificationSeverity severity;

  /** Set for role audiences; otherwise {@link #recipientUsername} names the one person. */
  @Column(length = 30)
  private String recipientRole;

  @Column(length = 100)
  private String recipientUsername;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private NotificationSourceKind sourceKind;

  @Column(nullable = false, length = 100)
  private String sourceName;

  @Column(nullable = false, unique = true, length = 200)
  private String groupKey;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private Map<String, Long> counts;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private Map<String, String> attributes;

  /** Number of drafts merged into this notification; a reader has seen up to some value. */
  @Column(nullable = false)
  private int occurrenceCount;

  @Column(nullable = false)
  private LocalDateTime firstOccurredAt;

  @Column(nullable = false)
  private LocalDateTime lastOccurredAt;

  /** Stored targets, at most {@code NotificationDraft.MAX_STORED_TARGETS}. */
  @Column(nullable = false)
  private int targetCount;

  /** Some targets were left out because the notification already held the maximum. */
  @Column(nullable = false)
  private boolean targetsTruncated;

  /** Fills a freshly inserted row. */
  public void start(Map<String, Long> counts, Map<String, String> attributes) {
    this.counts = new HashMap<>(counts);
    this.attributes = new HashMap<>(attributes);
  }

  /** Adds another occurrence of the same group. Attributes of the first occurrence are kept. */
  public void accumulate(Map<String, Long> added, LocalDateTime occurredAt) {
    supplement(added);
    occurrenceCount++;
    if (occurredAt.isAfter(lastOccurredAt)) lastOccurredAt = occurredAt;
  }

  /** Adds counts found later about the current occurrence; it stays the same occurrence. */
  public void supplement(Map<String, Long> added) {
    var merged = new HashMap<String, Long>(counts == null ? Map.of() : counts);
    added.forEach((key, value) -> merged.merge(key, value, Long::sum));
    counts = merged;
  }

  /** Records targets stored for this occurrence. */
  public void addTargets(int stored, boolean truncated) {
    targetCount += stored;
    targetsTruncated |= truncated;
  }

  public Map<String, Long> getCounts() {
    return counts == null ? Map.of() : Map.copyOf(counts);
  }

  public Map<String, String> getAttributes() {
    return attributes == null ? Map.of() : Map.copyOf(attributes);
  }
}
