import { TextField } from "../common/FormFields";

export function PartnerAliasField({
  brief = false,
  value,
  onChange,
}: {
  /** What to write is in the empty field; the window says what it is for. */
  brief?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      hint={
        brief
          ? undefined
          : "전표에 다르게 적는 이름. 여러 개는 쉼표로 구분하며, 사진 전표에서 거래처를 찾을 때 함께 씁니다."
      }
      label="별칭"
      maxLength={150}
      placeholder={brief ? "전표에 다르게 적는 이름" : undefined}
      value={value}
      onChange={onChange}
    />
  );
}
