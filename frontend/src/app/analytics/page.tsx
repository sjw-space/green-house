import { SalesPerformanceRoutePage } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <SalesPerformanceRoutePage resolvedSearchParams={await searchParams} />
  );
}
