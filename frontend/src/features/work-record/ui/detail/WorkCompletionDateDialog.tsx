"use client";

import { useState } from "react";
import { useRuntimeContext } from "@/shared/runtime/RuntimeContext";
import { DialogFrame } from "@/shared/ui/DialogFrame";
import { CardFields, CardRow } from "@/shared/ui/CardFields";
import { Button } from "@/shared/ui/primitives/button";
import { TextField } from "../common/FormFields";

export function WorkCompletionDateDialog({
  title,
  description,
  onClose,
  onConfirm,
}: {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: (completedDate: string) => void;
}) {
  const { businessDate } = useRuntimeContext();
  const [completedDate, setCompletedDate] = useState(businessDate);

  return (
    <DialogFrame
      title={title}
      context={description}
      width="max-w-md"
      actions={
        <Button
          disabled={!completedDate}
          onClick={() => {
            onConfirm(completedDate);
            onClose();
          }}
        >
          완료 처리
        </Button>
      }
      onClose={onClose}
    >
      <CardFields>
        <CardRow>
          <TextField
            label="완료일"
            max={businessDate}
            required
            type="date"
            value={completedDate}
            onChange={setCompletedDate}
          />
        </CardRow>
      </CardFields>
    </DialogFrame>
  );
}
