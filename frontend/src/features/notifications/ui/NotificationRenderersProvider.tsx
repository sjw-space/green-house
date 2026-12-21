"use client";

import { createContext, useContext } from "react";
import type { NotificationRenderers } from "../model/renderers";

const NotificationRenderersContext = createContext<
  Partial<NotificationRenderers>
>({});

/** Gives the notification screens the renderers each feature registered for its types. */
export function NotificationRenderersProvider({
  renderers,
  children,
}: {
  renderers: NotificationRenderers;
  children: React.ReactNode;
}) {
  return (
    <NotificationRenderersContext.Provider value={renderers}>
      {children}
    </NotificationRenderersContext.Provider>
  );
}

export function useNotificationRenderers() {
  return useContext(NotificationRenderersContext);
}
