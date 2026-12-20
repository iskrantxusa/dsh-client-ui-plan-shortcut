/**
 * Unit tests for the plan-mode shortcut client half.
 *
 * The bundle is served as-is and expects the browser module loader, so the test
 * installs a minimal `window.__ModuleLoader__` stub, captures the factory
 * exports, and drives the command definition with a fake client context. No
 * DSH runtime is involved.
 */
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import test from "node:test";

let loaded;
globalThis.window = {
  __ModuleLoader__: {
    load(entry) {
      loaded = entry.factory(() => {
        throw new Error("the plan-shortcut bundle must not require any module");
      });
    },
  },
};
await import(new URL("../lib/client.js", import.meta.url).href);

const mod = loaded;

/**
 * Build a fake client context.
 * @param {object} [options]
 * @param {string | undefined} [options.sessionId] Session id; pass undefined for no session
 * @param {object | undefined} [options.planView] wire view of the plan projection
 * @param {boolean} [options.hasPlanFace] whether the projection face exists
 * @param {Function} [options.execute] command-plane implementation
 * @returns {{ctx: object, calls: Array<Array<unknown>>}}
 */
function makeCtx(options = {}) {
  const calls = [];
  const sessionId = Object.hasOwn(options, "sessionId") ? options.sessionId : "session-1";
  const byId =
    sessionId === undefined
      ? {}
      : { [sessionId]: { id: sessionId, retainedBy: { mainView: 1 } } };
  const planView = options.planView;
  const hasPlanFace = options.hasPlanFace ?? true;
  const execute = options.execute ?? (() => Promise.resolve({ ok: true }));

  const ctx = {
    sessions: {
      list: { getSnapshot: () => ({ byId }) },
      binding: (id) => {
        if (id !== sessionId) return undefined;
        return {
          session: {
            projections: {
              faceOf: (name) =>
                name === "plan" && hasPlanFace
                  ? { getSnapshot: () => planView }
                  : undefined,
            },
          },
        };
      },
    },
    locale: {
      register: () => () => {},
      bind: () => (key) => key,
    },
    shortcuts: { register: () => () => {} },
    effect: (fn) => {
      const dispose = fn();
      return typeof dispose === "function" ? dispose : () => {};
    },
    remote: {
      commands: {
        execute: (...args) => {
          calls.push(args);
          return execute(...args);
        },
      },
    },
  };

  return { ctx, calls };
}

/**
 * Build a command definition over a fake context and resolve one gesture.
 * @param {object} options see makeCtx
 * @param {object} [context] shortcut resolve context
 * @returns {{resolution: object, calls: Array<Array<unknown>>}}
 */
function resolveOnce(options, context = { region: "editable", modal: null }) {
  const { ctx, calls } = makeCtx(options);
  const definition = mod.createDefinition(ctx, (key) => key);
  return { resolution: definition.resolve(context), calls };
}

test("exports the services the command needs", () => {
  assert.deepEqual(mod.inject, [
    "sessions",
    "locale",
    "shortcuts",
    "remote",
    "remote.commands",
  ]);
});

test("binds primary+shift+T on five profiles and never a Tab chord", () => {
  const { ctx } = makeCtx();
  const definition = mod.createDefinition(ctx, (key) => key);

  assert.deepEqual(
    Object.keys(definition.defaults).sort(),
    [...mod.DEFAULT_PROFILES].sort(),
  );
  for (const profile of mod.DEFAULT_PROFILES) {
    assert.deepEqual(definition.defaults[profile], {
      code: "KeyT",
      modifiers: ["primary", "shift"],
    });
  }
  assert.equal(definition.defaults["web:linux"], undefined);
  assert.doesNotMatch(JSON.stringify(definition.defaults), /Tab/);
  assert.equal(definition.id, "plan.toggle");
});

test("passes the gesture when no Session is on screen", () => {
  const { resolution, calls } = resolveOnce({ sessionId: undefined });
  assert.equal(resolution.status, "pass");
  assert.deepEqual(calls, []);
});

test("passes the gesture in the terminal region", () => {
  const { resolution } = resolveOnce(
    { planView: { active: false, pending: false } },
    { region: "terminal", modal: null },
  );
  assert.equal(resolution.status, "pass");
});

test("enters plan mode when it is off", () => {
  const { resolution, calls } = resolveOnce({
    planView: { active: false, pending: false },
  });
  assert.equal(resolution.status, "handled");
  resolution.run();
  assert.deepEqual(calls, [["session-1", "/plan", []]]);
});

test("leaves plan mode when it is on", () => {
  const { resolution, calls } = resolveOnce({
    planView: { active: true, pending: false },
  });
  resolution.run();
  assert.deepEqual(calls, [["session-1", "/plan off", []]]);
});

test("cancels a pending exit and a pending entry", () => {
  const entering = resolveOnce({ planView: { active: false, pending: true } });
  assert.equal(entering.resolution.status, "handled");
  entering.resolution.run();
  assert.deepEqual(entering.calls, [["session-1", "/plan off", []]]);

  const exiting = resolveOnce({ planView: { active: true, pending: true } });
  exiting.resolution.run();
  assert.deepEqual(exiting.calls, [["session-1", "/plan", []]]);
});

test("treats a missing plan projection as inactive", () => {
  const { resolution, calls } = resolveOnce({ hasPlanFace: false });
  resolution.run();
  assert.deepEqual(calls, [["session-1", "/plan", []]]);
});

test("reports a refused command line without throwing", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    const { resolution } = resolveOnce({
      planView: { active: false, pending: false },
      execute: () => Promise.resolve({ ok: false, error: { code: "unknown", message: "nope" } }),
    });
    resolution.run();
    await tick();
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /^\[plan-shortcut\] \/plan failed:/);
  } finally {
    console.warn = original;
  }
});

test("absorbs a rejected command-plane call", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    const { resolution } = resolveOnce({
      planView: { active: false, pending: false },
      execute: () => Promise.reject(new Error("transport down")),
    });
    resolution.run();
    await tick();
    assert.equal(resolution.status, "handled");
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /^\[plan-shortcut\] \/plan rejected:/);
  } finally {
    console.warn = original;
  }
});

test("absorbs a synchronously throwing command-plane call", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  try {
    const { resolution } = resolveOnce({
      planView: { active: false, pending: false },
      execute: () => {
        throw new Error("dispatch down");
      },
    });
    assert.doesNotThrow(() => resolution.run());
    await tick();
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /^\[plan-shortcut\] \/plan rejected:/);
  } finally {
    console.warn = original;
  }
});
