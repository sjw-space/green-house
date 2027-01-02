import type { ReactNode } from "react";

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** 선택지 옆에 붙는 건수. 없으면 표시하지 않는다. */
  count?: number;
  disabled?: boolean;
};

/**
 * 몇 개 안 되는 선택지를 한 줄로 바로 전환하는 버튼 묶음.
 * 보기 전환([품목 | 사진])과 건수가 붙는 상태 필터에 함께 쓴다.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  fill = false,
}: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** As wide as what holds it, in equal parts. */
  fill?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`max-w-full pl-px ${fill ? "flex w-full" : "inline-flex flex-wrap"}`}
    >
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            disabled={disabled || option.disabled}
            onClick={() => {
              if (!pressed) onChange(option.value);
            }}
            className={`-ml-px h-8 border border-input px-3 text-sm whitespace-nowrap text-foreground-subtle first:rounded-l-sm last:rounded-r-sm focus-visible:z-1 disabled:text-muted-foreground disabled:opacity-60 max-lg:h-10 max-lg:px-3.5 max-lg:text-[0.9375rem] ${
              fill ? "min-w-0 flex-1 max-lg:px-1!" : ""
            } ${
              pressed ? "bg-accent font-semibold" : "bg-white hover:bg-panel"
            }`}
          >
            {option.label}
            {option.count != null && (
              <span className="ml-1 tabular-nums">
                {option.count.toLocaleString("ko-KR")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
