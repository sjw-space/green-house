import assert from "node:assert/strict";
import test from "node:test";
import {
  pendingPhotoDocuments,
  runPhotoExtractionBatches,
} from "../src/features/sales/lib/photoExtractionBatches.ts";

test("documents are extracted in list order, at most five per turn, without parallel turns", async () => {
  const targets = Array.from({ length: 26 }, (_, i) => `photo-${i}`);
  const calls = [];
  let active = 0;
  await runPhotoExtractionBatches(
    targets,
    new AbortController().signal,
    async (batch, index, total) => {
      assert.equal(++active, 1);
      calls.push({ batch, index, total });
      await new Promise(setImmediate);
      active--;
    },
  );
  assert.deepEqual(
    calls.map(({ batch }) => batch.length),
    [5, 5, 5, 5, 5, 1],
  );
  assert.deepEqual(
    calls.flatMap(({ batch }) => batch),
    targets,
  );
  assert.deepEqual(
    calls.map(({ index, total }) => [index, total]),
    [1, 2, 3, 4, 5, 6].map((index) => [index, 6]),
  );
});

test("stopping after a completed turn leaves later documents unrequested", async () => {
  const controller = new AbortController();
  const calls = [];
  await runPhotoExtractionBatches(
    Array.from({ length: 16 }, (_, i) => i),
    controller.signal,
    async (batch) => {
      calls.push(batch);
      controller.abort();
    },
  );
  assert.deepEqual(calls, [Array.from({ length: 5 }, (_, i) => i)]);
  await runPhotoExtractionBatches([1], controller.signal, async () =>
    assert.fail("Already stopped"),
  );
});

test("a failed turn preserves earlier results and does not submit the remaining queue", async () => {
  const completed = [],
    started = [];
  const failure = new Error("Provider failed");
  await assert.rejects(
    runPhotoExtractionBatches(
      Array.from({ length: 26 }, (_, i) => i),
      new AbortController().signal,
      async (batch, index) => {
        started.push(index);
        if (index === 2) throw failure;
        completed.push(...batch);
      },
    ),
    (error) => error === failure,
  );
  assert.deepEqual(started, [1, 2]);
  assert.deepEqual(
    completed,
    Array.from({ length: 5 }, (_, i) => i),
  );
});

test("automatic input only reads pending document drafts, preserving completed and unresolved saves", async () => {
  const { pendingPhotoDocuments } =
    await import("../src/features/sales/lib/photoExtractionBatches.ts");
  const draft = {
    parentId: "original",
    read: "waiting",
    save: "draft",
    pendingPayload: null,
  };
  const entries = [
    { ...draft, id: "original", parentId: null },
    { ...draft, id: "first" },
    { ...draft, id: "complete", read: "ready" },
    { ...draft, id: "retry", read: "failed" },
    { ...draft, id: "saved", save: "saved" },
    { ...draft, id: "uncertain", pendingPayload: {} },
  ];
  assert.deepEqual(
    pendingPhotoDocuments(entries).map((e) => e.id),
    ["first", "retry"],
  );
});

test("an expired conversation is replaced once and the same batch is read again", async () => {
  const { withRenewedPhotoSession } =
    await import("../src/features/sales/lib/photoExtractionBatches.ts");
  const calls = [];
  const result = await withRenewedPhotoSession(
    "old",
    async () => "new",
    async (sessionId) => {
      calls.push(sessionId);
      if (sessionId === "old")
        throw Object.assign(new Error("expired"), {
          code: "AI_SESSION_EXPIRED",
        });
      return "read";
    },
  );
  assert.equal(result, "read");
  assert.deepEqual(calls, ["old", "new"]);
});

test("other failures and a second expiry are not retried", async () => {
  const { withRenewedPhotoSession } =
    await import("../src/features/sales/lib/photoExtractionBatches.ts");
  let renewals = 0;
  const busy = Object.assign(new Error("busy"), { code: "AI_BUSY" });
  await assert.rejects(
    withRenewedPhotoSession(
      "old",
      async () => {
        renewals++;
        return "new";
      },
      async () => {
        throw busy;
      },
    ),
    busy,
  );
  assert.equal(renewals, 0);

  const expired = Object.assign(new Error("expired"), {
    code: "AI_SESSION_EXPIRED",
  });
  let reads = 0;
  await assert.rejects(
    withRenewedPhotoSession(
      "old",
      async () => "new",
      async () => {
        reads++;
        throw expired;
      },
    ),
    expired,
  );
  assert.equal(reads, 2);
});

test("only the session-expired code counts as a dropped conversation", async () => {
  const { isExpiredPhotoSession } =
    await import("../src/features/sales/lib/photoExtractionBatches.ts");
  assert.equal(isExpiredPhotoSession({ code: "AI_SESSION_EXPIRED" }), true);
  assert.equal(isExpiredPhotoSession({ code: "AI_CANCELLED" }), false);
  assert.equal(isExpiredPhotoSession(new Error("x")), false);
  assert.equal(isExpiredPhotoSession(null), false);
});

test("bulk reading skips documents the person already typed into", () => {
  const entry = (id, read, extra = {}) => ({
    id,
    parentId: "photo",
    read,
    save: "draft",
    pendingPayload: null,
    ...extra,
  });
  const entries = [
    entry("new", "waiting"),
    entry("typed", "failed"),
    entry("read", "ready"),
    entry("saved", "waiting", { save: "saved" }),
  ];
  assert.deepEqual(
    pendingPhotoDocuments(entries, (item) => item.id === "typed").map(
      (item) => item.id,
    ),
    ["new"],
  );
});
