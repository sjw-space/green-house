"use client";

import Image from "next/image";
import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import { ChevronDown, ChevronLeft, Menu, X } from "lucide-react";
import { SessionUserPanel } from "@/features/auth";
import type { NavigationItem } from "@/shared/config/navigation";
import { cn } from "@/shared/lib/cn";
import { PhoneTopBarSlot, usePhoneBack } from "@/shared/ui/PhoneTopBar";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/primitives/dialog";

/**
 * Below 1024px: one header row (menu, current screen, notifications) and the whole menu, with
 * the profile and logout, in a drawer. Replaces the scrolling menu rows that took a third of a
 * phone screen.
 */
export function MobileNavigation({
  title,
  items,
  activeItemHref,
  activeTabPath,
  demoMode,
  notificationLink,
  onBeforeLogout,
  onBack,
}: {
  title: string;
  items: NavigationItem[];
  activeItemHref: string | undefined;
  activeTabPath: string;
  demoMode: boolean;
  notificationLink: React.ReactNode;
  onBeforeLogout?: () => Promise<void>;
  /** A detail opened from its list: the menu button becomes a way back to the list. */
  onBack?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const page = usePhoneBack();
  const backClass =
    "flex h-11 shrink-0 items-center gap-0.5 rounded-sm pr-2 pl-1 text-[0.9375rem] text-foreground-subtle hover:bg-panel";
  const backIcon = (
    <ChevronLeft
      className="h-[22px] w-[22px]"
      strokeWidth={2}
      aria-hidden="true"
    />
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border bg-white px-1 lg:hidden">
        {onBack ? (
          <button type="button" className={backClass} onClick={onBack}>
            {backIcon}
            목록
          </button>
        ) : page && "href" in page.go ? (
          <Link className={backClass} href={page.go.href as Route}>
            {backIcon}
            {page.label}
          </Link>
        ) : page && "onBack" in page.go ? (
          <button type="button" className={backClass} onClick={page.go.onBack}>
            {backIcon}
            {page.label}
          </button>
        ) : (
          <DialogTrigger
            className="flex size-11 shrink-0 items-center justify-center rounded-sm text-foreground-subtle hover:bg-panel"
            aria-label="메뉴 열기"
          >
            <Menu
              className="h-[22px] w-[22px]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </DialogTrigger>
        )}
        <h1
          className={cn(
            "truncate text-[1.0625rem] font-semibold",
            onBack
              ? "min-w-0 flex-1"
              : page
                ? "min-w-0"
                : "max-w-[60%] shrink-0",
          )}
        >
          {(!onBack && page?.title) || title}
        </h1>
        {!onBack && page?.note ? (
          <span className="shrink-0 pl-1 text-sm text-muted-foreground">
            {page.note}
          </span>
        ) : null}
        {onBack ? null : <PhoneTopBarSlot />}
        {notificationLink}
      </header>

      <DialogContent
        overlayClassName="bg-overlay/50 lg:hidden"
        className="right-auto m-0 flex h-auto w-[min(18.5rem,85vw)] flex-col bg-sidebar px-2.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[4px_0_24px_rgba(0,0,0,0.25)] lg:hidden"
        aria-describedby={undefined}
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 pr-1 pl-1.5">
          <Image src="/flower.png" alt="" width={32} height={32} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base leading-tight font-bold text-white">
              농장
            </DialogTitle>
            <p className="text-xs text-sidebar-foreground">관리 시스템</p>
          </div>
          <DialogClose
            className="flex h-11 w-11 items-center justify-center rounded-md text-sidebar-foreground hover:bg-white/10 hover:text-white"
            aria-label="메뉴 닫기"
          >
            <X
              className="h-[22px] w-[22px]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </DialogClose>
        </div>

        <nav
          aria-label="전체 메뉴"
          className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          <ul className="flex flex-col gap-0.5">
            {items.map((item) => (
              <DrawerItem
                key={item.href}
                item={item}
                active={item.href === activeItemHref}
                activeTabPath={activeTabPath}
                onNavigate={() => setOpen(false)}
              />
            ))}
          </ul>
        </nav>

        <SessionUserPanel
          variant="drawer"
          demoMode={demoMode}
          onBeforeLogout={onBeforeLogout}
        />
      </DialogContent>
    </Dialog>
  );
}

function DrawerItem({
  item,
  active,
  activeTabPath,
  onNavigate,
}: {
  item: NavigationItem;
  active: boolean;
  activeTabPath: string;
  onNavigate: () => void;
}) {
  // The current section starts open; the others open with the arrow so one tap on the label
  // still goes straight to the section's first tab.
  const [expanded, setExpanded] = useState(active);
  const Icon = item.icon;
  const children = item.children;
  const subNavId = `drawer-sub-${item.href}`;

  return (
    <li>
      <div className="flex items-center gap-0.5">
        <Link
          href={(item.phoneHref ?? item.href) as Route}
          onClick={onNavigate}
          aria-current={active && !children ? "page" : undefined}
          className={cn(
            "flex h-[46px] min-w-0 flex-1 items-center gap-3 rounded-md px-3 text-sm",
            active
              ? "bg-primary font-semibold text-white"
              : "font-medium text-sidebar-foreground hover:bg-white/10 hover:text-white",
          )}
        >
          <Icon
            className="h-4 w-4 shrink-0"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </Link>
        {children ? (
          <button
            type="button"
            className="flex h-[46px] w-11 shrink-0 items-center justify-center rounded-md text-sidebar-foreground hover:bg-white/10 hover:text-white"
            aria-expanded={expanded}
            aria-controls={subNavId}
            aria-label={`${item.label} 하위 메뉴 ${expanded ? "접기" : "펼치기"}`}
            onClick={() => setExpanded((value) => !value)}
          >
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform",
                expanded && "rotate-180",
              )}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>
        ) : null}
      </div>
      {children && expanded ? (
        <ul id={subNavId} className="flex flex-col gap-0.5 pt-1 pb-1.5 pl-4">
          {children.map((child) => {
            const childActive = active && activeTabPath === child.tab;
            return (
              <li key={child.href}>
                <Link
                  href={child.href as Route}
                  onClick={onNavigate}
                  aria-current={childActive ? "page" : undefined}
                  className={cn(
                    "flex h-[42px] items-center rounded-md px-3 text-sm",
                    childActive
                      ? "bg-white/14 font-semibold text-white"
                      : "text-sidebar-foreground hover:bg-white/10 hover:text-white",
                  )}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}
