# Settings

[Back to the docs index](../../README.md#docs)

You can change the settings in 2 places: in the settings view while opencode runs, or as options in `cli.json`.

## Settings view

The settings view is a dialog. Each change applies at once, and the Plugin saves it at once. You see the change in the Sidebar behind the dialog.

You can open the settings view in 4 ways:

- Type `/status-sidebar` in the prompt.
- Select `Status sidebar settings` in the command palette.
- Press `<leader>k`. With the default leader key of opencode, this is `ctrl+x` and then `k`. You can [change this key](#the-key-of-the-settings-view).
- Click the gear at the right edge of the versions footer, at the bottom of the Sidebar.

The first 3 ways also work on the home screen and while the Sidebar is off. In the session of a subagent, only the key works. opencode does not show the prompt, the command palette, and the Sidebar there.

### Levels

| Level              | What it shows                                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Top                | `Sidebar plugins` with the number that is on, for example `5/6`. Then `Sequence`, which shows `default` or `changed`. Then `Sidebar` and `Sidebar mode`, which are [the options `sidebar` and `sidebarMode`](#options-of-the-sidebar). The last row is [`Reset all`](#reset-the-settings). |
| `Plugins`          | The Sidebar plugins in their sequence. Each row has an eye and the start state. The eye has a line through it when the Sidebar plugin is off. The selected row also has `▲` and `▼`.                                                                                                       |
| One Sidebar plugin | `Start state`, then only the own settings of this Sidebar plugin. `Skills`, `MCP`, and `Agents & shells` have `Row limit`. `Agents & shells` also has `Toasts`. These are [the options of one Sidebar plugin](#options-of-one-sidebar-plugin).                                             |

`enter` on `Sidebar plugins` or on `Sequence` opens the level `Plugins`. `enter` on a Sidebar plugin opens the level of that Sidebar plugin. The title row shows the open levels, for example `Status sidebar settings › Plugins › MCP`.

### Keys and mouse

The selected row has a background.

| Key              | What it does                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `↑` `↓`          | Selects a row. After the last row, the first row follows.                                                           |
| `enter`, `space` | Opens a level, or changes the selected setting to its next value.                                                   |
| `←` `→`          | Changes to the previous or next value. After the last value, the first value follows.                               |
| `x`              | Turns the selected Sidebar plugin on or off, in the level `Plugins`.                                                |
| `k` `j`          | Moves the selected Sidebar plugin up or down, in the level `Plugins`. It stays selected.                            |
| `r`              | Resets the selected setting. On `Sequence`, it resets the sequence. On a Sidebar plugin, it resets only on and off. |
| `esc`            | Goes 1 level back with the previous row selected. At the top level, it closes the settings view.                    |

| Mouse action                 | What it does                                                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move the pointer to a row    | Selects the row.                                                                                                                                     |
| Click a row                  | Does the same as `enter`.                                                                                                                            |
| Click `‹` or `›`             | Changes to the previous or next value.                                                                                                               |
| Click the eye                | Turns the Sidebar plugin on or off.                                                                                                                  |
| Click `▲` or `▼`             | Moves the Sidebar plugin 1 step. The pointer then selects the row that is now below it. To move a Sidebar plugin more than 1 step, press `k` or `j`. |
| Click `esc` in the title row | Closes the settings view at each level.                                                                                                              |
| Turn the mouse wheel         | Scrolls the list when the rows do not fit on the screen. The selection stays on a visible row.                                                       |

The bottom of the settings view shows the most important keys of the current level.

### Reset the settings

The mark `•` before a value shows a setting with a saved value. Select the setting to see the value that a reset gives, and its place:

```text
• changed, reset: append (cli.json)
```

The place is `cli.json` or `default`. Press `r` to reset only this setting. A reset deletes the saved value and does not change `cli.json`.

In the level `Plugins`, a Sidebar plugin has the mark when 1 or more of its settings have a saved value. When its on and off has no saved value, the text tells that `enter` shows the changed settings.

`Reset all` at the top level shows the number of the saved settings, for example `3 changed`. This number also contains the settings of a newer version of the Plugin, which have no row.

1. Select `Reset all` and press `enter`. The row shows a question, for example `enter: reset 3, esc: cancel`.

CAUTION: Examine the number before you press `enter` for the second time. `Reset all` deletes all saved settings, and you cannot undo it.

2. Press `enter` again to delete the saved settings. To cancel, press `esc` or select a different row.

`Reset all` does not change the saved fold state. With no saved setting, `enter` does nothing.

## Options in `cli.json`

Add the Plugin to `plugins` in `~/.config/opencode/cli.json`, in the object form. Keep the entry in `opencode.json`. opencode does not give the options in `opencode.json` to the TUI part. With the same package name in the 2 files, opencode loads the TUI part one time, with the options in `cli.json`.

This example uses each option except `sidebar`:

```json
{
  "plugins": [
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": {
        "sidebarMode": "append",
        "order": ["mcp", "todo"],
        "settingsKey": "ctrl+alt+s",
        "plugins": {
          "speed": { "enabled": false },
          "skills": { "rowLimit": "all" },
          "mcp": { "startState": "folded", "rowLimit": 8 },
          "agents": { "toasts": false }
        }
      }
    }
  ]
}
```

The example has these results:

- The opencode sidebar items and the opencode directory row stay.
- `MCP` is at the top, then `Todo`, then the other Sidebar plugins in the default sequence.
- `ctrl+alt+s` opens the settings view.
- `Speed` is off.
- `Skills` shows all used skills.
- `MCP` starts folded in each main session, and its row limit is 8.
- The subagents and shells show no toasts.

### Options of the Sidebar

| Option        | Values                            | What it does                                                                                                                                                                                                        |
| ------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sidebar`     | `true` (default), `false`         | Draws the Header, the Sidebar plugins, and the versions footer. `false` removes the three and gives the opencode sidebar back. The Plugin then ignores `sidebarMode`.                                               |
| `sidebarMode` | `"replace"` (default), `"append"` | `"replace"` hides the opencode sidebar items, the opencode `<directory>:<branch>` row, and the rows that other Plugins add to the opencode sidebar. `"append"` keeps them together with the Sidebar of this Plugin. |
| `order`       | A list of Sidebar plugin ids      | Gives [the sequence of the Sidebar plugins](#the-sequence-of-the-sidebar-plugins).                                                                                                                                  |
| `settingsKey` | A key, or `false`                 | Changes [the key that opens the settings view](#the-key-of-the-settings-view). The default is `"<leader>k"`.                                                                                                        |
| `plugins`     | A group for each Sidebar plugin   | Gives [the options of one Sidebar plugin](#options-of-one-sidebar-plugin).                                                                                                                                          |

The Sidebar draws External Sidebar plugins with the two values of `sidebarMode`.

### The sequence of the Sidebar plugins

The option `order` is a list of Sidebar plugin ids, from the top to the bottom. The ids of the Built-in Sidebar plugins are `context`, `speed`, `todo`, `skills`, `mcp`, and `agents`. This is also the default sequence. The id `agents` is for `Agents & shells`.

- A Sidebar plugin that `order` does not name goes to the end.
- A Sidebar plugin that is off keeps its position.
- The Plugin ignores unknown and repeated ids.
- A sequence that you save in the settings view replaces the full `order`. The Plugin does not mix the 2 sequences.

### Options of one Sidebar plugin

The option `plugins` has a group for each Sidebar plugin. The name of the group is [the id of the Sidebar plugin](#the-sequence-of-the-sidebar-plugins). Each group can have these options:

| Option       | Values                                       | Sidebar plugins           | What it does                                                                           |
| ------------ | -------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `enabled`    | `true` (default), `false`                    | All                       | `false` removes the title row and the body of the Sidebar plugin.                      |
| `startState` | `"last"` (default), `"folded"`, `"expanded"` | All                       | Sets [the fold state in which the Sidebar plugin starts](#the-start-state).            |
| `rowLimit`   | A whole number from 1 to 20, or `"all"`      | `skills`, `mcp`, `agents` | Sets [the row limit](#the-row-limit) of the long lists. The default is 4.              |
| `toasts`     | `true` (default), `false`                    | `agents`                  | `false` turns off [the toasts of the subagents and shells](sidebar-plugins.md#toasts). |

With all Sidebar plugins off, the Sidebar shows only the Header and the versions footer.

#### The start state

- With `"last"`, all sessions share one saved fold state, which stays after a restart of opencode. With no saved fold state, the Sidebar plugin is expanded.
- With `"folded"` or `"expanded"`, the Sidebar plugin starts from this value in each main session. A click on the title row then applies to that main session and to its subagents. The Plugin keeps the click only until opencode stops. An edit of the options in `cli.json` also removes these clicks.
- A change to `"folded"` or `"expanded"` applies at once in all sessions and removes the earlier clicks on that Sidebar plugin. A change back to `"last"` shows the saved fold state again.

#### The row limit

The row limit is the number of items that a closed long list shows before `↓ more`. With `"all"`, the lists show each item and no `↓ more`. Each of these lists uses the row limit separately:

| Sidebar plugin    | Lists that use the row limit                                        |
| ----------------- | ------------------------------------------------------------------- |
| `Skills`          | The used skills                                                     |
| `MCP`             | The servers, and the tools of each open server                      |
| `Agents & shells` | The subagents, the shells, and the open list of the ended subagents |

The lists below `more available` and `not used` always show all items after a click.

### The key of the settings view

The option `settingsKey` changes the key. The settings view does not show this option.

- A correct key starts with `<leader>`, or it has `ctrl`, `alt`, or `super`. For each other value, for example `k` or `shift+k`, the Plugin shows a warning toast and uses `<leader>k`.
- To set 2 or more keys, put a comma between them, for example `ctrl+g,<leader>j`.
- The value `false` sets the key to off.

The same key closes an open settings view. When a different dialog is open, the key does nothing.

The Plugin does not examine if a different command uses the same key. When 2 commands have the same key, opencode decides which command runs. If a different command runs, select a different key with `settingsKey`.

### Options and sequence of an External Sidebar plugin

You can change the settings and the position in the [settings view](#settings-view). When you select an External Sidebar plugin there, the help text shows its id, for example `acme.weather`.

In `cli.json`, use this id in `order` and in `plugins` of the options of opencode-status-sidebar. The id is one key, also with its dots:

```json
{
  "plugins": [
    "@acme/opencode-weather",
    {
      "package": "@a1exk-dev/opencode-status-sidebar",
      "options": {
        "order": ["acme.weather", "context"],
        "plugins": {
          "acme.weather": { "startState": "folded", "rowLimit": 8 }
        }
      }
    }
  ]
}
```

- Each External Sidebar plugin has the options `enabled` and `startState`. Its author can add more options, for example `rowLimit`.
- The settings, the position, and the fold state stay while the External Sidebar plugin is absent.
- Some Plugins also have their own options. Put these options into the entry of that Plugin, as its author tells you.

## Which value wins

The settings view saves each change in a file of opencode. It never writes `cli.json`. For each setting, the Plugin uses the first correct value of this list:

1. The saved value
2. The value in `cli.json`
3. The default

A change in `cli.json` thus has no effect while the setting has a saved value. To use the value in `cli.json`, [reset the setting](#reset-the-settings).

The saved values apply to all projects.

An incorrect option in `cli.json` gives a warning toast when the Plugin starts, also when a saved value wins. Each warning toast stays on the screen for a minimum of 2 seconds before the next toast of the Plugin. The Plugin ignores the names that it does not know.
