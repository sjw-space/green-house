/** 색이 뜻하는 것을 이름 앞에 보여 주는 점. */
export function ColorDot({ color }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 inline-block size-2.5 shrink-0 rounded-full"
      style={{ background: color }}
    />
  );
}
