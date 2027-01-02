import type { BusinessPartnerForm } from "../../model/types";
import { TextField } from "../common/FormFields";
import { PartnerAliasField } from "./PartnerAliasField";
import {
  CardCell,
  CardFields,
  CardHint,
  CardRow,
  SegmentedRadio,
} from "@/shared/ui/CardFields";

/** What one fills in about a partner, in the window that registers it and the one that edits it. */
export function BusinessPartnerFields({
  form,
  onChange,
}: {
  form: BusinessPartnerForm;
  onChange: <K extends keyof BusinessPartnerForm>(
    field: K,
    value: BusinessPartnerForm[K],
  ) => void;
}) {
  return (
    <div>
      <CardFields>
        <CardRow columns={2}>
          <TextField
            label="거래처명"
            required
            value={form.name}
            onChange={(value) => onChange("name", value)}
          />
          <CardCell label="유형">
            <SegmentedRadio
              label="거래처 유형"
              value={form.partnerType}
              options={[
                { value: "WHOLESALE", label: "도매" },
                { value: "RETAIL", label: "소매" },
                { value: "AUCTION_HOUSE", label: "경매장" },
              ]}
              onChange={(value) => onChange("partnerType", value)}
            />
          </CardCell>
        </CardRow>
        <CardRow>
          <PartnerAliasField
            brief
            value={form.alias}
            onChange={(value) => onChange("alias", value)}
          />
        </CardRow>
        <CardRow columns={2}>
          <TextField
            label="대표자"
            value={form.ownerName}
            onChange={(value) => onChange("ownerName", value)}
          />
          <TextField
            label="전화번호"
            value={form.phone}
            onChange={(value) => onChange("phone", value)}
          />
        </CardRow>
        <CardRow>
          <TextField
            label="주소"
            value={form.address}
            onChange={(value) => onChange("address", value)}
          />
        </CardRow>
        <CardRow>
          <TextField
            label="메모"
            value={form.memo}
            onChange={(value) => onChange("memo", value)}
          />
        </CardRow>
      </CardFields>
      <CardHint>
        별칭은 쉼표로 여러 개 적을 수 있고, 사진 전표에서 거래처를 찾을 때 함께
        씁니다.
      </CardHint>
    </div>
  );
}
