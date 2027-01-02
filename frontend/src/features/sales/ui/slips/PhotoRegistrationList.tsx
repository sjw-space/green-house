import { LoaderCircle } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { PhotoReviewList, photoStatuses } from "./PhotoRegistrationParts";
import type {
  PhotoEntry,
  PhotoRegistrationScreen,
  PhotoStatus,
} from "./usePhotoRegistrationScreen";

const toneClassNames = {
  waiting: "text-label",
  processing: "text-info",
  review: "font-semibold text-warning",
  complete: "text-primary-strong",
  error: "font-semibold text-destructive",
};
/** Shorter than on phones, where the state has a line of its own. */
const shortLabels: Partial<Record<PhotoStatus, string>> = {
  waiting: "읽기 대기",
  reading: "읽는 중",
  readFailed: "읽기 실패",
  saveUncertain: "결과 확인 필요",
};

/** The state of a photo in a few words, without a frame. */
export function PhotoStatusText({
  screen,
  entry,
}: {
  screen: PhotoRegistrationScreen;
  entry: PhotoEntry;
}) {
  const status = screen.statusOf(entry);
  const { label, tone } = photoStatuses[status];
  const reviews = status === "review" ? screen.reviewCountOf(entry) : 0;
  const plain = status === "regionsReady" || (status === "review" && !reviews);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 text-meta tabular-nums",
        plain ? "text-label" : toneClassNames[tone],
      )}
    >
      {tone === "processing" ? (
        <LoaderCircle
          className="size-3.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      {status === "regionProcessing" ? (
        screen.regionProcessingLabel
      ) : status === "regionsReady" ? (
        <span>
          <span className="max-xl:sr-only">영역 </span>
          {
            screen.photos.entries.filter((child) => child.parentId === entry.id)
              .length
          }
          개
        </span>
      ) : status !== "review" ? (
        (shortLabels[status] ?? label)
      ) : reviews ? (
        `확인 ${reviews}건`
      ) : (
        "저장 대기"
      )}
    </span>
  );
}

/** Each original with its slips under it, and under the chosen slip what has to be looked at. */
export function PhotoRegistrationList({
  screen,
  nameOf,
  activeReview,
  onActivateReview,
}: {
  screen: PhotoRegistrationScreen;
  nameOf: (entry: PhotoEntry) => string;
  activeReview: string | null;
  onActivateReview: (target: string | null) => void;
}) {
  const { photos, originals, selected, blocking } = screen;
  return (
    <nav
      aria-label="등록할 전표 사진"
      className="table-scroll relative col-start-1 row-start-1 min-h-0 overflow-y-auto overscroll-contain border-r border-border"
    >
      {photos.entries.map((entry) => {
        const current = entry.id === selected?.id;
        const number = originals.indexOf(entry) + 1;
        const name = entry.parentId ? nameOf(entry) : entry.photo.fileName;
        return (
          <div key={entry.id}>
            <button
              type="button"
              aria-current={current ? "true" : undefined}
              disabled={blocking}
              title={entry.parentId ? undefined : name}
              className={cn(
                "flex w-full items-center gap-2 border-b border-border-subtle pr-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset disabled:opacity-60",
                entry.parentId
                  ? "h-10 pl-5.5 text-sm"
                  : "h-8.5 pl-3.5 text-meta",
                current
                  ? "bg-accent font-semibold text-foreground"
                  : entry.parentId
                    ? "text-foreground hover:bg-panel"
                    : "bg-panel text-label hover:bg-accent",
              )}
              onClick={() => photos.setSelectedId(entry.id)}
            >
              {entry.parentId ? null : (
                <span className="shrink-0">원본 {number}</span>
              )}
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <PhotoStatusText screen={screen} entry={entry} />
            </button>
            {current ? (
              <PhotoReviewList
                screen={screen}
                entry={entry}
                active={activeReview}
                onActivate={onActivateReview}
                followsForm
                rows
              />
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
