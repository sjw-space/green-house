import assert from "node:assert/strict";
import test from "node:test";
import {
  rowForSheet,
  sheetRowsLabel,
  sheetsOf,
} from "../src/features/sales/lib/auctionSheet.ts";

const at = (documentId, page, row) => ({ documentId, page, row });
const printed = (resultId, sheet, date = "2026-10-07") => ({
  row: { resultId, sheet },
  date,
});

test("each sheet is listed once and opens at the page of its first row", () => {
  assert.deepEqual(
    sheetsOf([
      { resultId: 1, sheet: at("a", 2, 3) },
      { resultId: 2, sheet: at("a", 1, 1) },
      { resultId: 3, sheet: at("b", 1, 4) },
    ]),
    [
      { documentId: "a", resultId: 1, page: 2 },
      { documentId: "b", resultId: 3, page: 1 },
    ],
  );
});

test("rows added by hand have no sheet", () => {
  assert.deepEqual(
    sheetsOf([{ resultId: 1, sheet: null }, { resultId: 2 }]),
    [],
  );
});

test("rows are named by page, in order and without repeats", () => {
  assert.equal(
    sheetRowsLabel([
      at("a", 2, 1),
      at("a", 1, 10),
      at("a", 1, 9),
      at("a", 1, 9),
      null,
    ]),
    "1쪽 9·10행, 2쪽 1행",
  );
  assert.equal(sheetRowsLabel([at("a", 1, 7), at("b", 1, 2)], "b"), "1쪽 2행");
  assert.equal(sheetRowsLabel([undefined]), "");
});

test("the sheet of the pressed row wins over checked and linked rows", () => {
  const pressed = printed(1, at("pressed", 1, 1));
  const picked = [printed(2, at("picked", 1, 1))];
  const linked = [printed(3, at("linked", 1, 1))];
  const rest = { listed: [], from: "2026-10-01" };
  assert.equal(rowForSheet({ pressed, picked, linked, ...rest }), pressed);
  assert.equal(rowForSheet({ picked, linked, ...rest }), picked[0]);
  assert.equal(rowForSheet({ picked: [], linked, ...rest }), linked[0]);
});

test("a row without a sheet is passed over", () => {
  const linked = [printed(3, at("linked", 1, 1))];
  assert.equal(
    rowForSheet({
      pressed: printed(1, null),
      picked: [],
      linked,
      listed: [],
      from: "",
    }),
    linked[0],
  );
});

test("with nothing chosen it shows the first auction from the shipment on", () => {
  const listed = [
    printed(1, at("before", 1, 1), "2026-09-30"),
    printed(2, null, "2026-10-01"),
    printed(3, at("after", 1, 1), "2026-10-03"),
    printed(4, at("later", 1, 1), "2026-10-07"),
  ];
  const none = { picked: [], linked: [], listed };
  assert.equal(rowForSheet({ ...none, from: "2026-10-01" }), listed[2]);
  assert.equal(rowForSheet({ ...none, from: "2026-11-01" }), listed[3]);
  assert.equal(
    rowForSheet({ picked: [], linked: [], listed: [], from: "" }),
    undefined,
  );
});
