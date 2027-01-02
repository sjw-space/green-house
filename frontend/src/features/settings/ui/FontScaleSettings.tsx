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
          <div role="group" aria-label="글자 크기" className="lg:flex lg:pl-px">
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
                    "flex items-center max-lg:min-h-15 max-lg:w-full max-lg:gap-2.5 max-lg:border-b max-lg:border-border-subtle max-lg:px-3 max-lg:text-left",
                    "lg:-ml-px lg:h-9 lg:justify-center lg:border lg:border-input lg:px-3 lg:whitespace-nowrap lg:first:rounded-l-sm lg:last:rounded-r-sm lg:focus-visible:z-1",
                    selected
                      ? "bg-accent font-semibold"
                      : "bg-white active:bg-panel lg:text-foreground-subtle lg:hover:bg-panel",
                  )}
                  type="button"
                  onClick={() => updateFontScale(option.value)}
                >
                  <span className="min-w-0 flex-1 lg:hidden" style={size(16)}>
                    <span aria-hidden="true">가나다 </span>
                    {option.label}
                  </span>
                  <span className="text-sm font-normal text-muted-foreground tabular-nums lg:hidden">
                    {formatFontScale(option.value)}
                  </span>
                  <span className="w-12 text-right text-sm text-primary-strong lg:hidden">
                    {selected ? "사용 중" : null}
                  </span>
                  <span className="max-lg:hidden" style={size(14)}>
                    {option.label} {formatFontScale(option.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            className="max-lg:m-3 max-lg:h-11 max-lg:text-[0.9375rem]"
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
