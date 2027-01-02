import { TextField } from "../common/FormFields";

export function PartnerAliasField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      label="별칭"
      maxLength={150}
      placeholder="전표에 다르게 적는 이름"
      value={value}
      onChange={onChange}
    />
  );
}
