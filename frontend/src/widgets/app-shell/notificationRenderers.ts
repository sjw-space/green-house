import type { NotificationRenderers } from "@/features/notifications";
import { auctionNotificationRenderers } from "@/features/sales";

/**
 * Every notification type and the feature that shows it. Fails to compile when the API gains a
 * type no feature renders.
 */
export const notificationRenderers = {
  ...auctionNotificationRenderers,
} satisfies NotificationRenderers;
