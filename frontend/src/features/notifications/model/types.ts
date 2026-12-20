import type { components } from "@/shared/api/generated/openapi";

type Schemas = components["schemas"];

export type NotificationType = NonNullable<
  Schemas["NotificationResponse"]["type"]
>;

export type NotificationSeverity = NonNullable<
  Schemas["NotificationResponse"]["severity"]
>;

export type NotificationItem = {
  id: number;
  type: NotificationType;
  severity: NotificationSeverity;
  subject: { kind: string; ref: string } | null;
  counts: Record<string, number>;
  attributes: Record<string, string>;
  occurrenceCount: number;
  firstOccurredAt: string;
  lastOccurredAt: string;
  read: boolean;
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
