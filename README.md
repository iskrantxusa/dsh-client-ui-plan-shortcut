# dsh-client-ui-plan-shortcut

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) client
plugin that toggles **plan mode** from one keyboard shortcut. Default:
**Ctrl+Shift+T** (Windows/Linux) or **Cmd+Shift+T** (macOS).

`/plan` already enters plan mode, but switching while you are typing a task
should not need five characters. Press the shortcut, describe the task, review
the plan.

## Usage

- Press **Ctrl+Shift+T** (Cmd+Shift+T on macOS) in the composer. Plan mode turns
  on: the composer shows the blue **Plan** chip and the placeholder "describe
  your task to generate plan". Press again to leave (`/plan off`).
- While a turn is running the switch waits for the step boundary, exactly like
  `/plan`; pressing it again cancels a pending change (the plugin folds the same
  `pending ? !active : active` state the chip shows).
- The plan review flow is unchanged: the agent presents a plan through
  `exit_plan_mode`, and you approve or keep planning.
- `/plan`, `/plan <message>`, `/plan off`, the chip, and Approve still work.

### Change the shortcut

Open **Keyboard shortcuts** with **Ctrl+/** (Cmd+/), search "Toggle plan
mode", click the row, and record a combination.

- In the **Desktop** app (Windows/macOS) almost any combination is accepted,
  including `Ctrl+Tab` and `Shift+Tab`.
- In **Web** profiles the shortcut service reserves `Tab`, `Esc`, `Space`,
  arrows, and shift-only combinations, so a Tab chord cannot be recorded there.
  `Ctrl+Shift+T` is the default because it is accepted on both Desktop and Web
  profiles (`web:linux` is omitted).

## Install

### From npm

```powershell
dsh plugin add dsh-client-ui-plan-shortcut
```

Or in the Web GUI: **Sidebar → Plugins → Add plugin**, paste
`dsh-client-ui-plan-shortcut`, and install.

### From the Discover tab

Turn on **Experimental plugins → Custom plugin indexes** (called "Custom plugin
markets" on some builds), open **Plugins → Discover → Add index source**, and
enter:

```
https://raw.githubusercontent.com/iskrantxusa/dsh-client-ui-session-cost/main/market/index.json
```

— the **IskrantX DSH plugins** index of both plugins — or the community
registry:

```
https://dsh.works/awesome-dsh-plugins/market/index.json
```

The market lists **Plan mode shortcut**; install the version after the usual
confirmation.

### From GitHub

```powershell
dsh plugin add github:iskrantxusa/dsh-client-ui-plan-shortcut
```

### From the release tarball

Download `dsh-client-ui-plan-shortcut-0.1.0.tgz` from
[Releases](https://github.com/iskrantxusa/dsh-client-ui-plan-shortcut/releases),
then use **Plugins → Add plugin** with the local file, or:

```powershell
dsh plugin add C:\path\to\dsh-client-ui-plan-shortcut-0.1.0.tgz
```

### Manual (only when you cannot use the plugin manager)

Copy this directory to
`%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-client-ui-plan-shortcut`
and add to `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml`:

```yaml
- insert:
    - id: ui-plan-shortcut
      name: dsh-client-ui-plan-shortcut
```

Do **not** combine the manual row with a bundle install: both insert the same
row id. Remove the manual block before installing the bundle.

## Requirements and caveats

- A Web or Desktop DSH profile; `engines.dsh` is `>=0.2.2-rc.1 <0.3.0`. With
  HMR on the plugin applies live; without HMR, restart DSH.
- On Windows/macOS Desktop, DSH intercepts assigned combinations before local
  handlers. While `Ctrl+Shift+T` is bound it also fires in dialogs and in the
  embedded browser/terminal; rebind it if that gets in the way.
- In an ordinary browser, `Ctrl+Shift+T` ("reopen closed tab") belongs to the
  browser and may never reach the page.
- The plugin toggles the Session shown by the main view. If a subagent tab is
  focused, the parent Session switches.
- Command failures are logged to the browser console (`[plan-shortcut] …`);
  there is no toast.
- No telemetry and no network requests. The plugin reads the `plan` Session
  projection and sends `/plan` or `/plan off` through the local command plane.

## How it works

- `lib/client.js` — browser half. Registers the editable shortcut command
  `plan.toggle` in `ctx.shortcuts` with defaults on `desktop:windows`,
  `desktop:macos`, `desktop:linux`, `web:windows`, `web:macos`. On a press it
  reads the current Session (`ctx.sessions`) and the `plan` projection
  (`ctx.sessions.binding(sessionId).session.projections.faceOf("plan")`), then
  calls `ctx.remote.commands.execute(sessionId, "/plan" | "/plan off", [])`.
- `lib/index.js` — empty host half; the package is both a **bundle** and the
  **plugin** its patch inserts.
- `cordis.patch.yml` — inserts the `ui-plan-shortcut` row.
- `locale/*.json` — titles and descriptions for the Plugins page.
- No build step and no dependencies beyond the platform's browser module table.

## Development

```powershell
node test/toggle.test.mjs     # 11 checks: defaults, fold, pending, errors
npm pack                      # produces dsh-client-ui-plan-shortcut-0.1.0.tgz
```

The test stubs `window.__ModuleLoader__` and drives the command definition with
a fake client context: default bindings, no Tab chords, no-Session/terminal
pass, enter/leave, pending cancel, missing projection, refused and throwing
commands.

## License

MIT © 2026 IskrantX. See [LICENSE](LICENSE).
