"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Select from "react-select";
import {
  ReviewField,
  ReviewSelectInput,
  type InputReview,
} from "../common/InputReview";
import { cn } from "@/shared/lib/cn";
import { useInCard } from "@/shared/ui/CardFields";
import { useSelectMenuRoom } from "@/shared/ui/useSelectMenuRoom";
import {
  menuAboveBars,
  revealSelectOnPhone,
} from "@/shared/ui/reactSelectPhoneMenu";
import { slipVarietyTexts, varietyLabel } from "@/entities/farm/slipVariety";
import type { VarietyOption } from "@/entities/farm/types";
import {
  getSalesRecordedVarieties,
  getSlipVarieties,
  registerSlipVariety,
  type SlipVariety,
} from "../../api/salesApi";

import { salesQueryKeys } from "@/features/sales/model/salesQueryKeys";
import type { SalesNameCandidate } from "../../model/types";
import {
  withLastGroup,
  withSuggestedGroup,
} from "../../lib/salesNameSuggestions";
import {
  PinnedGroupMenuList,
  SuggestedGroup,
  suggestedGroupStyles,
} from "../common/suggestedSelect";

type Option = {
  id: number;
  value: string;
  label: string;
  name: string;
  genus: string;
  /** Not registered yet: choosing it gets the id. */
  unregistered?: SlipVariety;
};

/** The name stands out, and the genus follows it. */
export function VarietyName({
  name,
  genus,
  genusClassName,
}: {
  name: string;
  genus: string;
  genusClassName?: string;
}) {
  return (
    <span title={varietyLabel(name, genus)}>
      <span className="font-semibold">{name}</span>
      {genus && genus !== name ? (
        <span className={cn("ml-1 text-meta text-label", genusClassName)}>
          {genus}
        </span>
      ) : null}
    </span>
  );
}

export function SalesRecordedVarietySelect({
  name,
  genus,
  varietyId,
  disabled,
  onSelect,
  review,
  compactLabel,
  genusClassName,
  suggestions = [],
}: {
  name: string;
  genus: string;
  varietyId: string;
  disabled: boolean;
  onSelect: (variety: Pick<VarietyOption, "id" | "name" | "genus">) => void;
  review?: InputReview;
  /** In a table cell: fills the cell, and this name is only read out. */
  compactLabel?: string;
  /** To leave the genus to the title where there is no room. */
  genusClassName?: string;
  /** Registered names close to the one read from the photo. */
  suggestions?: SalesNameCandidate[];
}) {
  const id = useId();
  const inBox = useInCard();
  const queryClient = useQueryClient();
  const { room, measure } = useSelectMenuRoom(id);
  const [keyword, setKeyword] = useState("");
  const normalized = keyword.trim();
  const query = useInfiniteQuery({
    queryKey: salesQueryKeys.slips.recordedVarieties(normalized, 20),
    queryFn: ({ pageParam, signal }) =>
      getSalesRecordedVarieties(normalized, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.page + 1 < lastPage.totalPages ? lastPage.page + 1 : undefined,
  });
  const slipQuery = useQuery({
    queryKey: salesQueryKeys.slips.slipVarietiesFor(normalized),
    queryFn: ({ signal }) => getSlipVarieties(normalized, signal),
  });
  const register = useMutation({ mutationFn: registerSlipVariety });
  // Other rows can change while an entry is being registered.
  const latestSelect = useRef(onSelect);
  useEffect(() => {
    latestSelect.current = onSelect;
  });

  function choose(option: Option) {
    register.reset();
    if (!option.unregistered) {
      onSelect({ id: option.id, name: option.name, genus: option.genus });
      review?.onConfirm();
      return;
    }
    register.mutate(option.unregistered, {
      onSuccess: (added) => {
        void queryClient.invalidateQueries({
          queryKey: salesQueryKeys.slips.slipVarieties,
        });
        latestSelect.current({
          id: Number(added.id),
          name: added.name,
          genus: added.genus,
        });
        review?.onConfirm();
      },
    });
  }
  const options: Option[] = (
    query.data?.pages.flatMap((page) => page.content) ?? []
  ).map((variety) => ({
    id: variety.id,
    value: String(variety.id),
    label: `${varietyLabel(variety.name, variety.genus)}${variety.active ? "" : " (비활성)"}`,
    name: variety.name,
    genus: variety.genus,
  }));
  const named = normalized
    ? options
    : withSuggestedGroup(
        suggestions.map((candidate) => ({
          id: Number(candidate.id),
          value: candidate.id,
          label: varietyLabel(candidate.name, candidate.genus),
          name: candidate.name,
          genus: candidate.genus,
        })),
        options,
        "다른 품종",
      );
  // Added after the varieties are there, so that a row does not move under the pointer.
  const selectOptions = query.isPending
    ? []
    : withLastGroup(
        named,
        "품종을 하나로 못 적을 때",
        (slipQuery.data ?? []).map((entry) => ({
          id: Number(entry.id),
          value: entry.id ? String(entry.id) : `${entry.kind}:${entry.genus}`,
          label: varietyLabel(entry.name, entry.genus),
          name: entry.name,
          genus: entry.genus,
          unregistered: entry.id ? undefined : entry,
        })),
      );
  const selectedValue = varietyId || JSON.stringify([genus, name]);
  const selected = name
    ? (options.find(
        (option) =>
          option.value === selectedValue &&
          option.name === name &&
          option.genus === genus,
      ) ?? {
        id: Number(varietyId),
        value: selectedValue,
        label: varietyLabel(name, genus),
        name,
        genus,
      })
    : null;
  const hint = compactLabel ? null : slipVarietyTexts(name, genus)?.hint;
  const listError = query.isError || slipQuery.isError;
  const listLoading = query.isFetching || slipQuery.isFetching;

  return (
    <ReviewField
      id={`${id}-review`}
      review={review}
      inCell={compactLabel != null}
      className={
        compactLabel
          ? "min-w-0"
          : "w-1/2 min-w-0 shrink-0 space-y-1 max-sm:w-full"
      }
    >
      <div data-select-field="" className="space-y-1">
        <label
          htmlFor={id}
          className={
            compactLabel
              ? "sr-only"
              : "block text-sm font-semibold text-[#435047]"
          }
        >
          {compactLabel ?? (
            <>
              품종명 / 속 <span className="text-red-600">*</span>
            </>
          )}
        </label>
        <Select<Option, false>
          components={{
            Group: SuggestedGroup,
            Input: ReviewSelectInput,
            MenuList: PinnedGroupMenuList,
          }}
          inputId={id}
          aria-describedby={`${id}-review ${id}-hint`}
          instanceId={id}
          inputValue={keyword}
          value={selected}
          options={selectOptions}
          filterOption={null}
          formatOptionLabel={(option, { context }) => {
            if (inBox && context === "value")
              return (
                <VarietyName
                  name={option.name}
                  genus={option.genus}
                  genusClassName={genusClassName}
                />
              );
            const note = slipVarietyTexts(option.name, option.genus)?.note;
            return note && !(compactLabel && context === "value") ? (
              <span
                className={`flex items-baseline gap-2 ${context === "menu" ? "justify-between" : ""}`}
              >
                <span className="min-w-0 truncate">{option.label}</span>{" "}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {note}
                </span>
              </span>
            ) : (
              option.label
            );
          }}
          isDisabled={disabled || register.isPending}
          isLoading={listLoading || register.isPending}
          menuPosition="fixed"
          placeholder="품종명 또는 속명 검색"
          loadingMessage={() => "품종 검색 중"}
          noOptionsMessage={() =>
            query.isError
              ? "품종을 불러오지 못했습니다."
              : "검색 결과가 없습니다."
          }
          styles={{
            ...menuAboveBars,
            ...suggestedGroupStyles,
            control: (base) => ({
              ...base,
              minHeight: 40,
              borderColor: review ? "#d97706" : "#cfd8cc",
              // In a table the whole cell is marked.
              backgroundColor:
                review && !compactLabel ? "#fffbeb" : base.backgroundColor,
              borderRadius: 6,
            }),
            menu: (base) => ({ ...base, zIndex: 1300 }),
            option: (base, state) => ({
              ...base,
              fontSize: 14,
              color: "#17251b",
              backgroundColor: state.isSelected
                ? "#eaf7eb"
                : state.isFocused
                  ? "#f3f9f3"
                  : "#fff",
            }),
          }}
          onInputChange={(value, action) => {
            if (action.action === "input-change") setKeyword(value);
            // Text left without choosing an option is not a selection.
            if (action.action === "input-blur") setKeyword("");
          }}
          onChange={(option) => {
            if (option) choose(option);
            setKeyword("");
          }}
          {...room}
          onMenuOpen={() => {
            revealSelectOnPhone(id);
            measure();
          }}
          onMenuScrollToBottom={() => {
            if (query.hasNextPage && !query.isFetchingNextPage)
              void query.fetchNextPage();
          }}
        />
      </div>
      <p
        id={`${id}-hint`}
        hidden={!hint}
        className="text-[13px] text-muted-foreground"
      >
        {hint}
      </p>
      {register.isError ? (
        <p role="alert" className="text-xs text-[#9b341e]">
          {register.error.message} 다시 골라 주세요.
        </p>
      ) : null}
      {listError ? (
        <p role="alert" className="text-xs text-[#9b341e]">
          품종을 불러오지 못했습니다.{" "}
          <button
            type="button"
            disabled={disabled || listLoading}
            className="font-semibold underline"
            onClick={() => {
              if (query.isError) void query.refetch();
              if (slipQuery.isError) void slipQuery.refetch();
            }}
          >
            다시 조회
          </button>
        </p>
      ) : null}
    </ReviewField>
  );
}
