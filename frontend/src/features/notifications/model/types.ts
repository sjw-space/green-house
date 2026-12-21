import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];

export type NotificationType = Schemas["NotificationType"];

export type NotificationSeverity = NonNullable<
  Schemas["NotificationResponse"]["severity"]
>;

export type NotificationItem = {
  id: number;
  type: NotificationType;
  severity: NotificationSeverity;
  /** Stored targets (at most 200); `target` is set when there is exactly one. */
  targetCount: number;
  targetsTruncated: boolean;
  target: { kind: string; ref: string } | null;
  counts: Record<string, number>;
  attributes: Record<string, string>;
  occurrenceCount: number;
  firstOccurredAt: string;
  lastOccurredAt: string;
  read: boolean;
};

/** Where a target stands now, judged by the module that owns it. */
export type NotificationTargetState = NonNullable<
  Schemas["NotificationTargetStateResponse"]["state"]
>;

/** A target with its state now and the values its module shows it by. */
export type NotificationTargetStatus = {
  kind: string;
  ref: string;
  state: NotificationTargetState;
  facts: Record<string, string>;
};

export type NotificationPage = {
  content: NotificationItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type NotificationSummary = {
  unreadCount: number;
  latestId: number | null;
};

export type PushConfig = {
  enabled: boolean;
  publicKey: string | null;
  /** Farm-time quiet hours, "HH:mm"; equal values mean none. */
  quietStart: string;
  quietEnd: string;
};

export type PushSubscriptionPayload = {
  endpoint: Schemas["PushSubscriptionRequest"]["endpoint"];
  keys: { p256dh: string; auth: string };
};

export type PushTypePreference = {
  type: NotificationType;
  /** False when the user muted pushes of this type; the app still lists them. */
  enabled: boolean;
};

export type PushPreferences = { types: PushTypePreference[] };

export type PushTestResult = {
  subscriptions: number;
  delivered: number;
};
