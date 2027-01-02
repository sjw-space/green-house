import type { MetadataRoute } from "next";
import { THEME_COLORS, WHITE } from "@/shared/config/colors";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Green House",
    short_name: "Green House",
    description: "농장 관리 시스템",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: WHITE,
    theme_color: THEME_COLORS.primary,
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
