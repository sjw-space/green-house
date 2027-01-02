import { useQueries } from "@tanstack/react-query";
import { businessPartnerOptionQueryOptions } from "../../model/salesQueryOptions";
import type { PhotoEntry } from "./usePhotoRegistrationScreen";

/**
 * What each slip on the photos is called: its partner, the name on the photo while no partner is
 * chosen, or its number before it was read.
 */
export function usePhotoDocumentNames(documents: PhotoEntry[]) {
  const partnerIds = [
    ...new Set(documents.map((entry) => entry.form.partnerId).filter(Boolean)),
  ];
  const names = useQueries({
    queries: partnerIds.map((id) =>
      businessPartnerOptionQueryOptions(Number(id)),
    ),
    combine: (results) => results.map((result) => result.data?.name),
  });
  return (entry: PhotoEntry) =>
    names[partnerIds.indexOf(entry.form.partnerId)] ||
    entry.form.writtenPartnerName?.trim() ||
    `전표 ${documents.findIndex((document) => document.id === entry.id) + 1}`;
}
