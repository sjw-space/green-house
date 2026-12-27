export type ProgressStep =
  "FIRST_READ_DONE" | "REREAD_STARTED" | "REREAD_DONE" | "REREAD_FAILED";

/** Best-effort delivery, one request at a time. Steps keep their order; only the latest summary waits. */
export function createProgressReporter(baseUrl: string, token: string) {
  const controller = new AbortController();
  const steps: { step: ProgressStep; photoIds: string[] }[] = [];
  let pending: string | undefined;
  let sending = false;
  let previous = "";
  async function drain() {
    sending = true;
    try {
      while ((steps.length || pending) && !controller.signal.aborted) {
        const body = steps.shift() ?? { summary: pending };
        if ("summary" in body) pending = undefined;
        try {
          await fetch(new URL("/internal/ai/tools/progress", baseUrl), {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(2000),
            ]),
          }).then(async (response) => {
            await response.body?.cancel();
          });
        } catch {
          /* Progress transport must never fail or delay extraction. */
        }
      }
    } finally {
      sending = false;
    }
  }
  return {
    report(text: string) {
      const summary = text.trim().slice(0, 2000);
      if (!summary || summary === previous || controller.signal.aborted) return;
      previous = summary;
      pending = summary;
      if (!sending) void drain();
    },
    step(step: ProgressStep, photoIds: string[]) {
      if (controller.signal.aborted || steps.length >= 20) return;
      steps.push({ step, photoIds });
      if (!sending) void drain();
    },
    close() {
      pending = undefined;
      steps.length = 0;
      controller.abort();
    },
  };
}
