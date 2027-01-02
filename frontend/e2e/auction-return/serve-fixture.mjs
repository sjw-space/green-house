import http from "node:http";
import {
  mkdtempSync,
  symlinkSync,
  copyFileSync,
  cpSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const app = mkdtempSync(resolve(tmpdir(), "auction-return-ui-"));
cpSync(resolve(frontend, "src"), resolve(app, "src"), { recursive: true });
for (const name of ["public", "node_modules"])
  symlinkSync(resolve(frontend, name), resolve(app, name));
for (const name of [
  "package.json",
  "tsconfig.json",
  "next.config.ts",
  "postcss.config.mjs",
])
  copyFileSync(resolve(frontend, name), resolve(app, name));
const lot = {
  id: 42,
  shipmentDate: "2026-10-01",
  auctionMarket: "테스트 경매장",
  itemName: "호접란",
  varietyName: "반환 테스트 품종",
  shipmentGrade: "A",
  boxes: 1,
  shippedQuantity: 30,
  soldQuantity: 0,
  waitingQuantity: 30,
  returnedQuantity: 0,
  returnConfirmableQuantity: 30,
  returnConfirmedDate: null,
  stage: "REAUCTION_WAITING",
  openReviews: [],
  availableActions: ["DECIDE_FOLLOW_UP"],
  latestAuctionDate: "2026-10-07",
  failedCount: 1,
  totalAmount: 0,
  inspectionStatus: "NORMAL",
  memo: null,
  quantityAdjustmentAllowed: false,
  followUpAttemptId: 420,
  attempts: [
    {
      id: 420,
      auctionDate: "2026-10-07",
      attemptNo: 1,
      attemptStatus: "FAILED",
      failedReason: "유찰",
      memo: null,
      resultLines: [{ id: 421, quantity: 30, unitPrice: 0, amount: 0 }],
    },
  ],
  statusHistory: [],
};
const zone = {
  id: 6,
  physicalBedId: 2,
  physicalBedNumber: 1,
  houseId: 1,
  houseNumber: 1,
  name: "반환 구역",
  side: "LEFT",
  zoneType: "NORMAL",
  sortOrder: 1,
  active: true,
  memo: null,
  orchidGroups: [],
};
const bed = {
  id: 2,
  houseId: 1,
  houseNumber: 1,
  number: 1,
  displayOrder: 1,
  lengthCm: 100,
  widthCm: 100,
  wireCount: 1,
  supportIntervalCm: 10,
  positionUnitCount: 10,
  positionUnitLabel: "칸",
  memo: null,
  bedZones: [zone],
};
// The plan of beds: an empty zone beside one with a group, and a bed of another house.
const managedBeds = [
  {
    ...bed,
    bedZones: [
      zone,
      {
        ...zone,
        id: 16,
        name: "보정 구역",
        side: "RIGHT",
        sortOrder: 2,
        orchidGroups: [
          {
            id: 99,
            bedZoneId: 16,
            varietyId: 9,
            varietyName: "반환 테스트 품종",
            genus: "호접란",
            quantity: 100,
            status: "정상",
            statusCategory: "NORMAL",
            color: null,
            potSize: '3"',
            potSizeCode: "3",
            ageYear: 1,
            placementType: null,
            trayCount: null,
            startPosition: 0,
            endPosition: 3,
            sortOrder: 0,
            houseId: 1,
            houseNumber: 1,
            physicalBedNumber: 1,
            bedZoneName: "보정 구역",
            memo: null,
          },
        ],
      },
    ],
  },
  ...[3, 4, 5].map((id) => ({
    ...bed,
    id,
    houseId: 2,
    houseNumber: 2,
    number: id - 2,
    bedZones: [
      {
        ...zone,
        id: id * 10,
        physicalBedId: id,
        physicalBedNumber: id - 2,
        houseId: 2,
        houseNumber: 2,
        name: "둘째 동 구역",
      },
    ],
  })),
];
let auctionDocumentSeed = false;
let lotOverride = {};
// How many lots the list shows before lot 42, and the list and position requests it answered.
let lotsBefore = 0;
let lotListReads = [];
let summary,
  arrivals,
  calls,
  receipts,
  fail,
  rejectCancel,
  cashEvents,
  allocationEvents;
function reset() {
  lotOverride = {};
  lotsBefore = 0;
  lotListReads = [];
  auctionDocumentSeed = false;
  summary = {
    lotId: 42,
    decisionId: null,
    method: null,
    decidedQuantity: null,
    pendingQuantity: 30,
    disposedQuantity: 0,
    inferredReturnQuantity: 0,
    decisionChangeAllowed: true,
    arrivalAllowed: false,
    availableMethods: ["REAUCTION", "FARM_RETURN", "AUCTION_DISPOSAL"],
  };
  arrivals = [];
  calls = [];
  cashEvents = [];
  allocationEvents = [];
  receipts = new Map();
  fail = false;
  rejectCancel = false;
}
reset();
const pageOf = (rows, page = 0) => ({
  content: rows.slice(page * 10, (page + 1) * 10),
  page,
  size: 10,
  totalElements: rows.length,
  totalPages: Math.ceil(rows.length / 10),
});
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:14100");
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const body = chunks.length
    ? JSON.parse(Buffer.concat(chunks).toString())
    : {};
  function send(data, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ data, message: null }));
  }
  if (url.pathname === "/__control") {
    if (body.reset) reset();
    if (body.lotOverride) lotOverride = body.lotOverride;
    if (body.lotsBefore != null) lotsBefore = body.lotsBefore;
    if (body.auctionDocumentSeed) auctionDocumentSeed = true;
    if (body.allocationSeed)
      cashEvents = [
        {
          id: 101,
          partnerId: 7,
          eventType: "PAYMENT_RECEIVED",
          eventDate: "2026-10-08",
          amount: 1500,
          unappliedAmount: 1500,
          status: "UNAPPLIED",
          targetType: "NONE",
          targetId: null,
        },
        {
          id: 102,
          partnerId: 7,
          eventType: "PAYMENT_RECEIVED",
          eventDate: "2026-10-08",
          amount: 500,
          unappliedAmount: 500,
          status: "UNAPPLIED",
          targetType: "NONE",
          targetId: null,
        },
      ];
    if (body.loseNextResponse) fail = true;
    if (body.rejectCancel != null) rejectCancel = body.rejectCancel;
    return send({ calls, lotListReads });
  }
  if (url.pathname === "/api/auth/context")
    return send({ businessDate: "2026-10-08", timeZone: "Asia/Seoul" });
  if (url.pathname === "/api/auth/me")
    return send({ username: "UI 테스트", role: "ADMIN" });
  const partner = {
    id: 7,
    name: "수납 테스트 거래처",
    partnerType: "WHOLESALE",
    active: true,
  };
  const partnerDetails = {
    ...partner,
    alias: null,
    ownerName: null,
    phone: null,
    address: null,
    memo: null,
    creditBalance: 0,
    receivableBalance: 0,
  };
  const slips = [11, 13].map((id) => ({
    id,

    salesType: id === 11 ? "DIRECT" : "AUCTION",
    saleDate: "2026-10-01",
    partner: partnerDetails,
    totalAmount: 1000,
    paidAmount: allocationEvents
      .filter(
        (e) =>
          e.targetId === id &&
          e.targetType === "SALES_SLIP" &&
          e.status === "CONFIRMED",
      )
      .reduce((sum, e) => sum + e.amount, 0),
    remainingAmount:
      1000 -
      allocationEvents
        .filter(
          (e) =>
            e.targetId === id &&
            e.targetType === "SALES_SLIP" &&
            e.status === "CONFIRMED",
        )
        .reduce((sum, e) => sum + e.amount, 0),
    salesStatus: id === 13 && auctionDocumentSeed ? "출하 완료" : "작성중",
    paymentStatus:
      allocationEvents
        .filter(
          (e) =>
            e.targetId === id &&
            e.targetType === "SALES_SLIP" &&
            e.status === "CONFIRMED",
        )
        .reduce((sum, e) => sum + e.amount, 0) >= 1000
        ? "입금 완료"
        : "미입금",
    auctionMarket: id === 13 ? lot.auctionMarket : null,
    auctionShipmentId: id === 13 ? 8 : null,
    items:
      id === 13 && auctionDocumentSeed
        ? [
            {
              id: 131,
              auctionShipmentLotId: 42,
              itemName: "호접란",
              genus: null,
              spec: "A",
              quantity: 30,
              unit: 15,
              boxes: 2,
              unitPrice: 0,
              amount: 0,
              memo: null,
              allocations: [],
              auctionLot: {
                stage: lot.stage,
                soldQuantity: 0,
                waitingQuantity: 30,
                returnedQuantity: 0,
              },
            },
          ]
        : [],
    memo: null,
    paymentMethod: null,
    expectedPaymentDate: null,
    financialReviewRequired: false,
    availableActions: [],
  }));
  const proceeds = {
    id: 12,
    auctionHouseId: 7,
    auctionHouseName: lot.auctionMarket,
    sourceReference: "대금 자료 TEST-12",
    reportedGrossAmount: 1000,
    receivableAmount: 900,
    paidAmount: 0,
    remainingAmount: 900,
    matchingConfirmed: true,
    reviewRequired: false,
    paymentAllowed: true,
    resultIds: [1],
    resultDetails: [
      {
        id: 1,
        auctionHouseId: 7,
        lotId: 42,
        auctionDate: "2026-10-07",
        shipmentDate: lot.shipmentDate,
        shipmentGrade: "A",
        varietyName: lot.varietyName,
        quantity: 10,
        unitPrice: 100,
        amount: 1000,
      },
    ],
  };
  if (url.pathname === "/api/business-partners/page")
    return send(pageOf([partnerDetails]));
  if (url.pathname === "/api/business-partners/7/settlement-settings")
    return send({
      partnerId: 7,
      id: 1,
      settlementUnit: "SALES_SLIP",
      paymentDelayDays: 0,
      paymentDayMode: "CALENDAR_DAY",
      amountTolerance: 0,
      autoMatchEnabled: false,
      autoSettleEnabled: false,
      allowPrepayment: false,
      creditAutoApplyEnabled: false,
      depositorAliases: [],
      ruleJson: null,
      capabilities: {
        executableUnits: [],
        autoMatching: false,
        autoSettlement: false,
        creditAutoApply: false,
        prepayment: false,
        ruleExecution: false,
      },
      memo: null,
    });
  if (/^\/api\/sales-slips\/\d+\/source-photo\/info$/.test(url.pathname))
    return send(null);
  if (url.pathname === "/api/sales-slips/page") return send(pageOf(slips));
  if (/^\/api\/sales-slips\/(11|13)$/.test(url.pathname))
    return send(
      slips.find((slip) => slip.id === Number(url.pathname.split("/").at(-1))),
    );
  if (/^\/api\/sales-slips\/(11|13)\/position$/.test(url.pathname))
    return send({
      position: slips.findIndex(
        (slip) => slip.id === Number(url.pathname.split("/").at(-2)),
      ),
    });
  if (url.pathname === "/api/auction-proceeds/page")
    return send(pageOf([proceeds]));
  if (url.pathname === "/api/auction-proceeds/12") return send(proceeds);
  if (url.pathname === "/api/business-partners/options") {
    const auctionPartner = {
      id: 8,
      name: "경매 선택지",
      partnerType: "AUCTION_HOUSE",
      active: true,
    };
    const type = url.searchParams.get("auctionHouse");
    return send(
      pageOf(
        type === "true"
          ? [auctionPartner]
          : type === "false"
            ? [partner]
            : [partner, auctionPartner],
      ),
    );
  }
  if (url.pathname === "/api/business-partners/8/option")
    return send({
      id: 8,
      name: "경매 선택지",
      partnerType: "AUCTION_HOUSE",
      active: true,
    });
  if (url.pathname === "/api/business-partners/7/option") return send(partner);
  if (url.pathname === "/api/business-partners/7/balance-summary")
    return send({
      partnerId: 7,
      partnerName: partner.name,
      creditBalance: 0,
      receivableBalance: 0,
      unappliedPaymentAmount: cashEvents
        .filter(
          (e) => e.eventType === "PAYMENT_RECEIVED" && e.status !== "CANCELLED",
        )
        .reduce((sum, e) => sum + e.unappliedAmount, 0),
    });

  function receiptResponse(event) {
    return {
      id: event.id,
      partnerId: 7,
      paymentDate: event.eventDate,
      amount: event.amount,
      availableAmount: event.unappliedAmount,
      status: event.status,
      originalTargetType: event.targetType,
      originalTargetId: event.targetId,
      allocationAllowed:
        event.status !== "CANCELLED" && event.unappliedAmount > 0,
      correctionAllowed:
        event.status !== "CANCELLED" && event.unappliedAmount < event.amount,
      reviewRequired: false,
      depositorName: null,
      memo: null,
    };
  }
  if (url.pathname === "/api/payment-allocation-metadata")
    return send({
      targetTypes:
        url.searchParams.get("partnerId") === "7"
          ? ["SALES_SLIP"]
          : ["SALES_SLIP", "AUCTION_PROCEEDS"],
    });
  if (
    req.method === "GET" &&
    url.pathname === "/api/business-partners/7/payment-receipts"
  )
    return send(
      pageOf(
        cashEvents
          .filter((e) => e.eventType === "PAYMENT_RECEIVED")
          .map(receiptResponse),
        Number(url.searchParams.get("page") ?? 0),
      ),
    );
  if (
    req.method === "GET" &&
    /^\/api\/business-partners\/7\/payment-receipts\/\d+$/.test(url.pathname)
  )
    return send(
      receiptResponse(
        cashEvents.find((e) => e.id === Number(url.pathname.split("/").at(-1))),
      ),
    );
  if (req.method === "GET" && url.pathname.endsWith("/allocations")) {
    const id = Number(url.pathname.split("/").at(-2));
    return send(
      pageOf(
        allocationEvents.filter((e) => e.receiptId === id),
        Number(url.searchParams.get("page") ?? 0),
      ),
    );
  }
  if (
    req.method === "GET" &&
    url.pathname === "/api/business-partners/7/payment-allocation-targets"
  ) {
    const type = url.searchParams.get("targetType");
    return send(
      pageOf(
        [11, 12]
          .map((id) => {
            const paid = allocationEvents
              .filter(
                (e) =>
                  e.targetId === id &&
                  e.targetType === type &&
                  e.status === "CONFIRMED",
              )
              .reduce((total, e) => total + e.amount, 0);
            return {
              id,
              targetType: type,
              sourceReference: `전표-${id}`,
              receivableAmount: 1000,
              paidAmount: paid,
              availableAmount: 1000 - paid,
              allocationAllowed: paid < 1000,
              correctionAllowed: true,
              reviewRequired: false,
            };
          })
          .filter((e) =>
            e.sourceReference.includes(url.searchParams.get("keyword") ?? ""),
          ),
        Number(url.searchParams.get("page") ?? 0),
      ),
    );
  }
  if (
    req.method === "POST" &&
    [
      "/api/business-partners/7/payment-allocations",
      "/api/business-partners/7/payment-allocation-corrections",
    ].includes(url.pathname)
  ) {
    calls.push({ path: url.pathname, body });
    if (receipts.has(body.idempotencyKey))
      return send(receipts.get(body.idempotencyKey));
    const canceled = [];
    for (const id of body.cancellationIds ?? []) {
      const event = allocationEvents.find((e) => e.id === id);
      event.status = "CANCELLED";
      event.cancellationAllowed = false;
      cashEvents.find((e) => e.id === event.receiptId).unappliedAmount +=
        event.amount;
      canceled.push(1000 + id);
    }
    const added = body.allocations.map((line) => {
      const event = {
        ...line,
        id: allocationEvents.length + 1,
        allocationDate: body.allocationDate ?? body.correctionDate,
        status: "CONFIRMED",
        cancellationAllowed: true,
      };
      allocationEvents.push(event);
      cashEvents.find((e) => e.id === line.receiptId).unappliedAmount -=
        line.amount;
      return event.id;
    });
    for (const event of cashEvents)
      if (event.eventType === "PAYMENT_RECEIVED")
        event.status =
          event.unappliedAmount === 0
            ? "FULLY_APPLIED"
            : event.unappliedAmount === event.amount
              ? "UNAPPLIED"
              : "PARTIALLY_APPLIED";
    const result = { allocationIds: added, cancellationIds: canceled };
    receipts.set(body.idempotencyKey, structuredClone(result));
    if (fail) {
      fail = false;
      req.socket.destroy();
      return;
    }
    return send(result);
  }
  if (
    /^\/api\/payment-targets\/(SALES_SLIP|AUCTION_PROCEEDS)\/\d+\/history$/.test(
      url.pathname,
    )
  ) {
    const parts = url.pathname.split("/");
    return send(
      pageOf(
        allocationEvents
          .filter(
            (e) => e.targetType === parts[3] && e.targetId === Number(parts[4]),
          )
          .reverse()
          .map((e) => ({
            ...e,
            eventDate: e.allocationDate,
            eventType: "PAYMENT_ALLOCATED",
            parentEventId: e.receiptId,
            paymentMethod: cashEvents.find((c) => c.id === e.receiptId)
              ?.paymentMethod,
          })),
        Number(url.searchParams.get("page") ?? 0),
      ),
    );
  }
  if (url.pathname === "/api/partner-payment-events/page")
    return send(
      pageOf(
        [...cashEvents].reverse(),
        Number(url.searchParams.get("page") ?? 0),
      ),
    );
  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/business-partners/7/payment-receipts")
  ) {
    calls.push({ path: url.pathname, body });
    if (receipts.has(body.idempotencyKey))
      return send(receipts.get(body.idempotencyKey));
    let result;
    if (url.pathname.endsWith("/cancel")) {
      const original = cashEvents.find(
        (e) => e.id === Number(url.pathname.split("/").at(-2)),
      );
      original.status = "CANCELLED";
      original.unappliedAmount = 0;
      original.unassignedCancellationAllowed = false;
      result = {
        ...original,
        id: cashEvents.length + 1,
        eventType: "ADJUSTMENT",
        status: "CONFIRMED",
        parentEventId: original.id,
        eventDate: body.correctionDate,
        memo: body.reason,
      };
    } else {
      result = {
        id: cashEvents.length + 1,
        partnerId: 7,
        partnerName: partner.name,
        eventType: "PAYMENT_RECEIVED",
        eventDate: body.paymentDate,
        amount: body.amount,
        unappliedAmount: body.amount,
        targetType: "NONE",
        targetId: null,
        parentEventId: null,
        paymentMethod: body.paymentMethod,
        depositorName: body.depositorName,
        description: "대상 미지정 수납",
        status: "UNAPPLIED",
        memo: body.memo,
        createdBy: "UI 테스트",
        unassignedCancellationAllowed: true,
      };
    }
    cashEvents.push(result);
    receipts.set(body.idempotencyKey, structuredClone(result));
    if (fail) {
      fail = false;
      req.socket.destroy();
      return;
    }
    return send(result);
  }
  if (url.pathname === "/api/auction-lots" && req.method === "GET") {
    if (!lotsBefore) return send(pageOf([lot]));
    lotListReads.push(url.pathname + url.search);
    const other = (id) => ({ ...lot, id, varietyName: `다른 품종 ${id}` });
    const rows = [
      ...Array.from({ length: lotsBefore }, (_, index) => other(1000 + index)),
      lot,
      ...Array.from({ length: 30 }, (_, index) => other(2000 + index)),
    ];
    const page = Number(url.searchParams.get("page"));
    const size = Number(url.searchParams.get("size"));
    return send({
      content: rows.slice(page * size, (page + 1) * size),
      page,
      size,
      totalElements: rows.length,
      totalPages: Math.ceil(rows.length / size),
    });
  }
  if (url.pathname === "/api/auction-lots/42/position") {
    lotListReads.push(url.pathname);
    return send({ position: lotsBefore });
  }
  if (url.pathname === "/api/auction-tracking/summary")
    return send({
      lotCount: 1,
      shippedQuantity: 30,
      soldQuantity: 0,
      waitingQuantity: summary.pendingQuantity,
      returnedQuantity: arrivals
        .filter((a) => !a.canceledAt)
        .reduce((n, a) => n + a.quantity, 0),
      reviewRequiredCount: 0,
      totalAmount: 0,
    });
  if (url.pathname === "/api/auction-lots/42/sources")
    return send({ slipId: null, auctionHouseId: 7, attempts: [] });
  if (url.pathname === "/api/auction-lots/42")
    return send({
      ...lot,
      waitingQuantity: summary.pendingQuantity,
      ...lotOverride,
    });
  if (lotsBefore && /^\/api\/auction-lots\/\d+$/.test(url.pathname)) {
    const id = Number(url.pathname.split("/").at(-1));
    return send({ ...lot, id, varietyName: `다른 품종 ${id}` });
  }
  if (url.pathname === "/api/work-operations") return send(pageOf([], 0));
  if (url.pathname === "/api/work-operations/calendar") return send([]);
  if (url.pathname === "/api/houses")
    return send([
      {
        id: 1,
        number: 1,
        name: "반환 테스트 농장",
        memo: null,
        physicalBeds: [bed],
      },
    ]);
  if (url.pathname === "/api/varieties/slip-names") return send([]);
  if (url.pathname === "/api/varieties/genera")
    return send({
      genera: ["호접란"],
      varieties: [{ id: 9, genus: "호접란", name: "반환 테스트 품종" }],
      slipVarieties: [{ id: 40, genus: "호접란", name: "호접란" }],
    });
  if (url.pathname === "/api/farm-status/orchid-management/bed-order")
    return send(
      managedBeds.map(({ id, houseId, houseNumber, number }) => ({
        id,
        houseId,
        houseNumber,
        number,
      })),
    );
  if (url.pathname === "/api/farm-status/orchid-management")
    return send({
      startBedId: bed.id,
      bedCount: 3,
      beds: managedBeds,
      hasPrevious: false,
      hasNext: false,
      summary: { orchidGroupCount: 0, totalQuantity: 0, warningCount: 0 },
    });
  if (url.pathname === "/api/farm-status/map")
    return send({
      houses: [
        {
          houseId: 1,
          houseNumber: 1,
          houseName: "1동",
          orchidGroupCount: 0,
          warningCount: 0,
          repotDueCount: 0,
          latestWorkDate: null,
          physicalBeds: [bed],
        },
      ],
      orchidGroups: [],
    });
  if (url.pathname === "/api/farm-status/zoom")
    return send({
      level: "HOUSE",
      houseId: 1,
      houseNumber: 1,
      physicalBeds: [bed],
      bedZones: [zone],
    });
  if (url.pathname === "/api/farm-status/orchid-groups")
    return send({
      targetType: url.searchParams.get("targetType"),
      targetId: Number(url.searchParams.get("targetId")),
      targetName: "1동",
      items: [],
    });
  if (url.pathname === "/api/auction-lots/42/follow-up" && req.method === "GET")
    return send(summary);
  if (url.pathname === "/api/auction-lots/42/arrivals" && req.method === "GET")
    return send(pageOf(arrivals, Number(url.searchParams.get("page") ?? 0)));
  if (
    req.method === "POST" &&
    url.pathname.startsWith("/api/auction-lots/42/")
  ) {
    calls.push({ path: url.pathname, body });
    if (receipts.has(body.idempotencyKey))
      return send(receipts.get(body.idempotencyKey));
    let arrival = null;
    if (url.pathname.endsWith("/follow-up")) {
      summary = {
        ...summary,
        decisionId: 1,
        method: body.method,
        decidedQuantity: 30,
        arrivalAllowed: body.method === "FARM_RETURN",
        ...(body.method === "AUCTION_DISPOSAL"
          ? {
              pendingQuantity: 0,
              disposedQuantity: 30,
              decisionChangeAllowed: false,
              availableMethods: [],
            }
          : {}),
      };
      if (body.method !== "REAUCTION" && lotOverride.openReviews)
        lotOverride = { ...lotOverride, openReviews: [] };
    } else if (url.pathname.endsWith("/arrivals")) {
      arrival = {
        id: 1,
        lotId: 42,
        decisionId: 1,
        quantity: body.recordOnly ? body.quantity : body.details.quantity,
        arrivalDate: body.arrivalDate,
        worker: "UI 테스트",
        orchidGroupId: body.recordOnly ? null : 901,
        creationMutationId: body.recordOnly ? null : 902,
        recordOnly: !!body.recordOnly,
        createdAt: "2026-10-08T00:00:00",
        canceledAt: null,
        cancellationMutationId: null,
        cancellationReason: null,
        cancellationAllowed: true,
      };
      arrivals = [arrival];
      summary = {
        ...summary,
        pendingQuantity: 30 - arrival.quantity,
        decisionChangeAllowed: false,
        availableMethods: [],
      };
    } else if (url.pathname.endsWith("/cancel")) {
      if (rejectCancel) {
        res.writeHead(409, { "Content-Type": "application/json" });
        return res.end(
          JSON.stringify({
            error: {
              code: "AUCTION_ARRIVAL_COMPENSATION_BLOCKED",
              message: "후속 사용을 먼저 정정하세요.",
              details: [],
            },
          }),
        );
      }
      arrival = {
        ...arrivals[0],
        canceledAt: "2026-10-08T01:00:00",
        cancellationMutationId: arrivals[0].recordOnly ? null : 903,
        cancellationReason: body.reason,
        cancellationAllowed: false,
      };
      arrivals = [arrival];
      summary = {
        ...summary,
        pendingQuantity: 30,
        decisionChangeAllowed: true,
        availableMethods: ["REAUCTION", "FARM_RETURN", "AUCTION_DISPOSAL"],
      };
    }
    const result = structuredClone({ followUp: summary, arrival });
    receipts.set(body.idempotencyKey, result);
    if (fail) {
      fail = false;
      return req.socket.destroy();
    }
    return send(result);
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      error: {
        code: "FIXTURE_ROUTE_MISSING",
        message: url.pathname,
        details: [],
      },
    }),
  );
});
server.listen(14100, "127.0.0.1");
const next = spawn(
  process.execPath,
  [
    resolve(frontend, "node_modules/next/dist/bin/next"),
    "dev",
    app,
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    "13100",
  ],
  {
    cwd: app,
    stdio: "inherit",
    env: {
      ...process.env,
      BACKEND_API_URL: "http://127.0.0.1:14100/api",
      NEXT_PUBLIC_API_BASE_URL: "/api",
      DEMO_MODE: "false",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
function stop() {
  next.kill("SIGTERM");
  server.close();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
next.on("exit", (code) => {
  server.close();
  rmSync(app, { recursive: true, force: true });
  process.exit(code ?? 0);
});
