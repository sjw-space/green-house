import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/primitives/dialog";
import {
  AuctionPaperPanel,
  type AuctionPaper,
} from "../auction/AuctionPaperPanel";

/** Phones: a slip or result sheet on a screen of its own. */
export function MobileAuctionPaper({
  paper,
  title,
  detail,
  rows,
  back,
  action,
  onClose,
  onRestoreFocus,
}: {
  paper: AuctionPaper;
  title: string;
  detail: string;
  /** Where to look on the sheet. */
  rows?: string;
  /** The screen it was opened from; inside a window, that window by default. */
  back?: string;
  action?: ReactNode;
  onClose: () => void;
  onRestoreFocus: () => void;
}) {
  const label = `${title} 사진`;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent"
        phoneScreen={{
          title: (
            <>
              {title}{" "}
              <span className="text-sm font-medium text-muted-foreground">
                {detail}
              </span>
            </>
          ),
          back,
          action,
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <DialogDescription className="sr-only">{detail}</DialogDescription>
        <AuctionPaperPanel
          label={label}
          paper={paper}
          empty="결과지 사진이 없습니다."
          heading={
            rows && (
              <span className="text-sm text-foreground-subtle tabular-nums">
                {rows}
              </span>
            )
          }
          zoomCaption={rows}
          className="flex-1"
        />
      </DialogContent>
    </Dialog>
  );
}
