import { useId, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AuctionAttemptStatus, AuctionLot } from "@/entities/farm/types";
import type { AuctionResultFormPayload } from "../../api/types";
import { cn } from "@/shared/lib/cn";
import {
  DialogFrame,
  DialogSection,
  DialogTable,
} from "@/shared/ui/DialogFrame";
import {
  CardCell,
  CardFields,
  CardRow,
  SegmentedRadio,
  tableControlClassName,
} from "@/shared/ui/CardFields";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/primitives/input";
import { Button } from "@/shared/ui/primitives/button";

type ResultLineForm = {
  key: string;
  auctionGrade: string;
  quantity: string;
  unitPrice: string;
  note: string;
};

export function AuctionResultDialog({
  lot,
  loading,
  onClose,
  onRestoreFocus,
  onSubmit,
}: {
  lot: AuctionLot;
  loading: boolean;
  onClose: () => void;
  onRestoreFocus?: () => void;
  onSubmit: (payload: AuctionResultFormPayload) => Promise<void>;
}) {
  const formId = useId();
  const [saveError, setSaveError] = useState("");
  const [resultDate, setResultDate] = useState(
    lot.latestAuctionDate ?? lot.shipmentDate,
  );
  const [resultStatus, setResultStatus] =
    useState<AuctionAttemptStatus>("SOLD");
  const [failedReason, setFailedReason] = useState("");
  const [resultMemo, setResultMemo] = useState("");
  const [resultLines, setResultLines] = useState<ResultLineForm[]>([
    createResultLine(lot.waitingQuantity),
  ]);
  const nextAttemptNo =
    lot.attempts.reduce((max, attempt) => Math.max(max, attempt.attemptNo), 0) +
    1;
  const isSellStatus =
    resultStatus === "SOLD" || resultStatus === "PARTIALLY_SOLD";
  const resultLineQuantity = resultLines.reduce(
    (sum, line) => sum + Number(line.quantity || 0),
    0,
  );

  function updateResultLine(
    key: string,
    field: keyof Omit<ResultLineForm, "key">,
    value: string,
  ) {
    setResultLines((current) =>
      current.map((line) =>
        line.key === key ? { ...line, [field]: value } : line,
      ),
    );
  }

  async function submitResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError("");
    if (!resultDate) {
      setSaveError("경매일을 입력하세요.");
      return;
    }

    if (isSellStatus) {
      const normalizedLines = resultLines
        .map((line) => ({
          auctionGrade: line.auctionGrade.trim() || null,
          quantity: Number(line.quantity),
          unitPrice: Number(line.unitPrice),
          note: line.note.trim() || null,
          inspectionStatus: "NORMAL" as const,
        }))
        .filter((line) => line.quantity > 0);

      if (normalizedLines.length === 0) {
        setSaveError("낙찰 결과 행을 입력하세요.");
        return;
      }

      const totalQuantity = normalizedLines.reduce(
        (sum, line) => sum + line.quantity,
        0,
      );

      if (resultStatus === "SOLD" && totalQuantity !== lot.waitingQuantity) {
        setSaveError("낙찰은 남은 대기 수량 전체를 입력해야 합니다.");
        return;
      }

      if (
        resultStatus === "PARTIALLY_SOLD" &&
        (totalQuantity < 1 || totalQuantity >= lot.waitingQuantity)
      ) {
        setSaveError("부분 낙찰 수량은 대기 수량보다 적어야 합니다.");
        return;
      }

      await save({
        auctionDate: resultDate,
        attemptStatus: resultStatus,
        failedReason: failedReason.trim() || null,
        memo: resultMemo.trim() || null,
        resultLines: normalizedLines,
      });
    } else {
      await save({
        auctionDate: resultDate,
        attemptStatus: resultStatus,
        failedReason: failedReason.trim() || null,
        memo: resultMemo.trim() || null,
      });
    }
  }

  async function save(payload: AuctionResultFormPayload) {
    setSaveError("");
    try {
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "경매 결과를 저장하지 못했습니다.",
      );
    }
  }

  return (
    <DialogFrame
      title="경매 결과 입력"
      context={`출하 품목 #${lot.id} · ${lot.varietyName} · ${nextAttemptNo}차`}
      phoneContext={`#${lot.id} · ${lot.varietyName} · ${nextAttemptNo}차`}
      width="max-w-3xl"
      phoneBack="출하 품목"
      form
      saving={loading}
      facts={[
        { label: "대기", value: `${lot.waitingQuantity.toLocaleString()}분` },
        ...(isSellStatus
          ? [
              {
                label: "입력",
                value: `${resultLineQuantity.toLocaleString()}분`,
                tone:
                  resultLineQuantity === lot.waitingQuantity
                    ? ("good" as const)
                    : ("warning" as const),
              },
            ]
          : []),
      ]}
      error={saveError}
      note={
        resultStatus === "SOLD"
          ? "낙찰은 대기 수량 전체 입력"
          : resultStatus === "PARTIALLY_SOLD"
            ? "부분 낙찰은 잔량이 자동으로 유찰 처리"
            : resultStatus === "FAILED"
              ? "대기 수량 전체를 유찰로 기록"
              : "대기 수량 전체를 반환 추정으로 기록"
      }
      actions={
        <Button form={formId} type="submit" disabled={loading || !resultDate}>
          {loading ? "저장 중" : "경매 결과 저장"}
        </Button>
      }
      returnFocus={onRestoreFocus}
      onClose={onClose}
    >
      <form id={formId} onSubmit={submitResult}>
        <CardFields>
          <CardRow columns={2}>
            <FormField label="경매일">
              <Input
                type="date"
                required
                value={resultDate}
                onChange={(event) => setResultDate(event.target.value)}
              />
            </FormField>
            <CardCell label="결과">
              <SegmentedRadio
                className="-ml-1.5"
                label="결과"
                value={resultStatus}
                options={[
                  { value: "SOLD", label: "낙찰" },
                  { value: "PARTIALLY_SOLD", label: "부분 낙찰" },
                  { value: "FAILED", label: "유찰" },
                ]}
                onChange={setResultStatus}
              />
            </CardCell>
          </CardRow>
        </CardFields>
        {isSellStatus ? (
          <DialogSection title="낙찰 결과">
            {/* Phones: a line of numbers, and the memo on the next. */}
            <DialogTable
              className="max-lg:block max-lg:[&_tbody]:block max-lg:[&_td]:h-auto! max-lg:[&_thead]:hidden"
              footer={
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-primary-strong max-lg:h-10"
                  onClick={() =>
                    setResultLines((current) => [
                      ...current,
                      createResultLine(0),
                    ])
                  }
                >
                  <Plus className="size-3.5" aria-hidden="true" />행 추가
                </Button>
              }
            >
              <thead>
                <tr>
                  <th>경매 결과에 표기된 등급</th>
                  <th className="w-24 text-right">수량</th>
                  <th className="w-32 text-right">단가</th>
                  <th>메모</th>
                  <th className="w-12">
                    <span className="sr-only">삭제</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultLines.map((line, index) => {
                  const cell = (
                    field: keyof Omit<ResultLineForm, "key">,
                    label: string,
                    number = false,
                  ) => (
                    <Input
                      aria-label={`${index + 1}행 ${label}`}
                      placeholder={label}
                      {...(number ? { type: "number", min: 1 } : {})}
                      value={line[field]}
                      onChange={(event) =>
                        updateResultLine(line.key, field, event.target.value)
                      }
                    />
                  );
                  return (
                    <tr
                      key={line.key}
                      className="max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_5rem_7rem_2.75rem] max-lg:py-0.5"
                    >
                      <td className={tableControlClassName}>
                        {cell("auctionGrade", "등급")}
                      </td>
                      <td className={tableControlClassName}>
                        {cell("quantity", "수량", true)}
                      </td>
                      <td className={tableControlClassName}>
                        {cell("unitPrice", "단가", true)}
                      </td>
                      <td
                        className={cn(
                          tableControlClassName,
                          "max-lg:col-span-3 max-lg:row-start-2",
                        )}
                      >
                        {cell("note", "메모")}
                      </td>
                      <td className="px-1! text-center max-lg:flex max-lg:items-center max-lg:justify-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          aria-label={`${index + 1}행 삭제`}
                          disabled={resultLines.length === 1}
                          onClick={() =>
                            setResultLines((current) =>
                              current.filter((item) => item.key !== line.key),
                            )
                          }
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DialogTable>
          </DialogSection>
        ) : null}
        <CardFields>
          <CardRow>
            <FormField label="비고">
              <Input
                value={failedReason}
                onChange={(event) => setFailedReason(event.target.value)}
                placeholder={
                  resultStatus === "FAILED" ? "유찰 메모" : "잔량 유찰 메모"
                }
              />
            </FormField>
            <FormField label="메모">
              <Input
                value={resultMemo}
                onChange={(event) => setResultMemo(event.target.value)}
                placeholder="운영 메모"
              />
            </FormField>
          </CardRow>
        </CardFields>
      </form>
    </DialogFrame>
  );
}

function createResultLine(quantity: number): ResultLineForm {
  return {
    key: `${Date.now()}-${Math.random()}`,
    auctionGrade: "",
    quantity: quantity > 0 ? String(quantity) : "",
    unitPrice: "",
    note: "",
  };
}
