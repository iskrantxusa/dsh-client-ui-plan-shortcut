# dsh-client-ui-plan-shortcut

Клиентский плагин [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness),
который переключает **режим планирования** одним сочетанием клавиш.
По умолчанию — **Ctrl+Shift+T** (Windows/Linux) или **Cmd+Shift+T** (macOS).

`/plan` уже включает план-режим, но переключаться во время набора задачи не
должно требовать пяти символов: нажми сочетание, опиши задачу, проверь план.

## Использование

- **Ctrl+Shift+T** (Cmd+Shift+T на macOS) в композере. План-режим включается:
  появляется синий чип **Plan** и плейсхолдер «describe your task to generate
  plan». Ещё раз — выключить (`/plan off`).
- Пока ход открыт, переключение ждёт границы шага, как и `/plan`; повторное
  нажатие отменяет ожидающее изменение (та же свёртка `pending ? !active :
  active`, что у чипа).
- Ревью плана не изменилось: агент присылает план через `exit_plan_mode`, ты
  утверждаешь или отправляешь на доработку.
- `/plan`, `/plan <текст>`, `/plan off`, чип и Approve работают как раньше.

### Сменить сочетание

Открой **«Сочетания клавиш»** по **Ctrl+/** (Cmd+/), найди «Toggle plan mode»
(«Переключить режим планирования»), кликни строку и запиши сочетание.

- В **десктоп-приложении** (Windows/macOS) допустимо почти всё, включая
  `Ctrl+Tab` и `Shift+Tab`.
- В **браузерных** (web) профилях сервис резервирует `Tab`, `Esc`, `Space`,
  стрелки и сочетания только с Shift, поэтому сочетание с Tab там не
  записать. `Ctrl+Shift+T` выбран по умолчанию, потому что он допустим и в
  десктопе, и в web (`web:linux` не объявлен).

## Установка

### Из npm

```powershell
dsh plugin add dsh-client-ui-plan-shortcut
```

Или в веб-интерфейсе: **Sidebar → Plugins → Add plugin**, вставить
`dsh-client-ui-plan-shortcut` и установить.

### Из вкладки Discover

Включи **Experimental plugins → Custom plugin indexes** (в некоторых сборках
«Custom plugin markets»), открой **Plugins → Discover → Add index source** и
укажи:

```
https://raw.githubusercontent.com/iskrantxusa/dsh-client-ui-session-cost/main/market/index.json
```

— индекс **IskrantX DSH plugins** с обоими плагинами, — или индекс сообщества:

```
https://dsh.works/awesome-dsh-plugins/market/index.json
```

В маркете будет **Plan mode shortcut**; установи версию после обычного
подтверждения.

### С GitHub

```powershell
dsh plugin add github:iskrantxusa/dsh-client-ui-plan-shortcut
```

### Из tarball релиза

Скачай `dsh-client-ui-plan-shortcut-0.1.0.tgz` из
[Releases](https://github.com/iskrantxusa/dsh-client-ui-plan-shortcut/releases),
затем **Plugins → Add plugin** с локальным файлом или:

```powershell
dsh plugin add C:\path\to\dsh-client-ui-plan-shortcut-0.1.0.tgz
```

### Вручную (только если нельзя использовать менеджер плагинов)

Скопируй каталог в
`%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-client-ui-plan-shortcut`
и добавь в `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml`:

```yaml
- insert:
    - id: ui-plan-shortcut
      name: dsh-client-ui-plan-shortcut
```

**Не** смешивай ручную строку с bundle-установкой: обе вставляют один id.
Перед установкой бандла удали ручной блок.

## Требования и ограничения

- Web- или Desktop-профиль DSH; `engines.dsh` — `>=0.2.2-rc.1 <0.3.0`. С
  включённым HMR плагин применяется на лету; без HMR перезапусти DSH.
- В Windows/macOS Desktop DSH перехватывает назначенные сочетания до локальных
  обработчиков. Пока `Ctrl+Shift+T` назначен, он срабатывает и в диалогах, и во
  встроенном браузере/терминале; если мешает — переназначь.
- В обычном браузере `Ctrl+Shift+T` («открыть закрытую вкладку») забирает
  сам браузер, и страница может не получить нажатие.
- Переключается сессия, удерживаемая основной областью просмотра; при
  открытой дочерней сессии субагента переключится родительская.
- Ошибки команды пишутся в консоль браузера (`[plan-shortcut] …`), без тоста.
- Без телеметрии и сетевых запросов: плагин читает проекцию `plan` и шлёт
  `/plan` или `/plan off` через локальную командную плоскость.

## Как это устроено

- `lib/client.js` — браузерная половина. Регистрирует редактируемую команду
  `plan.toggle` в `ctx.shortcuts` с дефолтами для `desktop:windows`,
  `desktop:macos`, `desktop:linux`, `web:windows`, `web:macos`. При нажатии
  читает текущую сессию (`ctx.sessions`) и проекцию `plan`
  (`ctx.sessions.binding(sessionId).session.projections.faceOf("plan")`), затем
  вызывает `ctx.remote.commands.execute(sessionId, "/plan" | "/plan off", [])`.
- `lib/index.js` — пустая host-половина; пакет одновременно **bundle** и
  **plugin**, который вставляет его патч.
- `cordis.patch.yml` — вставляет строку `ui-plan-shortcut`.
- `locale/*.json` — заголовки и описания для страницы Plugins.
- Без сборки и зависимостей, кроме браузерной таблицы модулей платформы.

## Разработка

```powershell
node test/toggle.test.mjs     # 11 проверок: дефолты, свёртка, pending, ошибки
npm pack                      # создаёт dsh-client-ui-plan-shortcut-0.1.0.tgz
```

Тест подменяет `window.__ModuleLoader__` и прогоняет определение команды на
фейковом клиентском контексте: дефолтные привязки, отсутствие Tab-сочетаний,
pass без сессии/в терминале, вход/выход, отмена pending, отсутствующая
проекция, отказ и исключение команды.

## Лицензия

MIT © 2026 IskrantX. См. [LICENSE](LICENSE).
