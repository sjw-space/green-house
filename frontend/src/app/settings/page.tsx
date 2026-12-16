import { redirect } from "next/navigation";
import { DEFAULT_SETTINGS_TAB, SETTINGS_ROUTE } from "@/shared/config/routes";

export default function Page() {
  redirect(SETTINGS_ROUTE.tab(DEFAULT_SETTINGS_TAB));
}
