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
}: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap rounded-md border border-input bg-muted p-0.5"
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
            className={`h-7 rounded px-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50 ${
              pressed
                ? "bg-white text-primary-strong shadow-sm"
                : "text-muted-foreground hover:text-foreground"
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
