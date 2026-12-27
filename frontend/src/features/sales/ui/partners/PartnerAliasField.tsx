import { TextField } from "../common/FormFields";

export function PartnerAliasField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <TextField
        label="별칭"
        maxLength={150}
        value={value}
        onChange={onChange}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        전표에 다르게 적는 이름. 여러 개는 쉼표로 구분하며, 사진 전표에서
        거래처를 찾을 때 함께 씁니다.
      </p>
    </div>
  );
}
