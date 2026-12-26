# Changelog

## Unreleased

### Changed

- Correct each color that is hard to read in the Sidebar and the dialogs, and use the full accent of the opencode theme. External Sidebar plugins get the same colors ([#243](https://github.com/a1exk-dev/opencode-status-sidebar/pull/243)) (Aliaksandr Katkou)
- Show a background, not the accent color, on the selected row of the settings view and on the row below the pointer ([#243](https://github.com/a1exk-dev/opencode-status-sidebar/pull/243)) (Aliaksandr Katkou)

### Removed

- Remove the theme name `inherit` from the versions footer ([#243](https://github.com/a1exk-dev/opencode-status-sidebar/pull/243)) (Aliaksandr Katkou)

## [1.0.0] - 2026-12-24

_First release, for opencode 2.5.1 or newer._

### Added

- Add the Sidebar, which holds foldable Sidebar plugins and keeps their fold state after a restart ([`d355539`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/d355539), [#56](https://github.com/a1exk-dev/opencode-status-sidebar/pull/56)) (Aliaksandr Katkou)
- Replace the opencode sidebar by default, with the option `sidebarMode: "append"` to keep it ([`db28248`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/db28248), [#60](https://github.com/a1exk-dev/opencode-status-sidebar/pull/60)) (Aliaksandr Katkou)
- Add the Header, with the path of the session folder, the branch, and the git state ([`0ad0bad`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/0ad0bad), [#106](https://github.com/a1exk-dev/opencode-status-sidebar/pull/106)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Context`, with the used tokens, the limit of the model, and the tokens from the cache ([`38dd15a`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/38dd15a), [#110](https://github.com/a1exk-dev/opencode-status-sidebar/pull/110)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Speed`, with TTFT, PP, TG, and a chart of TG for the last 30 turns ([`d24b04e`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/d24b04e), [#117](https://github.com/a1exk-dev/opencode-status-sidebar/pull/117)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Todo`, with the progress of the todo list and the item in progress ([`d11ac37`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/d11ac37), [#123](https://github.com/a1exk-dev/opencode-status-sidebar/pull/123)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Skills`, with the used and the available skills and the source of each skill ([`a79ed25`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/a79ed25), [#132](https://github.com/a1exk-dev/opencode-status-sidebar/pull/132)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `MCP`, with the state, the errors, and the tool calls of each MCP server ([`aa45286`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/aa45286), [#141](https://github.com/a1exk-dev/opencode-status-sidebar/pull/141)) (Aliaksandr Katkou)
- Add the Built-in Sidebar plugin `Agents & shells`, with the subagents, the background shells, their live output, and toasts ([`7a05a72`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/7a05a72), [#151](https://github.com/a1exk-dev/opencode-status-sidebar/pull/151)) (Aliaksandr Katkou)
- Add options in `cli.json` for the sequence, the start state, and the row limit of the Sidebar plugins, and to turn each one off ([`39f7dd2`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/39f7dd2), [#174](https://github.com/a1exk-dev/opencode-status-sidebar/pull/174)) (Aliaksandr Katkou)
- Add the settings view, which changes the settings while opencode runs. `/status-sidebar`, `<leader>k`, or the gear opens it ([`463ce8d`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/463ce8d), [#175](https://github.com/a1exk-dev/opencode-status-sidebar/pull/175)) (Aliaksandr Katkou)
- Add support for External Sidebar plugins, which other Plugins put into the Sidebar ([`11e4aa5`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/11e4aa5), [#191](https://github.com/a1exk-dev/opencode-status-sidebar/pull/191)) (Aliaksandr Katkou)
- Add the subpath `@a1exk-dev/opencode-status-sidebar/sdk` for authors of External Sidebar plugins, with contract version 1 ([`9ac092c`](https://github.com/a1exk-dev/opencode-status-sidebar/commit/9ac092c), [#198](https://github.com/a1exk-dev/opencode-status-sidebar/pull/198)) (Aliaksandr Katkou)

[1.0.0]: https://github.com/a1exk-dev/opencode-status-sidebar/releases/tag/v1.0.0
