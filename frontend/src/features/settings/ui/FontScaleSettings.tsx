"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import { SettingRow, SettingSection } from "@/shared/ui/SettingRows";
import { FONT_SCALE_OPTIONS, formatFontScale } from "../lib/fontScale";
import { useFontScaleSetting } from "../model/useFontScaleSetting";

export function FontScaleSettings() {
  const { fontScale, resetFontScale, updateFontScale } = useFontScaleSetting();

  return (
    <SettingSection
      title="글자 크기"
      description="누르면 바로 전체 화면에 적용됩니다. 이 기기에만 저장됩니다."
    >
      <SettingRow label="크기">
        <div className="lg:flex lg:flex-wrap lg:items-center lg:gap-3">
          <div
            role="group"
            aria-label="글자 크기"
            className="grid gap-3 sm:grid-cols-4 lg:flex lg:gap-0 lg:pl-px"
          >
            {FONT_SCALE_OPTIONS.map((option) => {
              const selected = Math.abs(fontScale - option.value) < 0.01;
              // Fixed px so each sample shows its own size, not the current scale.
              const size = (base: number) => ({
                fontSize: `${Math.round(base * option.value)}px`,
              });
              return (
                <button
                  key={option.value}
                  aria-pressed={selected}
                  className={cn(
                    "flex items-center justify-center max-lg:h-22 max-lg:flex-col max-lg:gap-1 max-lg:rounded-md max-lg:border max-lg:px-4",
                    "lg:-ml-px lg:h-9 lg:border lg:border-input lg:px-3 lg:whitespace-nowrap lg:first:rounded-l-sm lg:last:rounded-r-sm lg:focus-visible:z-1",
                    selected
                      ? "max-lg:border-2 max-lg:border-primary max-lg:bg-secondary max-lg:text-[#246b38] lg:bg-accent lg:font-semibold"
                      : "max-lg:border-[#d7ddd4] max-lg:bg-white max-lg:text-[#435047] lg:bg-white lg:text-foreground-subtle lg:hover:bg-panel",
                  )}
                  type="button"
                  onClick={() => updateFontScale(option.value)}
                >
                  <span
                    aria-hidden="true"
                    className="leading-none font-bold lg:hidden"
                    style={size(20)}
                  >
                    가나다
                  </span>
                  <span className="text-sm font-semibold lg:hidden">
                    {option.label} {formatFontScale(option.value)}
                  </span>
                  <span className="max-lg:hidden" style={size(14)}>
                    {option.label} {formatFontScale(option.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            className="max-lg:mt-5 max-lg:h-11"
            variant="outline"
            type="button"
            onClick={resetFontScale}
          >
            기본값으로
          </Button>
        </div>
      </SettingRow>
    </SettingSection>
  );
}
