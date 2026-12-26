# Sidebar plugins

[Back to the docs index](../../README.md#docs)

This page gives the meaning of each mark, count, and state in the Sidebar. [Settings](settings.md) tells you how to change what the Sidebar shows.

## The Header

The Header is at the top of the Sidebar. It shows the path of the session folder and the git state of that folder:

| Row  | What it shows                                                                                                                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Path | The path of the session folder. `~` is your home folder.                                                                           |
| ``  | The branch. For a detached HEAD, the row shows the short commit SHA and `detached`. In a linked git worktree, the icon is `󰙅`.     |
| ``  | The counts of the table below. The row does not show when it has no count.                                                         |
| ``  | The added and removed lines since the last commit, for example `+12 -3 lines changed`. The row does not show with no changed line. |

| Count     | What it means                                                                        |
| --------- | ------------------------------------------------------------------------------------ |
| `↑2` `↓1` | The commits ahead of the upstream branch and behind it. They need an upstream branch |
| `+3`      | The files with staged changes                                                        |
| `!4`      | The files with changes that are not staged, and the files with a conflict            |
| `?1`      | The untracked files                                                                  |
| `≡1`      | The stashes                                                                          |

A count of 0 does not show, except for `↑` and `↓`. The git rows do not show when the folder has no git repo. The Header reads the git state on the machine of the TUI.

Below the Sidebar plugins, the versions footer shows the version of opencode and the version of this Plugin.

## All Sidebar plugins

These facts apply to each Built-in Sidebar plugin:

- A left click on the title row folds or expands a Sidebar plugin.
- In `Skills`, `MCP`, and `Agents & shells`, a long list shows the first 4 items, or the number that [the row limit](settings.md#the-row-limit) gives. A left click on `↓ more` opens the full list, and a left click on `↑ less` closes it.
- The row limit does not apply to `Todo`. It also does not apply to the lists below `more available` in `Skills` and `not used` in `MCP`, which show all items after a click.
- A left click on a row with `+` opens it, and a left click on a row with `−` closes it.
- Each list, description, and server starts closed after a restart, after you fold the Sidebar plugin, and after you change the session tab.
- In a list, a long name ends with `…`.
- While the pointer is on a title row, a subagent, or a shell, its row has a background.
- In a folded title row, a count of 0 does not show. In a narrow Sidebar, the gaps get shorter.
- When a Sidebar plugin has an error, its body shows the error text. The other Sidebar plugins continue to draw.

These marks have the same meaning in `Todo`, `Skills`, `MCP`, and `Agents & shells`:

| Mark | What it means                                                          |
| ---- | ---------------------------------------------------------------------- |
| `󰪟`  | Work in progress. The mark moves only while opencode works on the item |
| `󰅙`  | Failed                                                                 |

## `Context`

`Context` shows the tokens in the context window after the last reply, the limit of the model, and the percentage. The percentage is green below 50%, has the warning color from 50%, and has the error color from 85%.

A bar and 3 rows show what fills the context window:

| Row              | What it shows                                    |
| ---------------- | ------------------------------------------------ |
| `from the cache` | The tokens that the provider read from its cache |
| `new input`      | The input tokens that were not in the cache      |
| `last reply`     | The tokens that the model wrote                  |

The title row and the body can also show these states:

| Text                 | What it means                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `compacted`          | opencode compacted the session. The next reply gives the new values.                                                                        |
| `~124k / 200k  ~62%` | An interruption or an error stopped a later reply, so the values are from an older reply. The next complete reply gives the correct values. |
| `no limit known`     | opencode gives no context limit for the model. The title row then shows only the tokens.                                                    |

## `Speed`

`Speed` shows 3 values of the last turn. When folded, the title row shows `TG`.

| Value  | What it means                                                       |
| ------ | ------------------------------------------------------------------- |
| `TTFT` | The time to the first token                                         |
| `PP`   | The speed at which the model reads the prompt, in tokens per second |
| `TG`   | The speed at which the model writes, in tokens per second           |

`–` shows for a value that is not there, for example before the first reply or after an interrupted reply. While a turn runs, `TG` is an estimate with `~`, for example `~45 t/s`. When the turn ends, the final value replaces the estimate.

When 2 or more turns have a `TG`, `Speed` also shows a chart with 1 bar for each turn, for a maximum of 30 turns:

```text
     █▄   ▁   ▆                    62
   ▅▁██  ▆█ ▃▇█ ▂
  ▆████▁▇██▃█████                  39
```

- The last turn is at the right end of the bars, in the accent color. While a turn runs, its bar moves with the estimate.
- The highest and the lowest `TG` of these turns are at the right edge.
- The lowest `TG` has the lowest bar, so that a small change shows.

## `Todo`

`Todo` shows the todo list that the agent writes with the `todowrite` tool of opencode.

### Turn on the todo list

The `todowrite` tool is off by default. To turn it on, set `experimental.todo` to `true` in `~/.config/opencode/opencode.json`:

```json
{ "experimental": { "todo": true } }
```

`Todo` changes when you change `experimental.todo`, with no restart of opencode. A list from before you turned off the tool stays on the screen.

| Text               | What it means                                              |
| ------------------ | ---------------------------------------------------------- |
| `todowrite is off` | The tool is off, and the session has no list               |
| `no tasks yet`     | The agent wrote no list yet, or the agent cleared the list |
| `all done`         | The list has no item in progress and no pending item       |

### The list

A strip has 1 part for each item. Below the strip, `Todo` shows the complete name of each item in progress. When no item is in progress, it shows the first pending item.

A left click on the strip, on a name, or on `↓ more` opens the full list, and the next left click closes it. The full list shows 1 row for each item in the sequence of the agent. A new list of the agent does not close it.

| Mark | Status                                            |
| ---- | ------------------------------------------------- |
| `󰪟`  | In progress                                       |
| `󰄳`  | Completed                                         |
| `󰄰`  | Pending                                           |
| `󰍷`  | Cancelled. The full list strikes through the name |

The title row shows the completed items and the total, for example `3/7`. The total does not count cancelled items. When folded, the title row shows a mark and a count for each status.

## `Skills`

`Skills` shows 1 row for each skill that the agent loaded or that you attached to a prompt, the newest first. The skills of the subagents of each level also show. A second use of a skill adds no row and does not move the row. `Skills` shows `no skills used yet` until the session uses a skill.

The title row shows the number of the used skills and of all skills, for example `8/24`. It shows only the used skills until opencode gives its skill list to the Plugin. A used skill that is not in the skill list counts in the 2 numbers.

A left click on a skill shows its complete description below the name, and a second click hides it. Only 1 description is open at a time. A click on a skill with no description does nothing.

### The source of a skill

The icon and the text at the right show the source of the skill:

| Icon | Text at the right      | Where the skill comes from                                                                                               |
| ---- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `󰀓`  | `user`                 | Your opencode config folder, `~/.claude/skills`, or `~/.agents/skills`                                                   |
| `󰉖`  | `project`              | `.opencode/skill`, `.opencode/skills`, `.claude/skills`, or `.agents/skills` in the session folder or in a parent folder |
| `󰆧`  | `built-in`             | opencode                                                                                                                 |
| `󱐥`  | The name of the server | An MCP server                                                                                                            |
| `󰢻`  | `config`               | A path in the `skills` setting of opencode, or a different folder                                                        |
| `󰖟`  | `url`                  | A URL in the `skills` setting of opencode                                                                                |
| `󱨧`  | No text                | The Plugin does not know the source                                                                                      |

When only a subagent used the skill, `@` and the agent name replace the text of the source. The icon still shows the source:

```text
  󰀓  code-review             @review
  󰉖  codebase-design         project
```

When 2 or more subagents used the skill, the row shows the name of the agent that used it first. The main agent can continue a subagent with a different agent. The row then shows the agent of the newest call that started before the load. When your session also used the skill, the row shows the text of the source. A failed load does not change this text.

### The loads of a skill

While a skill loads, the row shows the mark of the work in progress. A failed load shows `failed` in the error color. When a skill has more than 1 load, a load in progress shows first, then a good load, then a failed load.

### The available skills

Below the used skills, a row shows the number of the other skills that opencode offers. A left click on this row opens the list of these skills from A to Z:

```text
  16 more available                −
  󰉖  api-docs                project
  󰀓  changelog                  user
```

When the session starts to use an available skill, the skill moves to the used skills. The row does not show until opencode gives its skill list, and when no other skill is there.

### The folded title row of `Skills`

When folded, the title row shows the icon and the number of the used skills for each source:

```text
▶ Skills:      󰀓  2  󰉖  4  󰆧  1  󱐥  1
```

The loads in progress and the failed loads are first, each with its mark. Such a skill does not count in its source. All MCP servers have 1 count. When the counts do not fit in a narrow Sidebar, `󱨧` and the total replace the counts of the sources.

## `MCP`

`MCP` shows 1 row for each server that has a call in the session, a problem, or a connection in progress:

```text
  󰀨  grafana               sign in  +
  󰅙  postgres               failed  +
  󰗡  github                     ×3  +
```

The title row shows the connected servers and all servers, for example `3/8`. This table shows the states of a server:

| Icon | Text at the right                    | What it means                                                                                                              |
| ---- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `󰗡`  | The count of calls, for example `×3` | The server is connected                                                                                                    |
| `󰀨`  | `sign in`                            | The server waits for you to sign in                                                                                        |
| `󰐾`  | `connecting`                         | The connection has no result yet                                                                                           |
| `󰅙`  | `failed`                             | The connection failed or dropped                                                                                           |
| `󰍷`  | `off`                                | The server is disabled. With no call, it is in the list of [the servers that are not used](#the-servers-that-are-not-used) |

While a call of a server runs, the mark of the work in progress replaces the icon of the state.

The servers with a problem are first. The servers with a call in progress follow, then the other servers. Each group goes from A to Z.

`MCP` shows `no calls yet` until a server has a row, and `no MCP servers` when your config has no server. When opencode does not give the server list, `MCP` shows `no calls yet`, and the title row shows no numbers.

### The calls

The count includes the calls in progress, the failed calls, and the interrupted calls. It also includes the calls of the subagents of each level, and each call that a Code Mode script makes. A Code Mode script is a script that the agent runs with the `execute` tool of opencode.

A left click on a server with `+` opens it. You can open more than 1 server. A server with no `+` has no call and no error text. An open server shows its full error text, then 1 row for each tool that the session or a subagent called:

```text
  󰅙  postgres               failed  −
     Connection closed
  󰗡  playwright                 ×5  −
     browser_click       1 failed  ×2
     browser_navigate              ×3
```

The tool with the newest call is first. While a call of a tool runs, the name of the tool has the warning color. The count of failed calls does not include the interrupted calls.

When only subagents called a tool, `@` and the agent name show before the counts:

```text
     search_issues       @explore  ×2
     get_file_contents             ×1
```

When 2 or more subagents called the tool, the row shows the name of the agent that called it first. When your session also called the tool, the row shows no agent name, also when that call failed. While a call of the tool runs, the agent name does not show.

When 2 server names differ only in special characters, for example `my docs` and `my.docs`, opencode gives their tools the same names. The calls then count for the first server.

### The servers that are not used

The last row gives the number of the connected or disabled servers with no call. It does not show when each server has a row above it. A left click opens the list of these servers, from A to Z:

```text
  3 not used                        −
  󰗡  linear        project · 23 tools
  󰍷  sentry                user · off
  󰍷  slack               config · off
```

The first text at the right tells which config file has the server:

| Text      | Where the config file is                                                                 |
| --------- | ---------------------------------------------------------------------------------------- |
| `user`    | In your opencode config folder                                                           |
| `project` | In the session folder or in a parent folder, or in the `.opencode` folder of one of them |
| `config`  | In a different folder                                                                    |
| No text   | The Plugin does not know the file, for example for a server from an environment variable |

When more than 1 config file has the server, the text is for the file that opencode uses last.

The second text tells how many tools a connected server gives the agent. Thus you find a server that adds many tools with no use. A disabled server shows `off`. A new server can show `0 tools` for approximately 1 second, because opencode adds the tools a short time after the connection.

The Plugin reads the opencode config only for the server names and the file paths. It keeps no other value of the config, for example no secret in `environment` or `headers`.

### The folded title row of `MCP`

When folded, the title row shows the number of servers in each of these states, and the count of all calls:

```text
▶ MCP:    󰪣  1  󰅙  1  󰀨  1  󰐾  1  ×22
```

The servers with a call in progress are first. Such a server does not count in its state. The servers with `failed`, `sign in`, and `connecting` follow. The count of all calls also includes the calls of the servers whose row shows a state and no count.

## `Agents & shells`

`Agents & shells` shows the running subagents, the background shells, and the ended subagents. The title row shows the number of the running subagents and shells. When no subagent and no background shell runs, `Agents & shells` shows `nothing running`.

### The running subagents

`Agents & shells` shows 1 row for each subagent that runs, with its name, its agent name, and its elapsed time. The number at the right of `subagents` also counts the rows that the closed list hides:

```text
▼ Agents & shells:          4 running

  󰚩  subagents                      4
  󰪟  Map the auth fl… explore  1m 24s
  └ 󰪟  Read the token c… explore  30s
    └ 󰪟  Find the tests  general  15s
  󰪟  Review the API of…  general  50s
```

The oldest subagent is first. `└` shows a subagent that the subagent above it started. When the subagent that started it does not run, the row has no `└`. The time is the elapsed time of the current run. When a subagent runs again, the time starts again. An agent name has a maximum of 10 columns.

A left click on a subagent opens its session. opencode draws no sidebar in the session of a subagent. To go back to the session that started the subagent, press `esc`. The key `up` also goes back, but only while you select the first row of the opencode picker. On each other row, `up` selects the row above.

### The background shells

Below the subagents, `Agents & shells` shows 1 row for each background shell of your session and of its subagents:

```text
  󰆍  shells                         2
  󰪟  bun test --watch          5m 12s
  󰪟  bun run typecheck  @explore  18s
```

The oldest shell is first. The row shows the command and the elapsed time. `@` and the agent name show that a subagent started the shell. A line break in a command shows as a space.

| Shell                                            | Row |
| ------------------------------------------------ | --- |
| A shell that the agent started in the background | Yes |
| A foreground shell that moved to the background  | Yes |
| A foreground shell. The agent waits for its end  | No  |
| A `!command` that you run in the prompt          | No  |
| A shell that ended                               | No  |

### The output of a shell

A left click on a shell opens a dialog with its command, its state, and its live output:

```text
Shell output                                  Running  esc

bun test --watch

PASS test/rows.test.ts
PASS test/options.test.ts
```

The dialog stays open after the shell ends, so you can read the last lines and the state:

| State             | What it means                                                  |
| ----------------- | -------------------------------------------------------------- |
| `Running`         | The shell runs                                                 |
| `Exited · code 3` | The shell ended, with its exit code                            |
| `Exited`          | The shell ended with no exit code, for example after a signal  |
| `Timed out`       | opencode stopped the shell, because the shell ran for too long |
| `Killed`          | A user or an agent stopped the shell                           |

The dialog shows the last 64 KiB of the output. When the shell wrote more, the dialog shows `Earlier output omitted · showing recent output`. The output follows the newest line until you scroll up:

| Key                  | What it does                                 |
| -------------------- | -------------------------------------------- |
| `up`, `down`         | Scrolls 1 row. The mouse wheel also scrolls  |
| `pageup`, `pagedown` | Scrolls 1 page                               |
| `home`               | Goes to the oldest row                       |
| `end`                | Goes to the newest row, and follows it again |
| `esc`                | Closes the dialog                            |

The dialog only reads. It cannot stop the shell.

### The ended subagents

When a subagent ends, it moves to the list of the ended subagents. The last row of `Agents & shells` gives the number of the ended subagents and the number of the failed subagents. The number of the failed subagents does not show when no subagent failed. A left click on this row opens the list:

```text
  5 ended · 1 failed                −
  󰄳  Compare the tw… general · 3m 11s
  󰅙  Check the Windows… explore · 34s
     Rate limit exceeded: retry afte…
  󰄳  Find the config l… explore · 48s
  󰍷  Rewrite the README general · 12s
                               ↓ more
```

| Icon | How the last run of the subagent ended |
| ---- | -------------------------------------- |
| `󰄳`  | The subagent completed its work        |
| `󰅙`  | The subagent failed                    |
| `󰍷`  | You or opencode stopped the subagent   |

The newest end is first. The time is the length of the last run. When a subagent runs again, it goes back to the running subagents. The row does not show until a subagent ends.

The reason of a failure shows in 1 row below the name, in the error color. This row does not count for the row limit. A left click on a subagent or on its reason opens its session, where you can read the full error.

### The folded title row of `Agents & shells`

When folded, the title row still shows the work and the failures:

```text
▶ Agents & shells:      󰪟 󰚩 4 󰆍 2 󰅙 1
```

| Icon | What it means                                                                     |
| ---- | --------------------------------------------------------------------------------- |
| `󰪟`  | A subagent or a background shell runs. This mark has no number                    |
| `󰚩`  | The number of the running subagents, with those that a different subagent started |
| `󰆍`  | The number of the background shells, with the shells of the subagents             |
| `󰅙`  | The number of the failed subagents                                                |

## Toasts

The Plugin shows a toast when a subagent starts or finishes, and when a background shell starts, finishes, or fails:

| Title             | Message                  | When                                                                                              |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| `General started` | `Review the API`         | A subagent starts, or runs again. The title has the display name of its agent.                    |
| `General done`    | `Review the API · 42s`   | A subagent finishes. The time is that of its last run.                                            |
| `Shell started`   | `npm test`               | A background shell starts, or a foreground shell moves to the background.                         |
| `Shell done`      | `npm test · 12s`         | A background shell ends with the exit code 0, or with no exit code.                               |
| `Shell failed`    | `npm test · exit code 3` | A background shell ends with a different exit code. After a timeout, the message has `· timeout`. |

These events give no toast of the Plugin:

- A subagent fails. opencode shows its own toast `Session failed`. For a usage limit of the free models or of OpenCode Go, and for no access to OpenCode Go, opencode also shows no toast. The reason then shows in [the list of the ended subagents](#the-ended-subagents).
- You or the agent stops a subagent or a shell.
- The subagent or the shell is not from the session on the screen or from its subagents.

The toasts have these rules:

- **Time:** the Plugin shows a maximum of 1 toast in 2 seconds, so that you can read each toast. It also waits 2 seconds after the opencode toast `Session failed`.
- **Merge:** the toasts that wait merge when they have the same event. For example, `4 subagents started` has the message `Review the tests, Find the callers, …`. Subagents and shells do not merge with each other.
- **Sequence:** the failures show first, then the finishes, then the starts. When a subagent or a shell ends before its start toast shows, that start toast does not show.
- **Change of the session:** when you open a different session or a page with no session, the toasts that wait go away.
- **Shell that moved to the background:** the time in the toast is the time since the move. The row in the Sidebar shows the time since the start of the command.
- **Length:** a name or a command has a maximum of 60 columns.

The toasts also show while you do not see `Agents & shells`: in the session of a subagent, while opencode hides the sidebar, with `Agents & shells` off, and with `sidebar: false`. Only [the option `toasts`](settings.md#options-of-one-sidebar-plugin) turns them off. When you turn them off, the toasts that wait go away.

The option `toasts` does not change the other toasts of the Plugin: the warnings for incorrect options and for [External Sidebar plugins](../authors/external-sidebar-plugins.md#toasts), and the errors for settings and fold states that the Plugin did not save.

## Resume and revert

### After a resume

After a resume, opencode holds only the newest messages of the session. The Plugin loads the older messages of the session and of its subagents. You do not wait, because the Sidebar changes when older messages arrive:

- `Speed` adds the older turns to the chart.
- `Todo` shows `no tasks yet` until the Plugin finds the last list.
- `Skills` adds the older skills. A row can then move down, because the position comes from the first use of the skill.
- `MCP` adds the older calls to the counts.
- `Agents & shells` first shows each ended subagent that opencode has. The subagents of other subagents and the reasons of the failures can show later. The subagents of removed messages go away.

The Plugin does not load the messages of a subagent that a Code Mode script started. The reason of its failure thus does not always show after a resume.

When a request for older messages fails, no toast shows. The Sidebar plugins then show only the data that the Plugin has.

When you come back to a session after some time, the values that you saw stay on the screen. A skill load or an MCP call that was in progress can be absent until the Plugin has the new messages.

A compaction removes no skill from `Skills` and no call from `MCP`.

### While a revert is active

A revert hides messages. Each Sidebar plugin then shows only the data from before the hidden messages:

- `Context` and `Speed` show the values from before these messages.
- `Todo` shows the list from before these messages. When the revert hides each list of the session, `Todo` shows `no tasks yet`, also with the `todowrite` tool off.
- `Skills` and `MCP` do not count the skills and the calls in these messages. They also do not count those of a subagent that these messages started.
- `Agents & shells` does not show the ended subagents that these messages started. It still shows each running subagent and each background shell.

When you cancel the revert, the hidden data shows again. After a new prompt completes the revert, the data stays hidden. An ended subagent that a Code Mode script started always shows, because no message of the session starts it.
