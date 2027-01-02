"use client";

import { useId, useState } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { BusinessPartnerOption } from "@/entities/farm/types";
import {
  filterRowClassName,
  filterRowLabelClassName,
} from "@/shared/ui/FilterControls";
import { phoneFontSize } from "@/shared/ui/reactSelectPhoneFont";
import {
  menuAboveBars,
  revealSelectOnPhone,
} from "@/shared/ui/reactSelectPhoneMenu";
import type { CSSObjectWithLabel, SingleValue } from "react-select";
import CreatableSelect from "react-select/creatable";
import {
  ReviewField,
  ReviewReason,
  ReviewSelectInput,
  useReviewCell,
  type InputReview,
} from "./InputReview";
import {
  businessPartnerOptionQueryOptions,
  businessPartnerSearchQueryOptions,
} from "../../model/salesQueryOptions";
import { CardCell } from "@/shared/ui/CardFields";
import type { SalesNameCandidate } from "../../model/types";
import {
  isSameName,
  nameToRegister,
  withSuggestedGroup,
} from "../../lib/salesNameSuggestions";
import { BusinessPartnerQuickCreateDialog } from "../partners/BusinessPartnerQuickCreateDialog";
import {
  CreatableMenuList,
  SuggestedGroup,
  suggestedGroupStyles,
} from "./suggestedSelect";

type PartnerSelectOption = {
  value: string;
  label: string;
  /** Null on the option that registers a new partner. */
  partner: BusinessPartnerOption | null;
  __isNew__?: boolean;
};

export function BusinessPartnerSelect({
  label,
  layout = "stacked",
  value,
  onChange,
  auctionHouse,
  activeOnly = false,
  required = false,
  disabled = false,
  review,
  creatable = false,
  writtenName = "",
  suggestions = [],
}: {
  label: string;
  /** `cell`: one field of a `CardFields`. */
  layout?: "stacked" | "row" | "cell";
  value: string;
  onChange: (value: string) => void;
  auctionHouse?: boolean;
  activeOnly?: boolean;
  required?: boolean;
  disabled?: boolean;
  review?: InputReview;
  /** Offers to register a name that is not in the list. */
  creatable?: boolean;
  /** The name read from the photo of the slip. */
  writtenName?: string;
  /** Registered names close to `writtenName`. */
  suggestions?: SalesNameCandidate[];
}) {
  const id = useId();
  const reviewCell = useReviewCell(review);
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [newName, setNewName] = useState<string | null>(null);
  const optionsQuery = useInfiniteQuery(
    businessPartnerSearchQueryOptions(
      keyword,
      auctionHouse,
      activeOnly ? true : undefined,
    ),
  );
  const selectedQuery = useQuery({
    ...businessPartnerOptionQueryOptions(Number(value)),
    enabled: value !== "",
  });
  const written = value ? "" : writtenName.trim();
  // The name may have been registered since the photo was read, from another slip for one.
  const writtenQuery = useInfiniteQuery({
    ...businessPartnerSearchQueryOptions(
      written,
      auctionHouse,
      activeOnly ? true : undefined,
    ),
    enabled: creatable && written !== "",
  });
  const options = uniqueOptions(
    optionsQuery.data?.pages.flatMap((page) => page.content) ?? [],
  );
  const selected =
    selectedQuery.data ?? options.find((option) => String(option.id) === value);
  const selectedOption = selected
    ? toOption(selected)
    : value
      ? fallbackOption(value)
      : null;
  const suggested = uniqueOptions([
    ...(writtenQuery.data?.pages.flatMap((page) => page.content) ?? []).filter(
      (partner) => isSameName(partner.name, written),
    ),
    ...suggestions.map((candidate) => ({
      id: Number(candidate.id),
      name: candidate.name,
      active: true,
    })),
  ]);
  const selectOptions = keyword.trim()
    ? options.map(toOption)
    : withSuggestedGroup(
        suggested.map(toOption),
        options.map(toOption),
        `다른 ${label}`,
      );
  const nameToCreate =
    creatable && !optionsQuery.isError && !writtenQuery.isError
      ? nameToRegister(
          keyword,
          written,
          [...suggested, ...options].map((partner) => partner.name),
        )
      : null;
  const hasError =
    optionsQuery.isError || (value !== "" && selectedQuery.isError);

  function handleChange(option: SingleValue<PartnerSelectOption>) {
    if (option?.partner) {
      queryClient.setQueryData(
        businessPartnerOptionQueryOptions(option.partner.id).queryKey,
        option.partner,
      );
    }
    onChange(option?.value ?? "");
    if (option) review?.onConfirm();
    setKeyword("");
  }

  const labelElement = (
    <label
      className={
        layout === "row"
          ? filterRowLabelClassName
          : layout === "stacked"
            ? "block text-sm font-semibold text-foreground-subtle"
            : undefined
      }
      htmlFor={id}
    >
      {label}
      {required ? (
        <span
          aria-hidden="true"
          className={layout === "cell" ? "text-destructive" : undefined}
        >
          {" "}
          *
        </span>
      ) : null}
    </label>
  );
  const control = (
    <>
      <CreatableSelect<PartnerSelectOption, false>
        components={{
          Input: ReviewSelectInput,
          Group: SuggestedGroup,
          MenuList: CreatableMenuList,
        }}
        // The server searches, by the other names of a partner too.
        filterOption={null}
        isValidNewOption={() => nameToCreate !== null}
        formatCreateLabel={() => `+ “${nameToCreate}” 새로 등록`}
        getNewOptionData={(_, optionLabel) => ({
          value: "new",
          label: String(optionLabel),
          partner: null,
          __isNew__: true,
        })}
        onCreateOption={() => {
          setNewName(nameToCreate);
          setKeyword("");
        }}
        required={required}
        inputId={id}
        aria-describedby={`${id}-review`}
        instanceId={id}
        inputValue={keyword}
        isClearable
        isDisabled={disabled}
        isLoading={
          optionsQuery.isFetching ||
          selectedQuery.isFetching ||
          writtenQuery.isFetching
        }
        isOptionDisabled={(option) =>
          activeOnly && option.partner?.active === false
        }
        loadingMessage={() => `${label} 검색 중`}
        menuPosition="fixed"
        noOptionsMessage={() =>
          optionsQuery.isError
            ? `${label}를 불러오지 못했습니다.`
            : "검색 결과가 없습니다."
        }
        options={selectOptions}
        placeholder={
          written
            ? `사진에는 “${written}”`
            : activeOnly
              ? `${label} 검색`
              : "전체"
        }
        styles={{
          ...selectStyles,
          ...suggestedGroupStyles,
          ...(layout === "row"
            ? {
                control: filterRowControl,
                clearIndicator: filterRowIndicator,
                dropdownIndicator: filterRowIndicator,
              }
            : {}),
          ...(written ? { placeholder: writtenPlaceholder } : {}),
          ...(review && layout !== "cell"
            ? {
                control: (
                  base: CSSObjectWithLabel,
                  state: { isFocused: boolean },
                ) => ({
                  ...selectStyles.control(base, state),
                  borderColor: "#d97706",
                  backgroundColor: "#fffbeb",
                }),
              }
            : {}),
        }}
        value={selectedOption}
        onChange={handleChange}
        onInputChange={(nextKeyword, action) => {
          if (action.action === "input-change") setKeyword(nextKeyword);
          // Text left without choosing an option is not a selection.
          if (action.action === "input-blur") setKeyword("");
        }}
        onMenuOpen={() => revealSelectOnPhone(id)}
        onMenuScrollToBottom={() => {
          if (optionsQuery.hasNextPage && !optionsQuery.isFetchingNextPage) {
            void optionsQuery.fetchNextPage();
          }
        }}
      />
      {hasError ? (
        <p role="alert" className="text-xs text-[#9b341e]">
          거래처를 불러오지 못했습니다.{" "}
          <button
            className="font-semibold underline"
            type="button"
            disabled={
              disabled || optionsQuery.isFetching || selectedQuery.isFetching
            }
            onClick={() => {
              void optionsQuery.refetch();
              if (value) void selectedQuery.refetch();
            }}
          >
            다시 조회
          </button>
        </p>
      ) : null}
    </>
  );
  return (
    <div
      data-select-field=""
      className={layout === "row" ? filterRowClassName : "relative min-w-0"}
    >
      {layout === "cell" ? (
        <CardCell {...reviewCell} label={labelElement}>
          {control}
          <ReviewReason id={`${id}-review`} review={review} />
        </CardCell>
      ) : (
        <>
          {layout === "row" ? labelElement : null}
          <ReviewField
            id={`${id}-review`}
            review={review}
            className="min-w-0 space-y-1"
          >
            {layout === "row" ? null : labelElement}
            {control}
          </ReviewField>
        </>
      )}
      {newName !== null ? (
        <BusinessPartnerQuickCreateDialog
          name={newName}
          auctionHouse={auctionHouse === true}
          onClose={() => setNewName(null)}
          onCreated={(partner) => {
            setNewName(null);
            handleChange(toOption(partner));
          }}
        />
      ) : null}
    </div>
  );
}

function toOption(partner: BusinessPartnerOption): PartnerSelectOption {
  return {
    value: String(partner.id),
    label: `${partner.name}${partner.active ? "" : " (비활성)"}`,
    partner,
  };
}

function fallbackOption(value: string): PartnerSelectOption {
  return {
    value,
    label: `거래처 #${value}`,
    partner: { id: Number(value), name: `거래처 #${value}`, active: false },
  };
}

function uniqueOptions(options: BusinessPartnerOption[]) {
  return Array.from(
    new Map(options.map((option) => [option.id, option])).values(),
  );
}

function writtenPlaceholder(base: CSSObjectWithLabel) {
  return {
    ...selectStyles.placeholder(base),
    color: "#78350f",
    fontWeight: 600,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  };
}

/** As high as the other conditions of a filter. */
function filterRowControl(
  base: CSSObjectWithLabel,
  state: { isFocused: boolean },
) {
  return {
    ...selectStyles.control(base, state),
    minHeight: 32,
    borderRadius: 4,
    "@media (width < 64rem)": { minHeight: 44 },
    "& > div": { paddingBlock: 0 },
  };
}

function filterRowIndicator(base: CSSObjectWithLabel) {
  return { ...base, "@media (width >= 64rem)": { padding: 5 } };
}

const selectStyles = {
  ...menuAboveBars,
  control: (base: CSSObjectWithLabel, state: { isFocused: boolean }) => ({
    ...base,
    minHeight: 40,
    borderRadius: 6,
    borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    boxShadow: state.isFocused ? "0 0 0 1px var(--primary)" : "none",
    "&:hover": {
      borderColor: state.isFocused ? "var(--primary)" : "var(--input)",
    },
  }),
  valueContainer: (base: CSSObjectWithLabel) => ({
    ...base,
    padding: "0 10px",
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
  singleValue: (base: CSSObjectWithLabel) => ({
    ...base,
    color: "#17251b",
    fontSize: 14,
    fontWeight: 600,
    ...phoneFontSize,
  }),
  menu: (base: CSSObjectWithLabel) => ({
    ...base,
    borderRadius: 8,
    overflow: "hidden",
    zIndex: 1300,
  }),
  option: (
    base: CSSObjectWithLabel,
    state: {
      isSelected: boolean;
      isFocused: boolean;
      data: PartnerSelectOption;
    },
  ) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "#eaf7eb"
      : state.isFocused
        ? "#f3f9f3"
        : "#ffffff",
    color: state.data.__isNew__ ? "#10783a" : "#17251b",
    fontSize: 14,
    padding: "8px 12px",
  }),
} satisfies Record<string, unknown>;
