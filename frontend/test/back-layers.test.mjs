import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createBackLayers } from "../src/shared/lib/backLayers.ts";

/** A browser history: `go` finishes later and fires popstate, like the real one. */
function browser(start = "/a", { navigationApi = true, state = null } = {}) {
  let key = 0;
  const entries = [
    { url: "/before", state: null, key: key++ },
    { url: start, state, key: key++ },
  ];
  let index = 1;
  let pending = null;
  const listeners = { popstate: [], click: [], currententrychange: [] };
  const url = () => new URL(entries[index].url, "https://farm.test");
  const entryAt = (at) => ({
    index: at,
    key: `k${entries[at].key}`,
    url: new URL(entries[at].url, "https://farm.test").href,
  });
  /** What the router saw: the URLs it drew after a popstate. */
  const drawn = [];
  const move = (delta) => {
    if (!entries[index + delta]) return;
    const from = entryAt(index);
    index += delta;
    if (navigationApi)
      listeners.currententrychange.forEach((run) => run({ from }));
    let stopped = false;
    const event = { stopImmediatePropagation: () => (stopped = true) };
    listeners.popstate.forEach((run) => run(event));
    if (!stopped) drawn.push(entries[index].url);
  };
  // Later, and counted from where a move still under way is heading, like a real browser.
  const go = (delta) => {
    const target = (pending?.target ?? index) + delta;
    clearTimeout(pending?.timer);
    const timer = setTimeout(() => {
      pending = null;
      move(target - index);
    }, 5);
    pending = { target, timer };
  };
  const win = {
    setTimeout: (run, ms) => setTimeout(run, ms),
    clearTimeout: (id) => clearTimeout(id),
    addEventListener: (type, run) => listeners[type].push(run),
    location: {
      origin: "https://farm.test",
      get href() {
        return url().href;
      },
      get pathname() {
        return url().pathname;
      },
      get search() {
        return url().search;
      },
      get hash() {
        return url().hash;
      },
    },
    history: {
      get length() {
        return entries.length;
      },
      get state() {
        return entries[index].state;
      },
      pushState(next, _title, to) {
        const from = entries[index];
        entries.splice(index + 1);
        entries.push({ url: to ?? from.url, state: next, key: key++ });
        index += 1;
      },
      replaceState(next, _title, to) {
        entries[index] = {
          ...entries[index],
          state: next,
          url: to ?? entries[index].url,
        };
      },
      go,
    },
    ...(navigationApi
      ? {
          navigation: {
            get currentEntry() {
              return entryAt(index);
            },
            addEventListener: (type, run) => listeners[type].push(run),
          },
        }
      : {}),
  };
  return {
    win,
    entries,
    drawn,
    back: () => move(-1),
    press: () => go(-1),
    click: (href) => {
      const to = new URL(href, "https://farm.test");
      const link = {
        origin: to.origin,
        pathname: to.pathname,
        search: to.search,
        target: "",
        hasAttribute: () => false,
      };
      listeners.click.forEach((run) =>
        run({ button: 0, target: { closest: () => link } }),
      );
    },
    at: () => ({ url: entries[index].url, index }),
  };
}

/** A window on the screen: open until `close`, or until its `onBack` closes it. */
function windowIn(layers, name, log, { refuses = () => false } = {}) {
  const shown = { open: true };
  const remove = layers.open(() => {
    log.push(name);
    if (!refuses()) shown.close();
  });
  shown.close = () => {
    shown.open = false;
    remove();
  };
  return shown;
}

function scenario(name, options, run) {
  for (const navigationApi of [true, false])
    test(`${name}${navigationApi ? "" : " (Navigation API 없음)"}`, () => {
      mock.timers.enable({ apis: ["setTimeout", "Date"] });
      try {
        const page = browser(options.start, { ...options, navigationApi });
        const layers = createBackLayers(page.win);
        const settle = () => {
          for (let i = 0; i < 20; i += 1) mock.timers.tick(10);
        };
        layers.tidy();
        settle();
        run({ page, layers, settle, log: [] });
      } finally {
        mock.timers.reset();
      }
    });
}

scenario("뒤로가기 한 번에 맨 위 창 하나만 닫는다", {}, (t) => {
  const form = windowIn(t.layers, "form", t.log);
  t.settle();
  const picker = windowIn(t.layers, "picker", t.log);
  t.settle();
  t.page.back();
  t.settle();
  assert.deepEqual([form.open, picker.open], [true, false]);
  t.page.back();
  t.settle();
  assert.deepEqual(t.log, ["picker", "form"]);
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
  t.page.back();
  assert.equal(t.page.at().url, "/before");
});

scenario("다른 방법으로 닫으면 남은 기록이 없다", {}, (t) => {
  const form = windowIn(t.layers, "form", t.log);
  const picker = windowIn(t.layers, "picker", t.log);
  t.settle();
  assert.equal(t.page.at().index, 3);
  picker.close();
  form.close();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
  assert.deepEqual(t.log, []);
});

scenario("창을 닫고 바로 다른 창을 열면 기록을 그대로 쓴다", {}, (t) => {
  const method = windowIn(t.layers, "method", t.log);
  t.settle();
  method.close();
  windowIn(t.layers, "form", t.log);
  t.settle();
  assert.equal(t.page.at().index, 2);
  t.page.back();
  t.settle();
  assert.deepEqual(t.log, ["form"]);
  assert.equal(t.page.at().index, 1);
});

scenario("저장 중이라 닫히지 않으면 계속 막는다", {}, (t) => {
  let saving = true;
  const form = windowIn(t.layers, "form", t.log, { refuses: () => saving });
  t.settle();
  for (let i = 0; i < 3; i += 1) {
    t.page.back();
    t.settle();
    assert.equal(form.open, true);
    assert.equal(t.page.at().index, 2);
  }
  saving = false;
  t.page.back();
  t.settle();
  assert.equal(form.open, false);
  assert.equal(t.page.at().index, 1);
});

scenario("버릴지 묻는 창도 뒤로가기로 닫힌다", {}, (t) => {
  let question;
  const form = windowIn(t.layers, "form", t.log, {
    refuses: () => {
      question = windowIn(t.layers, "question", t.log);
      return true;
    },
  });
  t.settle();
  t.page.back();
  t.settle();
  assert.equal(question.open, true);
  t.page.back();
  t.settle();
  assert.deepEqual([form.open, question.open], [true, false]);
  assert.equal(t.page.at().index, 2);
  t.page.back();
  t.settle();
  question.close();
  form.close();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
});

scenario("창 안에서 바꾼 URL은 닫아도 남는다", {}, (t) => {
  for (const how of ["back", "close"]) {
    const sheet = windowIn(t.layers, "sheet", t.log);
    t.settle();
    t.layers.write(() =>
      t.page.win.history.replaceState(t.layers.state(), "", `/a?color=${how}`),
    );
    if (how === "back") t.page.back();
    else sheet.close();
    t.settle();
    assert.deepEqual(t.page.at(), { url: `/a?color=${how}`, index: 1 });
  }
});

scenario("창 안에서 다른 화면을 쌓으면 남은 기록을 건너뛴다", {}, (t) => {
  const sheet = windowIn(t.layers, "sheet", t.log);
  t.settle();
  t.layers.write(() => t.page.win.history.pushState(null, "", "/a?from=1"));
  sheet.close();
  t.settle();
  assert.equal(t.page.at().url, "/a?from=1");
  t.page.back();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
  assert.deepEqual(t.log, []);
});

scenario("링크로 이동하는 동안 뒤로 가지 않는다", {}, (t) => {
  const menu = windowIn(t.layers, "menu", t.log);
  t.settle();
  t.page.click("/b");
  menu.close();
  t.settle();
  assert.equal(t.page.at().index, 2);
  t.page.win.history.pushState(null, "", "/b");
  t.settle();
  t.page.back();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
});

scenario("라우터가 표식을 지워도 기록을 되돌린다", {}, (t) => {
  const form = windowIn(t.layers, "form", t.log);
  t.settle();
  t.page.win.history.replaceState({ router: true }, "");
  form.close();
  t.settle();
  assert.equal(t.page.at().index, 1);
});

scenario("다른 화면으로 바뀐 기록은 되돌리지 않는다", {}, (t) => {
  const menu = windowIn(t.layers, "menu", t.log);
  t.settle();
  t.page.win.history.replaceState(null, "", "/profiles");
  menu.close();
  t.settle();
  assert.equal(t.page.at().url, "/profiles");
});

scenario("되돌리는 중에 쓴 URL은 돌아온 기록에 적용한다", {}, (t) => {
  const filter = windowIn(t.layers, "filter", t.log);
  t.settle();
  filter.close();
  mock.timers.tick(1);
  t.layers.write(() => t.page.win.history.pushState(null, "", "/a?id=1"));
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a?id=1", index: 2 });
  t.page.back();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
});

scenario("화면 새로고침은 창의 기록이 없어진 뒤에 한다", {}, (t) => {
  const form = windowIn(t.layers, "form", t.log);
  t.settle();
  let at = null;
  t.layers.afterClosing(() => (at = t.page.at().index));
  form.close();
  t.settle();
  assert.equal(at, 1);
});

scenario("화면을 떠날 때 창의 기록도 함께 지난다", {}, (t) => {
  const question = windowIn(t.layers, "question", t.log);
  t.settle();
  question.close();
  t.layers.leaveEntry();
  t.settle();
  assert.equal(t.page.at().url, "/before");
});

scenario("창을 되돌리는 중에 화면을 떠나도 한 단계만 간다", {}, (t) => {
  t.page.win.history.pushState(null, "", "/a?panel=detail");
  const question = windowIn(t.layers, "question", t.log);
  t.settle();
  question.close();
  mock.timers.tick(1);
  t.layers.leaveEntry();
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
});

scenario("창만 닫힐 때는 라우터가 화면을 다시 그리지 않는다", {}, (t) => {
  if (!t.page.win.navigation) return;
  windowIn(t.layers, "form", t.log);
  t.settle();
  t.page.back();
  t.settle();
  assert.deepEqual(t.page.drawn, []);
  t.page.back();
  assert.deepEqual(t.page.drawn, ["/before"]);
});

scenario("다른 화면에서 돌아오면 라우터가 그 화면을 그린다", {}, (t) => {
  const menu = windowIn(t.layers, "menu", t.log);
  t.settle();
  t.page.click("/b");
  menu.close();
  t.settle();
  t.page.win.history.pushState(null, "", "/b");
  t.page.win.history.go(-2);
  t.settle();
  assert.deepEqual(t.page.at(), { url: "/a", index: 1 });
  assert.deepEqual(t.page.drawn, ["/a"]);
});

scenario("화면을 그리는 동안 또 눌러도 떠나지 않는다", {}, (t) => {
  const form = windowIn(t.layers, "form", t.log, { refuses: () => true });
  t.settle();
  // The second press lands before the timers run: it replaces our own way back.
  t.page.back();
  t.page.press();
  t.settle();
  assert.equal(form.open, true);
  assert.deepEqual(t.page.at(), { url: "/a", index: 2 });
});

scenario(
  "새로고침 뒤 열린 창이 없으면 남은 기록을 치운다",
  { start: "/a?x=1", state: { backLayer: 1 } },
  (t) => {
    // The fake history has another screen behind it; only the move matters here.
    assert.equal(t.page.at().index, 0);
  },
);
