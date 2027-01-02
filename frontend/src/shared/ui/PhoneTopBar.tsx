"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { createPortal } from "react-dom";
import { useMobileLayout } from "@/shared/lib/useMobileLayout";

type Slot = HTMLElement | null;

const SlotContext = createContext<Slot>(null);
const SetSlotContext = createContext<Dispatch<SetStateAction<Slot>>>(() => {});

type Back = {
  /** The screen it goes back to. */
  label: string;
  /** The name of what is open, in place of the screen's. */
  title?: string;
  /** After the title, quieter. */
  note?: string | null;
  go: { href: string } | { onBack: () => void };
};
const BackContext = createContext<Back | null>(null);
const SetBackContext = createContext<Dispatch<SetStateAction<Back | null>>>(
  () => {},
);

export function PhoneTopBarProvider({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<Slot>(null);
  const [back, setBack] = useState<Back | null>(null);
  return (
    <SetSlotContext value={setSlot}>
      <SetBackContext value={setBack}>
        <SlotContext value={slot}>
          <BackContext value={back}>{children}</BackContext>
        </SlotContext>
      </SetBackContext>
    </SetSlotContext>
  );
}

/** What the page put in the top line with `PhoneBack`. */
export function usePhoneBack() {
  return useContext(BackContext);
}

/**
 * Below 1024px turns the menu button into a way back to the screen this one was opened from, and
 * names what is open. For a screen with an address of its own; the detail of a list has
 * `TabSplit mobileDetail`.
 */
export function PhoneBack({
  label,
  title,
  note,
  href,
  onBack,
}: Omit<Back, "go"> & { href?: string; onBack?: () => void }) {
  const setBack = useContext(SetBackContext);
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    setBack({
      label,
      title,
      note,
      go: href ? { href } : { onBack: () => latest.current?.() },
    });
    return () => setBack(null);
  }, [href, label, note, setBack, title]);
  return null;
}

/** The room between the name of the screen and the bell. */
export function PhoneTopBarSlot() {
  const setSlot = useContext(SetSlotContext);
  return (
    <div ref={setSlot} className="flex min-w-0 flex-1 items-center gap-2" />
  );
}

/** Null on wide screens, and while a detail covers the list the bar belongs to. */
export function usePhoneTopBar() {
  const slot = useContext(SlotContext);
  return useMobileLayout() === true ? slot : null;
}

/**
 * Below 1024px puts a count and the one button of the screen on the top line, next to the name of
 * the screen, instead of on a line of their own. Draws nothing on wide screens.
 */
export function PhoneTopBar({
  count,
  children,
}: {
  count?: ReactNode;
  children?: ReactNode;
}) {
  const slot = usePhoneTopBar();
  if (!slot) return null;
  return createPortal(
    <>
      <span className="min-w-0 flex-1 truncate text-sm text-foreground-subtle">
        {count}
      </span>
      {children ? (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      ) : null}
    </>,
    slot,
  );
}
