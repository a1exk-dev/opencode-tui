# opencode-status-sidebar

An opencode 2 plugin that replaces the opencode sidebar with its own **Sidebar** of foldable **Sidebar plugins**.

## Language

**Plugin**:
An npm package that opencode loads, for example this project. The word alone never names a **Sidebar plugin**.
_Avoid_: Mod

**TUI part**:
The part of this **Plugin** that runs in the terminal UI of opencode and draws the **Sidebar**.
_Avoid_: Sidebar part, client part

**Server part**:
The part of this **Plugin** that runs in the opencode server and gives server data to the **TUI part**. It draws nothing.
_Avoid_: Backend, server plugin

**Sidebar**:
The area at the side of the opencode session screen that this **Plugin** draws. It holds the **Header**, the **Sidebar plugins**, and, below them, the versions footer. The Sidebar is not a **Sidebar plugin**.
_Avoid_: Panel

**Header**:
The fixed rows at the top of the **Sidebar** that show the path and the git state. The Header has no title row and does not fold. It is not a **Sidebar plugin**.
_Avoid_: Git plugin, git section

**Sidebar plugin**:
One foldable widget in the **Sidebar**, with a title row and a body, for example the todo list or the context window.
_Avoid_: Section, widget, panel

**Built-in Sidebar plugin**:
A **Sidebar plugin** that ships with this **Plugin**.
_Avoid_: Internal plugin, default plugin

**External Sidebar plugin**:
A **Sidebar plugin** that a user adds and that does not ship with this **Plugin**. The author can be the user or a different person.
_Avoid_: Third-party plugin, custom plugin

**Current session**:
The session on the screen. It can also be the session of a subagent.
_Avoid_: Active session, open session

**Session family**:
A main session and its subagents of each level. All sessions of one Session family have the same main session.
_Avoid_: Session tree

**Ended subagent**:
A subagent that does not run and whose last known run has a result: done, failed, or stopped. When it runs again, it is not an Ended subagent anymore.
_Avoid_: Finished subagent, completed subagent, inactive subagent

**Background shell**:
A command that runs while the agent that started it continues its work. A foreground shell becomes a Background shell when it moves to the background, and a `!command` of the user is never one.
_Avoid_: Background job, background command, background task

**Used skill**:
A skill that the **Current session** or one of its subagents loaded or tried to load. A skill with only failed loads is also a Used skill.
_Avoid_: Loaded skill, active skill

**Available skill**:
A skill that opencode offers in the session and that is not a **Used skill**.
_Avoid_: Unused skill, remaining skill

**Source**:
The place where a **Used skill**, an **Available skill**, or the config of an MCP server comes from, for example the user or the project. The Source of a skill can also be an MCP server.
_Avoid_: Origin, provider

**Row limit**:
The number of items that a closed long list of a **Sidebar plugin** shows before `↓ more`.
_Avoid_: Max rows, list size

**Settings view**:
The dialog in which the user changes the settings of this **Plugin**.
_Avoid_: Menu, config screen
