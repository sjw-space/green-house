"use client";

import useEmblaCarousel, {
  type UseEmblaCarouselType,
} from "embla-carousel-react";
import { useEffect, useState } from "react";
import type { OrchidManagementBedOrderItem } from "@/entities/farm/types";

export type FarmBedOrder = Pick<
  OrchidManagementBedOrderItem,
  "id" | "houseId" | "houseNumber" | "number"
>[];

/** How many beds fit side by side. */
export function visibleBedCount(api: NonNullable<UseEmblaCarouselType[1]>) {
  const bedWidth = api.slideNodes()[0]?.offsetWidth;
  return bedWidth
    ? Math.max(1, Math.round(api.rootNode().clientWidth / bedWidth))
    : 1;
}

export type FarmBedCarousel = ReturnType<typeof useFarmBedCarousel>;

/** Beds side by side. Its buttons sit in the toolbar of the window, away from the beds. */
export function useFarmBedCarousel(
  bedOrder: FarmBedOrder,
  onViewportIndexChange: (index: number) => void,
) {
  const [viewportRef, api] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    dragFree: false,
    loop: false,
    slidesToScroll: 1,
  });
  const [activeIndex, setActiveIndex] = useState(0);
  // Not measured yet: 0.
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!api) return;
    const handleSelect = () => {
      const index = api.selectedScrollSnap();
      setActiveIndex(index);
      setVisibleCount(visibleBedCount(api));
      onViewportIndexChange(index);
    };
    api.on("reInit", handleSelect);
    api.on("select", handleSelect);
    api.reInit();
    return () => {
      api.off("reInit", handleSelect);
      api.off("select", handleSelect);
    };
  }, [api, bedOrder, onViewportIndexChange]);

  return { viewportRef, api, activeIndex, visibleCount };
}
