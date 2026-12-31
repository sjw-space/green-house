"use client";

import { useState } from "react";

const MENU_HEIGHT = 300;
/** Between the field and the menu, and between the menu and the edge of the screen. */
const GAPS = 20;

/**
 * react-select measures its menu when it opens. Options that arrive later make it grow past the
 * edge of the screen, so this measures the room around the field instead. Mark the field's wrapper
 * with `data-select-field` and call `measure` when the menu opens.
 */
export function useSelectMenuRoom(inputId: string) {
  const [room, setRoom] = useState<{
    menuPlacement: "bottom" | "top";
    maxMenuHeight: number;
  }>({ menuPlacement: "bottom", maxMenuHeight: MENU_HEIGHT });

  function measure() {
    const field = document
      .getElementById(inputId)
      ?.closest("[data-select-field]")
      ?.getBoundingClientRect();
    if (!field) return;
    const below = window.innerHeight - field.bottom - GAPS;
    const above = field.top - GAPS;
    const upward = below < MENU_HEIGHT && above > below;
    setRoom({
      menuPlacement: upward ? "top" : "bottom",
      maxMenuHeight: Math.min(MENU_HEIGHT, upward ? above : below),
    });
  }

  return { room, measure };
}
