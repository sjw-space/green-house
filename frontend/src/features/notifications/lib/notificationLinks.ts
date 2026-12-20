import type { Route } from "next";
import { SETTINGS_ROUTE, salesHref } from "@/shared/config/routes";
import type { NotificationTarget } from "./notificationView";

export function notificationHref(target: NotificationTarget): Route {
  switch (target.kind) {
    case "sales":
      return salesHref(target.tab, target.params) as Route;
    case "settings":
      return SETTINGS_ROUTE.tab(target.tab) as Route;
  }
}
