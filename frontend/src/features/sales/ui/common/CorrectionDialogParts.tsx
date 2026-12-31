"use client";

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { salesHref } from "@/shared/config/routes";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { BlockerCard } from "../../lib/collectedConnection";

export const correctionInput =
  "h-10 w-full min-w-0 rounded-md border border-input bg-white px-3 text-sm font-normal text-foreground max-lg:text-base";

/**
 * The one window of a task. The form and the reasons it is blocked share it, so a form that turns
 * out to be blocked does not close and open another window.
 */
export function DialogFrame({
  eyebrow,
  title,
  form = false,
  width = "max-w-xl",
  phoneBack,
  footerNote,
  saving = false,
  onClose,
  onRestoreFocus,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  /** Ask before dropping what was entered. */
  form?: boolean;
  width?: string;
  /** For a long form: below 1024px it fills the screen, with `‹` back to the screen named here. */
  phoneBack?: string;
  /** One line beside the buttons. */
  footerNote?: ReactNode;
  saving?: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      saving={saving}
      confirmDiscard={form}
      onOpenChange={(open) => !open && !saving && onClose()}
    >
      <DialogContent
        // Centred by margins: under `translate` the fixed menus of its selects would be placed from
        // this window, not the screen.
        className={`inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] translate-none flex-col rounded-md ${width}`}
        {...(phoneBack
          ? { phoneScreen: { title, back: phoneBack } }
          : { phoneSheet: { title } })}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <header className="shrink-0 border-b border-border-subtle px-5 py-4 pr-14 max-lg:hidden">
          <DialogDescription className="text-sm font-semibold text-muted-foreground">
            {eyebrow}
          </DialogDescription>
          <DialogTitle className="mt-0.5 text-xl font-bold">
            {title}
          </DialogTitle>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-lg:px-4">
          {children}
        </div>
        <DialogActions
          flush
          className="flex shrink-0 items-center justify-end gap-2 border-t border-border-subtle px-5 py-3"
        >
          {footerNote && (
            <p className="mr-auto text-sm text-muted-foreground max-lg:hidden">
              {footerNote}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className={actions ? "max-lg:hidden" : undefined}
            disabled={saving}
            onClick={onClose}
          >
            {actions ? "돌아가기" : "닫기"}
          </Button>
          {actions}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function BlockerCards({
  cards,
  onRefresh,
}: {
  cards: BlockerCard[];
  onRefresh: () => void;
}) {
  return (
    <ul className="space-y-3">
      {cards.map(({ key, label: name, text, target }) => (
        <li
          key={key}
          className="space-y-2 rounded-md border border-border px-4 py-3.5"
        >
          <StatusBadge tone="red">{name}</StatusBadge>
          <p className="text-sm">{text}</p>
          {target?.kind === "refresh" && (
            <Button type="button" variant="outline" onClick={onRefresh}>
              {target.label}
            </Button>
          )}
          {target?.kind === "lot" && (
            <Button asChild variant="outline">
              <Link
                href={
                  salesHref("auction", {
                    lotId: target.lotId,
                    ...MOBILE_DETAIL_LINK,
                  }) as Route
                }
              >
                {target.label}
              </Link>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ReasonField({
  label: name,
  hint,
  required = true,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField label={name} hint={hint} required={required}>
      <input
        className={correctionInput}
        required={required}
        maxLength={500}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </FormField>
  );
}

export function Change({
  name,
  before,
  after,
  text = false,
}: {
  name: string;
  before: string;
  after: string;
  /** Written text, which may take several lines. */
  text?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={`text-foreground-subtle ${text ? "shrink-0" : "min-w-0"}`}>
        {name}
      </dt>
      <dd
        className={
          text ? "min-w-0 text-right break-words" : "shrink-0 tabular-nums"
        }
      >
        <del className="mr-1.5 text-muted-foreground">
          <span className="sr-only">변경 전 </span>
          {before}
        </del>
        <ins className="font-bold text-amber-800 no-underline">
          <span className="sr-only">변경 후 </span>
          {after}
        </ins>
      </dd>
    </div>
  );
}

/** What saving changes, as counted by the server. Rows are `Change`s. */
export function ChangesSection({
  title,
  loading,
  children,
}: {
  title: string;
  loading: boolean;
  /** Left out until the server has answered once. */
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      aria-live="polite"
      aria-busy={loading}
      className={`rounded-md border border-border px-4 py-3 text-sm ${loading ? "opacity-60" : ""}`}
    >
      <h3 className="font-bold">{title}</h3>
      {children ? (
        <dl className="mt-2 space-y-1.5">{children}</dl>
      ) : (
        <p className="mt-2 text-muted-foreground">
          {loading ? "바뀌는 내용을 계산하고 있습니다." : "–"}
        </p>
      )}
    </section>
  );
}
