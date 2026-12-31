import type { components, operations } from "@/shared/api/generated/openapi";

export type InboundCreationRequestKey = NonNullable<
  NonNullable<operations["create_5"]["parameters"]["header"]>["Idempotency-Key"]
>;

export type InventoryStatus = "ACTIVE" | "INACTIVE";

export type MaterialFilterState = {
  category: string;
  keyword: string;
  manufacturer: string;
  status: InventoryStatus | "";
};

export type VarietyFilterState = {
  genus: string;
  keyword: string;
  name: "UNNAMED" | "";
  status: InventoryStatus | "";
};

export type InboundFilterState = {
  inboundType: InboundType | "";
  status: InboundStatus | "";
  keyword: string;
};

export interface Variety {
  id: number;
  code: string;
  genus: string;
  name: string;
  /** Kept under a number until it gets a name. */
  unnamed: boolean;
  alias: string;
  potSize: string;
  color: string | null;
  status: InventoryStatus;
  description: string;
  memo: string;
  registeredAt: string;
  updatedAt: string;
  connectedGroupCount: number;
  totalQuantity: number;
  saleableQuantity: number;
  recentInboundDate: string | null;
  recentWorkDate: string | null;
  connectedGroups: ConnectedOrchidGroup[];
}

export type VarietyLookup = {
  genera: string[];
  varieties: Variety[];
  /** Names used on slips that stand for no single variety. The list leaves them out. */
  slipNames: { genus: string; name: string }[];
};

export type VarietyMergeSide = {
  id: number;
  code: string;
  genus: string;
  name: string;
  defaultPotSize: string | null;
  active: boolean;
  orchidGroupCount: number;
  quantity: number;
  salesItemCount: number;
  inboundRecordCount: number;
  keepable: boolean;
};

export type VarietyMergePreview = {
  /** The opened variety, then the other one. */
  varieties: [VarietyMergeSide, VarietyMergeSide];
  genusDiffers: boolean;
};

export type VarietyMergePayload = {
  mergedVarietyId: number;
  reason: string;
  genusMismatchConfirmed: boolean;
};

export type VarietyMergeRecord = {
  id: number;
  keptName: string;
  mergedCode: string;
  mergedGenus: string;
  mergedName: string;
  orchidGroupCount: number;
  salesItemCount: number;
  inboundRecordCount: number;
  reason: string | null;
  mergedBy: string | null;
  mergedAt: string;
};

export interface ConnectedOrchidGroup {
  id: number;
  location: string;
  quantity: number;
  status: "정상" | "주의" | "이상";
  latestWork: string | null;
}

export interface VarietyPayload {
  genus: string;
  name: string;
  /** Registers it under the next number instead of a name. */
  unnamed?: boolean;
  alias: string;
  defaultPotSize: string;
  color: string | null;
  description: string;
  memo: string;
}

export interface MaterialPayload {
  category: "농약" | "비료" | "자재";
  name: string;
  manufacturer: string;
  specification: string;
  stockQuantity: string;
  storageLocation: string;
  usage: string;
}

export type InboundType = NonNullable<
  components["schemas"]["InboundRecordCreateRequest"]["inboundType"]
>;

export type InboundStatus = NonNullable<
  NonNullable<operations["getInboundRecords"]["parameters"]["query"]>["status"]
>;

export type InboundRecordAction = NonNullable<
  components["schemas"]["InboundRecordResponse"]["availableActions"]
>[number];

export interface InboundRecord {
  id: number;
  inboundDate: string;
  inboundType: InboundType;
  varietyId: number;
  genus: string;
  varietyName: string;
  status: InboundStatus;
  estimatedQuantity: number | null;
  tempLocation: string | null;
  pottingDueDate: string | null;
  pottingDate: string | null;
  editable: boolean;
  availableActions: InboundRecordAction[];
  createdOrchidGroups: InboundOrchidGroup[];
  /** 이 입고로 배치된 난 묶음 수량 합계 (서버 집계) */
  placedQuantity: number;
  worker: string | null;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InboundOrchidGroup {
  id: number;
  quantity: number;
  potSize: string | null;
  ageYear: number | null;
  status: string;
  placementType: string | null;
  trayCount: number | null;
  bedZoneId: number;
  location: string;
  startPosition: number | null;
  endPosition: number | null;
}

export interface InboundRecordPayload {
  inboundDate: string;
  inboundType: InboundType;
  varietyId?: number;
  newVariety?: {
    genus: string;
    name: string;
    defaultPotSize: string;
    memo: string;
  };
  estimatedQuantity?: number;
  tempLocation?: string;
  pottingDueDate?: string;
  placement?: {
    quantity: number;
    potSize?: string;
    ageYear?: number;
    placementType?: string;
    trayCount?: number;
    bedZoneId: number;
    startPosition?: number;
    endPosition?: number;
  };
  worker?: string;
  memo?: string;
}

export interface InboundRecordUpdatePayload {
  inboundDate: string;
  estimatedQuantity?: number;
  tempLocation?: string;
  pottingDueDate?: string;
  worker?: string;
  memo?: string;
}

export interface InboundPottingPayload {
  idempotencyKey: string;
  pottingDate: string;
  results: Array<{
    bedZoneId: number;
    quantity: number;
    potSize?: string;
    ageYear?: number;
    placementType?: string;
    trayCount?: number;
    splitPlacementAllowed: boolean;
    startPosition: number;
    endPosition: number;
    memo?: string;
  }>;
  worker?: string;
  memo?: string;
}

export interface Material {
  id: number;
  code: string;
  category: "농약" | "비료" | "자재";
  name: string;
  manufacturer: string;
  specification: string;
  stockQuantity: string;
  storageLocation: string;
  usage: string;
  status: InventoryStatus;
  registeredAt: string;
  updatedAt: string;
}
