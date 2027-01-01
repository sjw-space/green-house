"use client";

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { salesHref } from "@/shared/config/routes";
import { MOBILE_DETAIL_LINK } from "@/shared/lib/mobileDetailLink";
import {
  DialogCard,
  DialogList,
  DialogSection,
  FactCard,
  FactItem,
} from "@/shared/ui/DialogFrame";
import { FormField } from "@/shared/ui/FormField";
import { Button } from "@/shared/ui/primitives/button";
import { Input } from "@/shared/ui/primitives/input";
import type { BlockerCard } from "../../lib/collectedConnection";

/** What stands in the way and what to do first. For the content of a `DialogFrame`. */
export function BlockerCards({
  cards,
  onRefresh,
}: {
  cards: BlockerCard[];
  onRefresh: () => void;
}) {
  return (
    <DialogList>
      {cards.map(({ key, label: name, text, target }) => (
        <li
          key={key}
          className="flex items-start justify-between gap-x-6 gap-y-2 py-3.5! first:pt-0! last:pb-0! max-lg:flex-col"
        >
          <div className="min-w-0 break-keep">
            <h3 className="font-semibold text-foreground">{name}</h3>
            <p className="mt-0.5 text-foreground-subtle">{text}</p>
          </div>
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
    </DialogList>
  );
}

export function ReasonField({
  label: name,
  hint,
  required = true,
  className,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FormField
      className={className}
      label={name}
      hint={hint}
      required={required}
    >
      <Input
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
    <FactItem label={name} wide={text}>
      <del className="mr-2 font-normal text-label">
        <span className="sr-only">변경 전 </span>
        {before}
      </del>
      <ins className="no-underline">
        <span className="sr-only">변경 후 </span>
        {after}
      </ins>
    </FactItem>
  );
}

/** What saving changes, as counted by the server. The children are `Change`s and `FactItem`s. */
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
    <div
      role="region"
      aria-label={title}
      aria-live="polite"
      aria-busy={loading}
    >
      <DialogSection title={title}>
        {children ? (
          <FactCard className={loading ? "opacity-60" : undefined}>
            {children}
          </FactCard>
        ) : (
          <DialogCard className="text-label">
            {loading ? "바뀌는 내용을 계산하고 있습니다." : "–"}
          </DialogCard>
        )}
      </DialogSection>
    </div>
  );
}
