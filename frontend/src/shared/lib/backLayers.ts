/*
 * One press of the browser's back closes one thing: the topmost open window, sheet or step.
 *
 * Every open layer owns one history entry on top of the entry the screen is on, marked with its
 * depth in `history.state`. Opening adds entries and closing takes them back. A back press first
 * returns to the entry it left, then asks only the top layer to close: the layer may stay open
 * (saving, or asking whether to discard the input), and a second press while the phone is still
 * drawing must not leave the screen.
 *
 * Code that changes the URL or the history position goes through `write` and `traverse`, because
 * `history.go` finishes later and would otherwise hit the wrong entry.
 */

const MARK = "backLayer";
/** How long to wait for a `history.go` that the browser may have ignored. */
const TRAVERSE_TIMEOUT_MS = 2000;
/** How long a clicked link may take to change the URL. */
const LINK_TIMEOUT_MS = 5000;

type NavigationEntry = { index: number; key: string; url: string | null };

export type BackLayersWindow = Pick<
  Window,
  "history" | "location" | "setTimeout" | "clearTimeout" | "addEventListener"
> & {
  /** The Navigation API, where the browser has it. */
  navigation?: {
    currentEntry: NavigationEntry | null;
    addEventListener: (
      type: "currententrychange",
      listener: (event: { from: NavigationEntry }) => void,
    ) => void;
  };
};

type Layer = { pathname: string; onBack: () => void };

type Place = {
  /** Identifies the history entry even after the router rewrote its state without our mark. */
  id: string;
  index: number | null;
  pathname: string;
  url: string;
  depth: number;
};

type Traversal = {
  /** Depth of the entry we asked for; null when another screen's code asked. */
  depth: number | null;
  /** Position of that entry; null where the browser does not tell. */
  index: number | null;
  /** URL to show there: what changed while the layer was open stays. */
  url: string | null;
  timer: number;
};

export function createBackLayers(win: BackLayersWindow) {
  const layers: Layer[] = [];
  let here = place(markedDepth() ?? 0);
  let traversal: Traversal | null = null;
  let syncTimer: number | null = null;
  let leavingUntil = 0;
  let waiting: (() => void)[] = [];
  /** The entry the browser was on before the current one, whoever moved it. */
  let left: NavigationEntry | null = null;

  win.navigation?.addEventListener("currententrychange", (event) => {
    left = event.from;
  });
  win.addEventListener("popstate", handlePopState);
  // Capture: runs before the link's own handler closes the menu it is in.
  win.addEventListener("click", handleClick, true);

  function markedDepth() {
    const depth = (win.history.state as Record<string, unknown> | null)?.[MARK];
    return typeof depth === "number" ? depth : null;
  }

  function currentUrl() {
    return `${win.location.pathname}${win.location.search}${win.location.hash}`;
  }

  function place(depth: number): Place {
    const entry = win.navigation?.currentEntry;
    return {
      id: entry?.key ?? `length-${win.history.length}`,
      index: entry?.index ?? null,
      pathname: win.location.pathname,
      url: currentUrl(),
      depth,
    };
  }

  /** Reads where we are now; the router may have changed the entry since the last look. */
  function look() {
    const next = place(markedDepth() ?? 0);
    if (
      markedDepth() == null &&
      next.id === here.id &&
      next.pathname === here.pathname
    )
      next.depth = here.depth;
    here = next;
    return here;
  }

  function openCount() {
    return layers.filter((layer) => layer.pathname === win.location.pathname)
      .length;
  }

  function mark(depth: number, url?: string) {
    win.history.replaceState(depth ? { [MARK]: depth } : null, "", url);
    here = place(depth);
  }

  function go(delta: number, depth: number | null, url: string | null) {
    const timer = win.setTimeout(() => {
      traversal = null;
      // The entry behind is gone: accept this one as it is instead of asking forever.
      if (depth != null && delta < 0) mark(depth);
      scheduleSync();
    }, TRAVERSE_TIMEOUT_MS);
    const index = here.index == null ? null : here.index + delta;
    traversal = { depth, index, url, timer };
    win.history.go(delta);
  }

  function scheduleSync() {
    if (syncTimer != null) return;
    // Later, so that closing one window and opening the next counts as no change.
    syncTimer = win.setTimeout(() => {
      syncTimer = null;
      sync();
    }, 0);
  }

  function sync() {
    if (traversal) return;
    const { depth, url } = look();
    const count = openCount();
    if (depth > count && Date.now() >= leavingUntil) {
      go(count - depth, count, url);
      return;
    }
    for (let next = depth + 1; next <= count; next += 1) {
      win.history.pushState({ [MARK]: next }, "");
      here = place(next);
    }
    const ready = waiting;
    waiting = [];
    ready.forEach((run) => (traversal ? waiting.push(run) : run()));
  }

  /**
   * Between a layer's entry and the one below nothing changes for the router, so it need not
   * draw the screen again. Only where the browser tells which entry was left.
   */
  function skipRouter(event: PopStateEvent) {
    if (left?.url === win.location.href) event.stopImmediatePropagation();
  }

  function handlePopState(event: PopStateEvent) {
    const from = here;
    const asked = traversal;
    traversal = null;
    leavingUntil = 0;
    here = place(markedDepth() ?? 0);
    if (asked) {
      win.clearTimeout(asked.timer);
      // A press in between can lead elsewhere; then nothing of this belongs here.
      const known = asked.index != null && here.index != null;
      const arrived = !known || asked.index === here.index;
      if (known && arrived && asked.depth && markedDepth() == null)
        mark(asked.depth);
      if (arrived && asked.url != null && from.pathname === here.pathname)
        keepUrl(asked.url);
      if (arrived && asked.depth != null) skipRouter(event);
      scheduleSync();
      return;
    }
    const steps = from.depth - here.depth;
    const leftLayers =
      steps > 0 &&
      from.pathname === here.pathname &&
      (from.index == null ||
        here.index == null ||
        (from.index === left?.index && from.index - here.index === steps));
    if (leftLayers) {
      keepUrl(from.url);
      skipRouter(event);
    }
    const missing = openCount() - here.depth;
    if (steps > 0 && missing > 0) {
      if (leftLayers) {
        const delta = Math.min(steps, missing);
        go(delta, here.depth + delta, null);
      }
      layers.findLast((layer) => layer.pathname === here.pathname)?.onBack();
    }
    scheduleSync();
  }

  function keepUrl(url: string) {
    if (url !== here.url) mark(here.depth, url);
  }

  function handleClick(event: MouseEvent) {
    if (
      layers.length === 0 ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as Element | null)?.closest?.("a[href]") as
      | HTMLAnchorElement
      | null
      | undefined;
    if (!link || (link.target && link.target !== "_self")) return;
    if (link.origin !== win.location.origin || link.hasAttribute("download"))
      return;
    if (`${link.pathname}${link.search}` === currentUrl()) return;
    // Going back now would cancel the navigation the link starts. The entry stays behind and
    // is skipped when a back press reaches it.
    leavingUntil = Date.now() + LINK_TIMEOUT_MS;
  }

  /**
   * Runs a change to the URL or the position once a `history.go` under way has finished; it would
   * otherwise be counted from the wrong entry.
   */
  function write(change: () => void) {
    const run = () => {
      look();
      change();
      look();
      scheduleSync();
    };
    if (traversal) waiting.push(run);
    else run();
  }

  /** `history.go` for code that knows the position it wants. Call it inside `write`. */
  function traverse(delta: number) {
    if (traversal) win.clearTimeout(traversal.timer);
    go(delta, null, null);
  }

  return {
    write,
    traverse,
    /** Registers an open layer; the returned function removes it once it has closed. */
    open(onBack: () => void) {
      const layer = { pathname: win.location.pathname, onBack };
      layers.push(layer);
      leavingUntil = 0;
      scheduleSync();
      return () => {
        layers.splice(layers.indexOf(layer), 1);
        scheduleSync();
      };
    },
    /** The state to give `replaceState` so that the entry keeps its place among the layers. */
    state() {
      const { depth } = look();
      return depth ? { [MARK]: depth } : null;
    },
    /** Leaves the entry the screen is on, whatever is still open above it. */
    leaveEntry() {
      write(() => traverse(-1 - look().depth));
    },
    /** Drops entries of layers that are not open: a reload closes the layers but keeps those. */
    tidy: scheduleSync,
    /** Runs after the entries of layers closing now are gone (a router refresh is dropped by them). */
    afterClosing(run: () => void) {
      waiting.push(run);
      scheduleSync();
    },
  };
}

let shared: ReturnType<typeof createBackLayers> | null = null;

/**
 * The page's own instance. Browser only: call it from effects and event handlers.
 * `instrumentation-client.ts` makes it before the router starts: listeners run in the order they
 * were added, and the router draws the whole screen again before the next one gets its turn.
 */
export function backLayers() {
  shared ??= createBackLayers(window);
  return shared;
}
