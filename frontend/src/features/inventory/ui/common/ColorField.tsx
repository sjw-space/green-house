import { NEW_VARIETY_COLOR } from "@/shared/config/colors";
export function ColorField({
  color,
  onChange,
}: {
  color: string | null;
  onChange: (color: string | null) => void;
}) {
  return (
    <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2">
      <input
        className="size-5 shrink-0 accent-primary"
        checked={color !== null}
        type="checkbox"
        onChange={(event) =>
          onChange(event.target.checked ? NEW_VARIETY_COLOR : null)
        }
      />
      품종 색상 지정
      {color ? (
        <input
          aria-label="품종 색상"
          className="h-8 w-10 cursor-pointer rounded-[3px] border border-input bg-white p-0.5"
          type="color"
          value={color}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
        />
      ) : null}
    </label>
  );
}
