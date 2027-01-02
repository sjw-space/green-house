"use client";

import { CardCell, CardFields, CardRow } from "@/shared/ui/CardFields";
import { useId, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Select from "react-select";
import {
  menuAboveBars,
  revealSelectOnPhone,
} from "@/shared/ui/reactSelectPhoneMenu";
import { phoneFontSize } from "@/shared/ui/reactSelectPhoneFont";
import { getVarieties } from "../../api/inventoryApi";
import { inventoryQueryKeys } from "../../model/inventoryQueryKeys";

type Option = { value: number; label: string };

/** Searches every registered variety, inactive ones too, by name, alias or code. */
export function VarietySearchField({
  excludedId,
  label,
  onSelect,
}: {
  excludedId: number;
  label: string;
  onSelect: (varietyId: number) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const keyword = text.trim();
  const query = useQuery({
    queryKey: inventoryQueryKeys.varieties.search(keyword),
    queryFn: () => getVarieties({ keyword: keyword || undefined, size: 50 }),
    placeholderData: keepPreviousData,
  });
  const options: Option[] = (query.data?.content ?? [])
    .filter((variety) => variety.id !== excludedId)
    .map((variety) => ({
      value: variety.id,
      label: [
        variety.name,
        variety.genus,
        variety.code,
        variety.status === "ACTIVE" ? "" : "비활성",
      ]
        .filter(Boolean)
        .join(" · "),
    }));

  return (
    <div data-select-field="">
      <CardFields>
        <CardRow>
          <CardCell label={<label htmlFor={id}>{label}</label>}>
            <Select<Option, false>
              autoFocus
              inputId={id}
              instanceId={id}
              inputValue={text}
              value={null}
              options={options}
              filterOption={null}
              isLoading={query.isFetching}
              menuPosition="fixed"
              placeholder="품종명, 별칭, 코드로 검색"
              loadingMessage={() => "품종 검색 중"}
              noOptionsMessage={() =>
                query.isError
                  ? "품종을 불러오지 못했습니다."
                  : "검색 결과가 없습니다."
              }
              styles={{
                ...menuAboveBars,
                control: (base) => ({
                  ...base,
                  minHeight: 40,
                  borderColor: "var(--input)",
                  borderRadius: 6,
                }),
                input: (base) => ({ ...base, fontSize: 14, ...phoneFontSize }),
                placeholder: (base) => ({
                  ...base,
                  fontSize: 14,
                  ...phoneFontSize,
                }),
                option: (base, state) => ({
                  ...base,
                  fontSize: 14,
                  color: "var(--foreground)",
                  backgroundColor: state.isFocused ? "var(--panel)" : "white",
                }),
              }}
              onInputChange={(value, action) => {
                if (action.action === "input-change") setText(value);
                if (action.action === "input-blur") setText("");
              }}
              onChange={(option) => {
                if (option) onSelect(option.value);
              }}
              onMenuOpen={() => revealSelectOnPhone(id)}
            />
          </CardCell>
        </CardRow>
      </CardFields>{" "}
    </div>
  );
}
