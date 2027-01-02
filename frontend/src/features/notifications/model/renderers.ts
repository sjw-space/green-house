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

/** The one target of a notification of this type, as the owning feature reads it. */
export type NotificationTargetOf<T extends NotificationType> = NonNullable<
  Extract<Schemas["NotificationResponse"], { type: T }>["target"]
>;

/**
 * How the notification detail lists one target: a name, then details that each stay on one line.
 */
export type NotificationTargetText = { label: string; details: string[] };

/** A count of the notification, large under its name. */
export type NotificationFigure = {
  label: string;
  value: number;
  unit: string;
  /** Counts what someone still has to do: coloured, and beside the name, while above zero. */
  leftToDo?: boolean;
};

/** What a notification says about itself: counts, then names and dates. */
export type NotificationSummaryText = {
  figures: NotificationFigure[];
  fields: { label: string; value: string | undefined }[];
  /** E.g. that the counts are those of the moment it was sent. */
  note?: string;
};

/** A column of the table of targets, after their name; `value` reads the facts of one. */
export type NotificationTargetColumn = {
  label: string;
  align?: "right";
  /** Left out where the table is narrower; always shown without it. */
  showFrom?: "medium" | "wide";
  value: (facts: Record<string, string>) => string | undefined;
};

/**
 * How the app shows one type. The feature that owns the type's screens provides it; it alone
 * knows their URL parameters.
 */
export type NotificationRenderer<T extends NotificationType> =
  NotificationWording<T> & {
    /**
     * Screen listing what the notification is about, for notifications with several targets or
     * none. It shows the current state, not the state then.
     */
    open: (item: NotificationContent<T>) => Route;
    /** Beside the list on wide screens: shown instead of a table of its targets. */
    summarize?: (item: NotificationContent<T>) => NotificationSummaryText;
    /** What the targets are called there, e.g. "출하 품목". */
    targetName?: string;
    targetColumns?: NotificationTargetColumn[];
    /** The button that opens the one thing the notification is about. */
    openLabel?: string;
  } & ([NotificationTargetOf<T>] extends [never]
      ? unknown
      : {
          /**
           * Screen with the target selected: for notifications with exactly one, and for each row
           * of the notification detail.
           */
          openTarget: (target: NotificationTargetOf<T>) => Route;
          /**
           * Text of a target in the notification detail, from the values its module sent. They
           * are missing for targets that no longer exist.
           */
          describeTarget: (
            target: NotificationTargetOf<T> & { facts: Record<string, string> },
          ) => NotificationTargetText;
        });

/** Renderers of some types; the app shell checks that together they cover every type. */
export type NotificationRenderers<
  T extends NotificationType = NotificationType,
> = { [K in T]: NotificationRenderer<K> };
