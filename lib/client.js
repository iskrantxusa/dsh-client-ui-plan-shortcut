/**
 * Browser half: one keyboard shortcut that toggles plan mode.
 *
 * Plan mode itself is owned by `@deepseek-ai/dsh-plan-mode`: bare `/plan` enters
 * it, `/plan off` leaves it, and the host folds the durable log into the `plan`
 * Session projection. This bundle adds no state of its own. It registers one
 * editable shortcut command, reads the same projection the shipped plan chip
 * renders (`pending ? !active : active`), and dispatches the matching command
 * line through the ordinary command plane for the Session shown by the main
 * view.
 *
 * Default binding is `primary+Shift+T` — Ctrl+Shift+T on Windows/Linux and
 * Command+Shift+T on macOS. It is the one Web-safe chord the shortcut service
 * accepts for both the Desktop shell and the Web carrier; every Tab-based
 * chord is reserved for the Web and Linux profiles, so it would make the whole
 * catalog registration fail there.
 *
 * The bundle has no build step and no imports; it is served as-is.
 */
window.__ModuleLoader__.load({
  id: "dsh-client-ui-plan-shortcut",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    /** Locale namespace owned by this plugin. */
    const NS = "planShortcut";

    /** Chinese dictionary; `zh` and `en` are the two required baseline locales. */
    const zh = { label: "切换计划模式" };

    /** English dictionary. */
    const en = { label: "Toggle plan mode" };

    /** Russian dictionary. */
    const ru = { label: "Переключить режим планирования" };

    /**
     * The single default binding. `primary` expands to Control on Windows and
     * Linux and to Command on macOS.
     */
    const BINDING = { code: "KeyT", modifiers: ["primary", "shift"] };

    /** Device profiles that receive the default binding. `web:linux` is omitted. */
    const DEFAULT_PROFILES = [
      "desktop:windows",
      "desktop:macos",
      "desktop:linux",
      "web:windows",
      "web:macos",
    ];

    /**
     * Identify the Session shown by the main view.
     * @param {object} ctx client root context
     * @returns {string | undefined} the Session identity, if one is on screen
     */
    function currentSessionId(ctx) {
      const rows = Object.values(ctx.sessions.list.getSnapshot().byId);
      return rows.find((row) => (row.retainedBy?.mainView ?? 0) > 0)?.id;
    }

    /**
     * Whether plan mode is the effective target of one Session, folded exactly
     * as the shipped plan chip does it.
     * @param {object} ctx client root context
     * @param {string} sessionId Session identity
     * @returns {boolean} whether the next command should leave plan mode
     */
    function planActive(ctx, sessionId) {
      const binding = ctx.sessions.binding(sessionId);
      const view = binding?.session.projections.faceOf("plan")?.getSnapshot();
      if (view === undefined || view === null) return false;
      return (view.pending ? !view.active : view.active) === true;
    }

    /**
     * Build the shortcut command definition.
     * @param {object} ctx client root context
     * @param {Function} t locale-bound translator
     * @returns {object} command definition for the shortcut service
     */
    function createDefinition(ctx, t) {
      const defaults = {};
      for (const profile of DEFAULT_PROFILES) {
        defaults[profile] = { code: BINDING.code, modifiers: [...BINDING.modifiers] };
      }
      return {
        id: "plan.toggle",
        label: () => t("label"),
        aliases: ["plan", "plan mode", "toggle plan", "режим планирования"],
        defaults,
        regions: ["page", "editable"],
        modals: [],
        resolve: (context) => {
          if (context?.region === "terminal") return { status: "pass" };
          const sessionId = currentSessionId(ctx);
          if (sessionId === undefined) return { status: "pass" };
          const line = planActive(ctx, sessionId) ? "/plan off" : "/plan";
          return {
            status: "handled",
            run: () => {
              try {
                Promise.resolve(ctx.remote.commands.execute(sessionId, line, [])).then(
                  (result) => {
                    if (result?.ok === false) {
                      console.warn(`[plan-shortcut] ${line} failed:`, result.error);
                    }
                  },
                  (error) => {
                    console.warn(`[plan-shortcut] ${line} rejected:`, error);
                  },
                );
              } catch (error) {
                console.warn(`[plan-shortcut] ${line} rejected:`, error);
              }
            },
          };
        },
      };
    }

    /** Services this plugin needs before it may apply. */
    const inject = ["sessions", "locale", "shortcuts", "remote", "remote.commands"];

    /**
     * Register the dictionaries, then the toggle command.
     * @param {object} ctx client root context
     */
    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en, ru }),
        "plan-shortcut: dictionaries",
      );
      ctx.effect(
        () => ctx.shortcuts.register(createDefinition(ctx, t)),
        "plan-shortcut: toggle command",
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    // Exposed for the unit tests; no other client code imports these.
    exports.createDefinition = createDefinition;
    exports.currentSessionId = currentSessionId;
    exports.planActive = planActive;
    exports.DEFAULT_PROFILES = DEFAULT_PROFILES;
    exports.BINDING = BINDING;
    return module.exports;
  },
});
