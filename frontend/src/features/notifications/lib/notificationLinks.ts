import type { Route } from "next";
import { salesHref } from "@/shared/config/routes";
import type { NotificationTarget } from "./notificationView";

export function notificationHref(target: NotificationTarget): Route {
  return salesHref(target.tab, target.params) as Route;
}
