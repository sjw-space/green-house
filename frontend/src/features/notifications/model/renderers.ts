import type { Route } from "next";
import type { components } from "@/shared/api/generated/openapi";
import type { NotificationType } from "./types";

type Schemas = components["schemas"];

/** What the server sends for one type: narrowing by `type` gives its count and attribute keys. */
export type NotificationContent<T extends NotificationType> = Pick<
  Extract<Schemas["NotificationResponse"], { type: T }>,
  "type" | "counts" | "attributes"
>;

/**
 * Wording of one type. Modules that hold wording import nothing at run time: the service worker
 * build copies them (frontend/pwa/notification-wording.json), so phone notifications and the app
 * read the same text.
 */
export type NotificationWording<T extends NotificationType> = {
  /** Also the type's name in the push settings. */
  title: string;
  detail: (item: NotificationContent<T>) => string;
};

export type NotificationWordings<T extends NotificationType> = {
  [K in T]: NotificationWording<K>;
};

/**
 * How the app shows one type. The feature that owns the type's screens provides it; it alone
 * knows their URL parameters.
 */
export type NotificationRenderer<T extends NotificationType> =
  NotificationWording<T> & {
    /** Screen the notification opens; it shows the current state, not the state then. */
    open: (item: NotificationContent<T>) => Route;
  };

/** Renderers of some types; the app shell checks that together they cover every type. */
export type NotificationRenderers<
  T extends NotificationType = NotificationType,
> = { [K in T]: NotificationRenderer<K> };
