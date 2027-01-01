import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { Suspense } from "react";
import { Geist, Noto_Sans_KR } from "next/font/google";
import { canManageOperations, getRequestUser } from "@/features/auth";
import { DEFAULT_FONT_SCALE, FontScaleInitializer } from "@/features/settings";
import { QueryProvider } from "@/shared/api/QueryProvider";
import { ConfirmProvider } from "@/shared/ui/ConfirmDialog";
import { getRuntimeContext } from "@/shared/api/runtimeContext";
import { resolveImagePreparationConcurrency } from "@/shared/config/imagePreparation";
import { resolveAppEnvironment } from "@/shared/config/appEnvironment";
import { guessMobileLayout } from "@/shared/config/mobileLayout";
import { PwaRuntime } from "@/shared/pwa";
import { RuntimeContextProvider } from "@/shared/runtime/RuntimeContext";
import { AppShell } from "@/widgets/app-shell/AppShell";
import { DemoEnvironmentBanner } from "@/widgets/demo-environment-banner/DemoEnvironmentBanner";
import "./globals.css";
import "@/shared/pwa/pwa.css";
import "leaflet/dist/leaflet.css";
import "@xyflow/react/dist/style.css";

// Its Korean letters come in many small files that the browser loads as the text needs them.
const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
});

/** The printed slips keep the font they were laid out with (`.a5-sheet`). */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "농장 관리",
  description: "농장 운영 관리 시스템",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const demoMode = process.env.DEMO_MODE === "true";
  const appEnvironment = resolveAppEnvironment(
    process.env.APP_ENV,
    process.env.NODE_ENV,
  );
  const imagePreparationConcurrency = resolveImagePreparationConcurrency(
    process.env.SALES_DOCUMENT_IMAGE_WORKERS,
  );
  const mobileLayoutGuess = guessMobileLayout(
    (await headers()).get("user-agent"),
  );
  const [runtimeContext, user] = await Promise.all([
    getRuntimeContext().catch(() => null),
    getRequestUser().catch(() => null),
  ]);

  return (
    // FontScaleInitializer sets the saved --font-scale before hydration on purpose.
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${notoSansKr.variable} ${geistSans.variable} h-full antialiased`}
      style={
        {
          "--font-scale": String(DEFAULT_FONT_SCALE),
        } as React.CSSProperties
      }
    >
      <head>
        {process.env.NODE_ENV === "development" && (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="beforeInteractive"
          />
        )}
      </head>
      <body className="min-h-full bg-background text-foreground">
        <FontScaleInitializer />
        <PwaRuntime />
        <RuntimeContextProvider
          appEnvironment={appEnvironment}
          imagePreparationConcurrency={imagePreparationConcurrency}
          mobileLayoutGuess={mobileLayoutGuess}
          value={runtimeContext}
        >
          <QueryProvider>
            <div
              className={
                demoMode
                  ? "flex h-[var(--app-viewport-height)] flex-col"
                  : undefined
              }
            >
              {demoMode ? <DemoEnvironmentBanner /> : null}
              <div className={demoMode ? "min-h-0 flex-1" : undefined}>
                <Suspense fallback={null}>
                  <ConfirmProvider>
                    <AppShell
                      demoMode={demoMode}
                      canManageOperations={canManageOperations(user)}
                      hasProfile={user?.displayName != null}
                      username={user?.username ?? null}
                      profileRequired={user?.profileRequired ?? false}
                    >
                      {children}
                    </AppShell>
                  </ConfirmProvider>
                </Suspense>
              </div>
            </div>
          </QueryProvider>
        </RuntimeContextProvider>
      </body>
    </html>
  );
}
