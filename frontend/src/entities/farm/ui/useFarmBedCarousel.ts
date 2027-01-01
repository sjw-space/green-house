"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState } from "react";
import type { OrchidManagementBedOrderItem } from "@/entities/farm/types";

export type FarmBedOrder = Pick<
  OrchidManagementBedOrderItem,
  "id" | "houseId" | "houseNumber" | "number"
>[];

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
  const [visibleCount, setVisibleCount] = useState(1);

  useEffect(() => {
    if (!api) return;
    const handleSelect = () => {
      const index = api.selectedScrollSnap();
      const bedWidth = api.slideNodes()[0]?.offsetWidth;
      setActiveIndex(index);
      if (bedWidth)
        setVisibleCount(
          Math.max(1, Math.round(api.rootNode().clientWidth / bedWidth)),
        );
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
