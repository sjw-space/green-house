"use client";

import { FONT_SCALE_OPTIONS, formatFontScale } from "../lib/fontScale";
import { useFontScaleSetting } from "../model/useFontScaleSetting";
import { Button } from "@/shared/ui/primitives/button";

export function FontScaleSettings() {
  const { fontScale, resetFontScale, updateFontScale } = useFontScaleSetting();

  return (
    <section className="shrink-0 rounded-md border border-[#d7ddd4] bg-white p-5 shadow-sm">
      <h2 className="text-xl font-semibold">글자 크기</h2>
      <p className="mt-1 text-sm text-[#5c6a60]">
        누르면 바로 전체 화면에 적용됩니다. 이 기기에만 저장됩니다.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-4">
        {FONT_SCALE_OPTIONS.map((option) => {
          const selected = Math.abs(fontScale - option.value) < 0.01;
          return (
            <button
              key={option.value}
              aria-pressed={selected}
              className={`flex h-22 flex-col items-center justify-center gap-1 rounded-md border px-4 ${
                selected
                  ? "border-2 border-primary bg-secondary text-[#246b38]"
                  : "border-[#d7ddd4] bg-white text-[#435047]"
              }`}
              type="button"
              onClick={() => updateFontScale(option.value)}
            >
              {/* Fixed px so each sample shows its own size, not the current scale. */}
              <span
                aria-hidden="true"
                className="leading-none font-bold"
                style={{ fontSize: `${Math.round(20 * option.value)}px` }}
              >
                가나다
              </span>
              <span className="text-sm font-semibold">
                {option.label} {formatFontScale(option.value)}
              </span>
            </button>
          );
        })}
      </div>

      <Button
        className="mt-5 h-11"
        variant="outline"
        type="button"
        onClick={resetFontScale}
      >
        기본값으로
      </Button>
    </section>
  );
}
