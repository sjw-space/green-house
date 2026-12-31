import type { AuctionLotStage, PartnerType } from "@/entities/farm/types";
import type { components } from "@/shared/api/generated/openapi";
import type { SalesTab } from "@/shared/config/routes";

export type { SalesTab };

export type SalesReviewField = NonNullable<
  components["schemas"]["AiSlipFieldReview"]["field"]
>;
export type SalesReviewCause = NonNullable<
  components["schemas"]["AiSlipFieldReview"]["cause"]
>;
export type SalesFieldReview = { reason: string; cause: SalesReviewCause };
export type SalesFieldReviews = Partial<
  Record<SalesReviewField, SalesFieldReview>
>;
export type SalesNameCandidate = { id: string; name: string; genus: string };
/** Rows written with one total. The rows' quantities have to add up to it. */
export type SalesSharedQuantity = { id: number; quantity: number };

export type BusinessPartnerForm = {
  name: string;
  alias: string;
  partnerType: PartnerType;
  ownerName: string;
  phone: string;
  address: string;
  memo: string;
};

export type SalesAllocationForm = {
  varietyId?: string;
  orchidGroupId: string;
  varietyName: string;
  genus: string;
  locationLabel: string;
  availableQuantity: number;
  quantity: string;
};

export type SalesItemForm = {
  varietyId: string;
  fieldReviews?: SalesFieldReviews;
  itemName: string;
  genus: string;
  spec: string;
  unit: string;
  boxes: string;
  quantity: string;
  unitPrice: string;
  memo: string;
  allocations: SalesAllocationForm[];
  allocationMode: "AUTO" | "MANUAL";
  varietyCandidates?: SalesNameCandidate[];
  sharedQuantityId?: number;
  /** What another reading of the photo says where the person's own value was kept. */
  reread?: Partial<SalesItemForm>;
};

export type SalesSlipForm = {
  fieldReviews?: SalesFieldReviews;
  recordOnly: boolean;
  salesType: NonNullable<
    components["schemas"]["SalesSlipResponse"]["salesType"]
  >;
  saleDate: string;
  partnerId: string;
  paymentStatus: string;
  salesStatus: string;
  paymentMethod: string;
  receiptEnabled: boolean;
  receiptAmount: string;
  receiptDate: string;
  receiptMethod: NonNullable<
    components["schemas"]["SalesInitialReceiptRequest"]["method"]
  >;
  memo: string;
  /** Kept on the farm: never printed and never filled in by a photo reading. */
  internalMemo: string;
  items: SalesItemForm[];
  partnerCandidates?: SalesNameCandidate[];
  /** The partner's name as read from the photo. */
  writtenPartnerName?: string;
  sharedQuantities?: SalesSharedQuantity[];
  reread?: Partial<SalesSlipForm>;
};

export type SalesSlipFormMode = "create" | "edit";

export type AuctionFilterState = {
  from: string;
  to: string;
  market: string;
  variety: string;
  grade: string;
  stage: AuctionLotStage | "";
  keyword: string;
  reviewOnly: boolean;
  returnOnly: boolean;
  waitingOnly: boolean;
};

export type SalesFilterState = {
  salesType:
    | NonNullable<components["schemas"]["SalesSlipResponse"]["salesType"]>
    | "";
  from: string;
  to: string;
  partnerId: string;
  paymentStatus: string;
  salesStatus: string;
  keyword: string;
};

export type BusinessPartnerFilterState = {
  partnerType: PartnerType | "";
  active: "ACTIVE" | "INACTIVE" | "";
  keyword: string;
};
