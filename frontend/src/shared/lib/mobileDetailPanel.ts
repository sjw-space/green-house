"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { MOBILE_LAYOUT_QUERY } from "@/shared/config/mobileLayout";

import { backLayers } from "./backLayers";
import {
  listReturn,
  MOBILE_DETAIL_PARAM,
  MOBILE_DETAIL_VALUE,
  type MobileDetailOpening,
} from "./mobileDetailLink";

/*
 * The selection stays in its own URL parameter as on wider screens (the first row is selected on
 * its own); `panel=detail` records that the person opened the detail, so back returns to the list.
 */

/** The list the open detail came from, in this page load; null for links and reloads. */
let opening: MobileDetailOpening | null = null;

/** The Navigation API, where the browser has it: history positions and their URLs. */
type NavigationHistory = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

function navigationHistory() {
  return (window as { navigation?: NavigationHistory }).navigation ?? null;
}

function pathAndQuery(url: string | null) {
  if (!url) return null;
  const parsed = new URL(url, window.location.href);
  return `${parsed.pathname}${parsed.search}`;
}

/**
 * Call inside the URL update that selects a row from the list (the push, not the automatic
 * first-row replace). On wider screens it leaves the URL alone.
 */
export function openMobileDetailParam(params: URLSearchParams) {
  if (
    typeof window === "undefined" ||
    !window.matchMedia(MOBILE_LAYOUT_QUERY).matches
  )
    return;
  if (!isMobileDetailOpen(new URLSearchParams(window.location.search)))
    opening = {
      pathname: window.location.pathname,
      listUrl: `${window.location.pathname}${window.location.search}`,
      index: currentHistoryIndex(),
    };
  params.set(MOBILE_DETAIL_PARAM, MOBILE_DETAIL_VALUE);
}

export function isMobileDetailOpen(params: Pick<URLSearchParams, "get">) {
  return params.get(MOBILE_DETAIL_PARAM) === MOBILE_DETAIL_VALUE;
}

/** Whether the detail showing on this screen was opened from its list in this page load. */
export function wasMobileDetailOpenedFromList() {
  return (
    typeof window !== "undefined" &&
    opening?.pathname === window.location.pathname
  );
}

export function currentHistoryIndex() {
  return navigationHistory()?.currentEntry?.index ?? null;
}

/** Goes back to the history entry at `index` if it still shows `url`, else shows `url` here. */
export function returnToEntry(index: number | null, url: string) {
  goBack({ pathname: window.location.pathname, listUrl: url, index });
}

export function closeMobileDetail() {
  const from = opening;
  opening = null;
  goBack(from);
}

/** Set while the detail is being edited: may ask, and tells whether to leave. */
let leaveGuard: (() => Promise<boolean>) | null = null;

export function guardMobileDetail(guard: () => Promise<boolean>) {
  leaveGuard = guard;
  return () => {
    if (leaveGuard === guard) leaveGuard = null;
  };
}

/** `‹ 목록`: like `closeMobileDetail`, but does not drop edited input without asking. */
export async function leaveMobileDetail() {
  if (leaveGuard && !(await leaveGuard())) return;
  closeMobileDetail();
}

function goBack(from: MobileDetailOpening | null) {
  const layers = backLayers();
  layers.write(() => {
    const step = listReturn(from, {
      pathname: window.location.pathname,
      search: window.location.search,
      index: currentHistoryIndex(),
      urlAt: (index) =>
        pathAndQuery(navigationHistory()?.entries()[index]?.url ?? null),
    });
    if (step.kind === "go") layers.traverse(step.delta);
    else window.history.replaceState(layers.state(), "", step.url);
  });
}

export function useMobileDetailPanel() {
  const open = isMobileDetailOpen(useSearchParams());
  useEffect(() => {
    // Left with the browser's own back: the next detail records its list again.
    if (!open) opening = null;
  }, [open]);
  const close = useCallback(() => closeMobileDetail(), []);
  return { open, close };
}

/**
 * For lists whose selection is not in the URL: adds a history entry for the detail so back
 * returns to the list. Does nothing on wider screens or when the detail is already showing.
 */
export function pushMobileDetailPanel() {
  backLayers().write(() => {
    const params = new URLSearchParams(window.location.search);
    if (isMobileDetailOpen(params)) return;
    openMobileDetailParam(params);
    if (!isMobileDetailOpen(params)) return;
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`,
    );
  });
}
