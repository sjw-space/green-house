import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createProgressReporter } from "../src/progress.js";

test("summary relay bounds in-flight work, coalesces updates and uses only the scoped token", async () => {
  const received: string[] = [];
  let first!: () => void;
  let second!: () => void;
  const firstSeen = new Promise<void>((resolve) => {
    first = resolve;
  });
  const secondSeen = new Promise<void>((resolve) => {
    second = resolve;
  });
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  const server = createServer(async (request, response) => {
    assert.equal(request.url, "/internal/ai/tools/progress");
    assert.equal(request.headers.authorization, "Bearer scoped-token");
    let body = "";
    for await (const part of request) body += part;
    received.push(JSON.parse(body).summary);
    if (received.length === 1) {
      first();
      await released;
    } else second();
    response.writeHead(200).end("{}");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const reporter = createProgressReporter(
    `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    "scoped-token",
  );
  try {
    reporter.report("첫 요약");
    await firstSeen;
    for (let index = 0; index < 1000; index++) reporter.report(`요약 ${index}`);
    assert.deepEqual(received, ["첫 요약"]);
    release();
    await secondSeen;
    assert.deepEqual(received, ["첫 요약", "요약 999"]);
  } finally {
    release();
    reporter.close();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("summary delivery failure never rejects the model progress callback", async () => {
  const reporter = createProgressReporter("http://127.0.0.1:1", "scoped-token");
  assert.doesNotThrow(() => reporter.report("요약"));
  reporter.close();
  assert.doesNotThrow(() => reporter.report("종료 후 무시"));
});

test("steps are delivered in order and are not replaced by later summaries", async () => {
  const received: unknown[] = [];
  let done!: () => void;
  const all = new Promise<void>((resolve) => (done = resolve));
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const part of request) body += part;
    received.push(JSON.parse(body));
    response.writeHead(200).end("{}");
    if (received.length === 4) done();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const reporter = createProgressReporter(
    `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    "scoped-token",
  );
  try {
    reporter.step("FIRST_READ_DONE", ["a", "b"]);
    reporter.report("이전 요약");
    reporter.report("요약");
    reporter.step("REREAD_STARTED", ["b"]);
    reporter.step("REREAD_DONE", ["b"]);
    await all;
    assert.deepEqual(received, [
      { step: "FIRST_READ_DONE", photoIds: ["a", "b"] },
      { step: "REREAD_STARTED", photoIds: ["b"] },
      { step: "REREAD_DONE", photoIds: ["b"] },
      { summary: "요약" },
    ]);
  } finally {
    reporter.close();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
