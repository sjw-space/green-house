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
          <p className="border-t border-border px-3 py-2.5 text-meta break-keep text-muted-foreground">
            이름 없는 꽃을 새로 기르면 품종 관리에서 먼저 등록하세요.
          </p>
        ) : null}
      </>
    </components.Menu>
  );
}

export default function VarietySearchSelect({
  disabled = false,
  labelHidden = false,
  selectedVariety,
  onSelect,
}: {
  disabled?: boolean;
  labelHidden?: boolean;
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
      <span
        className={labelHidden ? "sr-only" : "mb-1 block text-meta text-label"}
      >
        품종
      </span>
      <AsyncSelect<VarietySelectOption, false>
        cacheOptions
        components={{ Menu: VarietyMenu }}
        defaultOptions={selectedOption ? [selectedOption] : true}
        formatOptionLabel={(option) => (
          <div className="flex items-baseline gap-1.5 text-sm">
            <span className="font-semibold text-foreground">
              {option.variety.name}{" "}
              {option.variety.unnamed ? (
                <span className="ml-1.5 text-meta font-normal text-muted-foreground">
                  이름 미정
                </span>
              ) : null}
            </span>
            <span className="text-meta text-muted-foreground">
              {option.variety.genus}
              {option.variety.defaultPotSize
                ? ` · 기본 ${option.variety.defaultPotSize}`
                : ""}
            </span>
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
    minHeight: "2rem",
    borderRadius: "var(--radius-sm)",
    borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    boxShadow: state.isFocused ? "0 0 0 1px var(--primary)" : "none",
    "&:hover": {
      borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    },
  }),
  valueContainer: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "0 8px",
  }),
  dropdownIndicator: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "0 6px",
  }),
  placeholder: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "var(--muted-foreground)",
    fontSize: "0.875rem",
    ...phoneFontSize,
  }),
  input: (base: CSSObjectWithLabel) => ({
    ...base,
    margin: 0,
    padding: 0,
    fontSize: "0.875rem",
    ...phoneFontSize,
  }),
  menu: (base: CSSObjectWithLabel) => ({
    ...base,
    borderRadius: "var(--radius-sm)",
    overflow: "hidden",
    zIndex: 20,
  }),
  option: (
    base: CSSObjectWithLabel,
    state: { isSelected: boolean; isFocused: boolean },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "var(--accent)"
      : state.isFocused
        ? "var(--panel)"
        : "#ffffff",
    color: "var(--foreground)",
    padding: "6px 8px",
  }),
} satisfies Record<string, unknown>;
