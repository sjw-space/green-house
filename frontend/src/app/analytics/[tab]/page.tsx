import { redirect } from "next/navigation";
import { ANALYTICS_ROUTE } from "@/shared/config/routes";

/** 이전 분석 탭 주소는 판매 실적 한 화면으로 옮긴다. 기간 조건만 이어받는다. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const params = new URLSearchParams();
  for (const name of ["from", "to"]) {
    const value = resolved[name];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(name, first);
  }
  const query = params.toString();
  redirect(query ? `${ANALYTICS_ROUTE.root}?${query}` : ANALYTICS_ROUTE.root);
}
