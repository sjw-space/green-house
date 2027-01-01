"use client";

import {
  components,
  type CSSObjectWithLabel,
  type MenuProps,
  type SingleValue,
} from "react-select";
import AsyncSelect from "react-select/async";
import type { VarietyOption } from "@/entities/farm/types";
import { searchOrchidVarieties } from "../../api/orchidManagementApi";
import { phoneFontSize } from "@/shared/ui/reactSelectPhoneFont";

type VarietySelectOption = {
  value: number;
  label: string;
  variety: VarietyOption;
};

/** Someone looking for a flower without a name learns where to register one. */
function VarietyMenu({
  children,
  ...props
}: MenuProps<VarietySelectOption, false>) {
  return (
    <components.Menu {...props}>
      <>
        {children}
        {props.selectProps.inputValue.replace(/\s/g, "").includes("무명") ? (
          <p className="border-t border-border px-3 py-2.5 text-[13px] break-keep text-muted-foreground">
            이름 없는 꽃을 새로 기르면 품종 관리에서 먼저 등록하세요.
          </p>
        ) : null}
      </>
    </components.Menu>
  );
}

export default function VarietySearchSelect({
  disabled = false,
  selectedVariety,
  onSelect,
}: {
  disabled?: boolean;
  selectedVariety: VarietyOption | null;
  onSelect: (value: VarietyOption) => void;
}) {
  const selectedOption = selectedVariety ? toOption(selectedVariety) : null;

  async function loadOptions(inputValue: string) {
    const varieties = await searchOrchidVarieties(inputValue);
    const options = varieties.map(toOption);

    if (
      selectedOption &&
      !options.some((option) => option.value === selectedOption.value)
    ) {
      return [selectedOption, ...options];
    }

    return options;
  }

  function handleChange(option: SingleValue<VarietySelectOption>) {
    if (!option) {
      return;
    }
    onSelect(option.variety);
  }

  return (
    <label className="block">
      <span className="text-sm font-semibold text-[#435047]">품종</span>
      <AsyncSelect<VarietySelectOption, false>
        cacheOptions
        components={{ Menu: VarietyMenu }}
        defaultOptions={selectedOption ? [selectedOption] : true}
        formatOptionLabel={(option) => (
          <div className="py-0.5">
            <div className="text-sm font-semibold text-foreground">
              {option.variety.name}{" "}
              {option.variety.unnamed ? (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  이름 미정
                </span>
              ) : null}
            </div>
            <div className="text-xs text-muted-foreground">
              {option.variety.genus}
              {option.variety.defaultPotSize
                ? ` · 기본 ${option.variety.defaultPotSize}`
                : ""}
            </div>
          </div>
        )}
        isClearable={false}
        isDisabled={disabled}
        loadOptions={loadOptions}
        loadingMessage={() => "품종 검색 중"}
        noOptionsMessage={() => "검색 결과가 없습니다."}
        placeholder="품종명 또는 속명 검색"
        styles={selectStyles}
        value={selectedOption}
        onChange={handleChange}
      />
    </label>
  );
}

function toOption(variety: VarietyOption): VarietySelectOption {
  return {
    value: variety.id,
    label: `${variety.name} ${variety.genus}`,
    variety,
  };
}

const selectStyles = {
  control: (base: CSSObjectWithLabel, state: { isFocused: boolean }) => ({
    ...base,
    minHeight: 42,
    borderRadius: 8,
    borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    boxShadow: state.isFocused ? "0 0 0 1px var(--primary)" : "none",
    "&:hover": {
      borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    },
  }),
  valueContainer: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "2px 10px",
  }),
  placeholder: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "#7d887f",
    fontSize: 14,
    ...phoneFontSize,
  }),
  input: (base: CSSObjectWithLabel) => ({
    ...base,
    fontSize: 14,
    ...phoneFontSize,
  }),
  menu: (base: CSSObjectWithLabel) => ({
    ...base,
    borderRadius: 8,
    overflow: "hidden",
    zIndex: 20,
  }),
  option: (
    base: CSSObjectWithLabel,
    state: { isSelected: boolean; isFocused: boolean },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "#eaf7eb"
      : state.isFocused
        ? "#f3f9f3"
        : "#ffffff",
    color: "#17251b",
    padding: "8px 12px",
  }),
} satisfies Record<string, unknown>;
