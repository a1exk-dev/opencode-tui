# Author guide for External Sidebar plugins

[Back to the docs index](../../README.md#docs)

This guide is the reference for the author of an External Sidebar plugin. An External Sidebar plugin is a Sidebar plugin that your own Plugin adds to the Sidebar of opencode-status-sidebar.

A user finds the [installation](../users/installation.md#external-sidebar-plugins) and the [options](../users/settings.md#options-and-sequence-of-an-external-sidebar-plugin) in the user pages.

To start a new Plugin, use the [template repo](https://github.com/a1exk-dev/opencode-status-sidebar-plugin-template). Its README gives the steps from the template to a release.

## Requirements

- **opencode:** the minimum version is 2.5.1. The register function does not examine the version of opencode, so tell your users the minimum version.
- **opencode-status-sidebar:** the user must install it. Your Plugin does not contain the Sidebar.
- **Font:** the marks need a Nerd Font in the terminal of the user.

## Example

This Plugin adds the External Sidebar plugin `Weather`:

```tsx
import {
  ListRow,
  LongList,
  registerSidebarPlugin,
  rowLimitSetting,
} from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin } from '@opencode/plugin/tui';

const cities = [
  { id: 'oslo', name: 'Oslo', temperature: '3C' },
  { id: 'lima', name: 'Lima', temperature: '19C' },
];

export default Plugin.define({
  id: 'acme.weather-plugin',
  setup: (context) => {
    registerSidebarPlugin(context, {
      id: 'acme.weather',
      title: 'Weather',
      settings: { rowLimit: rowLimitSetting() },
      create: ({ settings }) => ({
        render: () => (
          <LongList each={cities} idOf={(city) => city.id} limit={settings.rowLimit()}>
            {(city) => <ListRow mark="done" name={city().name} detail={city().temperature} />}
          </LongList>
        ),
        count: () => String(cities.length),
      }),
    });
  },
});
```

The Sidebar draws it in this form:

```text
▼ Weather:                         2

  󰄳  Oslo                         3C
  󰄳  Lima                        19C
```

## Package

All code for an author comes from `@a1exk-dev/opencode-status-sidebar/sdk`. There is no second npm package.

- **Dev dependency:** your build copies the code of `/sdk` into your own `dist/tui.js`. Put `@a1exk-dev/opencode-status-sidebar` only into `devDependencies`.
- **New look:** a new look of a shared part reaches your External Sidebar plugin only after a new build by you. Build with the new version of `/sdk`, and then publish.
- **Compatibility:** the names, the props, and the types of `/sdk` stay compatible in one major version. The exact look can change in each release, for example the glyph of `done`.
- **One for each package:** put one External Sidebar plugin into each package. The user can then install, update, and turn off each one separately. More than one call of the register function also works.

## Register function

`registerSidebarPlugin(context, plugin)` adds one External Sidebar plugin. `context` is the Plugin Context that `setup` of your Plugin gets. Your Plugin can start before or after opencode-status-sidebar.

- **End:** the External Sidebar plugin goes away when opencode ends your Plugin. This occurs at a hot reload, after a failed `setup`, and when the user turns your Plugin off. You write no cleanup for it.
- **Error in `setup` at a hot reload:** opencode removes the new version and keeps the previous version. The Sidebar thus continues to show the previous External Sidebar plugin until you correct the error. `/plugins` shows the error.
- **Earlier end:** the function gives back a remove function. Call it to remove the External Sidebar plugin earlier. A second call does nothing.
- **Errors:** the function does not throw for an incorrect External Sidebar plugin. The user sees [a warning toast](#warnings-for-an-incorrect-external-sidebar-plugin).

In this example, a click on the text removes the External Sidebar plugin until your Plugin starts again:

```tsx
import { ClickItem, registerSidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin } from '@opencode/plugin/tui';

export default Plugin.define({
  id: 'acme.tip-plugin',
  setup: (context) => {
    const remove = registerSidebarPlugin(context, {
      id: 'acme.tip',
      title: 'Tip',
      create: () => ({
        render: () => (
          <ClickItem onClick={() => remove()}>
            {(nameColor) => <text fg={nameColor()}>Press ctrl+p for the commands.</text>}
          </ClickItem>
        ),
      }),
    });
  },
});
```

## Contract

An External Sidebar plugin has these fields. Their type is `SidebarPlugin`:

| Field      | Value                                                                                 |
| ---------- | ------------------------------------------------------------------------------------- |
| `id`       | The [id](#ids).                                                                       |
| `title`    | The text of the title row. It must not be empty. The Sidebar adds `:` after it.       |
| `settings` | Optional. Your own [settings](#settings).                                             |
| `create`   | A function that gets [the input](#input-of-create) and gives [the content](#content). |

### Input of `create`

| Field       | Value                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `sessionID` | A function that gives the id of the current session. It notifies a Solid reader.                |
| `settings`  | One function for each of your settings. It gives the current value and notifies a Solid reader. |

Read all other data from the Plugin Context, for example `context.data`. In `create`, in the functions of the content, and in your components, `usePlugin()` of `@opencode/plugin/tui` gives the Plugin Context of your own Plugin.

### Content

`create` gives an object with these functions. Its type is `SidebarPluginContent`:

| Function  | What it draws                                                   | When it shows                            |
| --------- | --------------------------------------------------------------- | ---------------------------------------- |
| `render`  | The body.                                                       | The External Sidebar plugin is expanded. |
| `count`   | Optional. A string or an element at the right of the title row. | The External Sidebar plugin is expanded. |
| `summary` | Optional. A string or an element at the right of the title row. | The External Sidebar plugin is folded.   |

The Sidebar draws a string of `count` and `summary` in the muted color. An element has its own colors.

This example shows if opencode works in the current session:

```tsx
import type { SidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { ListRow } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { usePlugin } from '@opencode/plugin/tui';

export const sessionStatus: SidebarPlugin = {
  id: 'acme.session-status',
  title: 'Session',
  create: ({ sessionID }) => {
    const { data } = usePlugin();
    // The value is `idle` or `running`.
    const status = () => data.session.status(sessionID());
    return {
      render: () => <ListRow name="Status" detail={status()} />,
      summary: status,
    };
  },
};
```

### Time of the calls

- The Sidebar calls `create` when it adds the External Sidebar plugin. A fold and a change of the sequence do not call `create` again.
- The Sidebar can end the content and call `create` again. This occurs, for example, after a hot reload or when the user turns the External Sidebar plugin off and on. Keep data that must stay in `setup`.
- A fold ends the elements of `render`, and the next expand calls `render` again. Keep a state that must stay after a fold in `create`.
- `create` runs in a Solid owner. Use `onCleanup` in `create` to stop your own work, for example a timer.

### Errors in your code

The Sidebar shows an error of `create`, `render`, `count`, or `summary` in the body, for example `Error: No answer from the server`. When the External Sidebar plugin is folded, the title row shows `Error`. All other Sidebar plugins continue to draw.

## Ids

The id identifies the External Sidebar plugin in the options and in the saved values of the user.

- It has 2 or more parts with a dot between them, for example `acme.weather`.
- Each part has only lowercase letters, digits, and hyphens.
- The first part is not `opencode`. Use your own name or the name of your organization.

Do not change the id after the first release. The settings, the position, and the fold state of the user belong to the id.

When 2 External Sidebar plugins have the same id, only the newest one shows. When the newest one goes away, the older one shows again.

The id of your Plugin is a different value. The user needs the id of your Plugin to turn the Plugin off, so give the 2 ids in your README.

## Settings

A setting is a list of values with a default. The user changes it in the settings view or in `cli.json`. A change applies at once, because each function in the input `settings` notifies a Solid reader.

The field `settings` has one member for each setting. The name of the member is also the name of the option in `cli.json`:

- The name has only letters and digits, and it starts with a lowercase letter.
- The name is not `enabled` or `startState`. Each Sidebar plugin has these 2 settings, and you cannot change their defaults. A new External Sidebar plugin is on and expanded.

Make each setting with one of these functions:

| Function          | Values                                                         | What you give                        |
| ----------------- | -------------------------------------------------------------- | ------------------------------------ |
| `toggleSetting`   | `true` and `false`                                             | `label`, `help`, `default`           |
| `choiceSetting`   | Your own list of strings, of numbers, or of the two together   | `label`, `help`, `values`, `default` |
| `rowLimitSetting` | The whole numbers from 1 to 20, and `"all"`. The default is 4. | Nothing                              |

- `label` is the name of the setting in the settings view.
- `help` tells what the setting does. The settings view has space for 56 columns.
- `values` has the values in the sequence in which the user goes through them. `default` must be one of them.
- Use the name `rowLimit` for the row limit, as the Built-in Sidebar plugins do.

This example has a choice, and a setting that is on or off:

```tsx
import {
  choiceSetting,
  ListRow,
  registerSidebarPlugin,
  toggleSetting,
} from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin } from '@opencode/plugin/tui';

export default Plugin.define({
  id: 'acme.units-plugin',
  setup: (context) => {
    registerSidebarPlugin(context, {
      id: 'acme.units',
      title: 'Weather',
      settings: {
        unit: choiceSetting({
          label: 'Unit',
          help: 'The unit of the temperature.',
          values: ['celsius', 'fahrenheit'],
          default: 'celsius',
        }),
        wind: toggleSetting({
          label: 'Wind',
          help: 'Shows the speed of the wind.',
          default: false,
        }),
      },
      create: ({ settings }) => ({
        render: () => (
          <ListRow
            name="Oslo"
            detail={[settings.wind() ? '5 m/s' : '', settings.unit() === 'celsius' ? '3C' : '37F']}
          />
        ),
      }),
    });
  },
});
```

An incorrect value in `cli.json` gives a warning toast, and the setting then uses its saved value or its default.

### Free text

A setting cannot hold free text, for example the name of a city. Read free text from the options of your own Plugin. The user gives these options in the entry of your Plugin in `cli.json`:

```json
{
  "plugins": [{ "package": "@acme/opencode-weather", "options": { "city": "Oslo" } }]
}
```

`context.options` gives these options. opencode does not examine them, so examine the type of each value:

```tsx
import { ListRow, registerSidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Plugin } from '@opencode/plugin/tui';

export default Plugin.define({
  id: 'acme.city-plugin',
  setup: (context) => {
    const option: unknown = context.options['city'];
    const city = typeof option === 'string' ? option : 'Lima';
    registerSidebarPlugin(context, {
      id: 'acme.city',
      title: 'City',
      create: () => ({ render: () => <ListRow name={city} /> }),
    });
  },
});
```

These options do not show in the settings view.

## Shared parts

The Built-in Sidebar plugins use the same shared parts. A shared part and `useTheme` work only inside the Sidebar: in `create`, in the functions of the content, and in your components. In a different place, they throw an error.

Each text of `ListRow`, `ClosedList`, and `Tally` is a string or a `Label`. A `Label` is an object with `text` and `color`. The name in a `ListRow` as a string has the main text color. Each other string has the muted color.

### `Mark` and `MARK_COLUMNS`

`Mark` draws the mark of an item, with 2 spaces after it. `ListRow` and `Tally` draw their marks themselves.

| Prop   | Value                                                                                     |
| ------ | ----------------------------------------------------------------------------------------- |
| `mark` | A state, or your own glyph as an object with `glyph` and `color`. The type is `ItemMark`. |

These are the states:

| State               | Use it for                                                                             |
| ------------------- | -------------------------------------------------------------------------------------- |
| `done`              | An item with a good result.                                                            |
| `waiting`           | An item that did not start.                                                            |
| `failed`            | An item with an error.                                                                 |
| `off`               | An item that the user or opencode turned off or stopped.                               |
| `in-progress`       | An item with work that runs now. This mark moves while the opencode animations are on. |
| `in-progress-still` | An item in progress while no work runs. This mark does not move.                       |

`MARK_COLUMNS` is the number of columns before the name of an item: the mark and its 2 spaces. Use it to put a text below the name:

```tsx
import { ListRow, MARK_COLUMNS, useTheme } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function FailedBuild(props: { readonly name: string; readonly reason: string }) {
  const theme = useTheme();
  return (
    <>
      <ListRow mark="failed" name={props.name} />
      <box paddingLeft={MARK_COLUMNS}>
        <text fg={theme.text.feedback.error.base}>{props.reason}</text>
      </box>
    </>
  );
}
```

### `ListRow`

`ListRow` draws one item in 1 row: the mark, the name, and the details at the right edge. When the row is too narrow, the end of the name gets shorter, with `…`. The details stay complete.

| Prop        | Value                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------- |
| `name`      | The name of the item.                                                                             |
| `mark`      | Optional. The same value as for `Mark`. With no mark, the row starts with the name.               |
| `detail`    | Optional. One text or a list of texts. An empty text does not show.                               |
| `detailGap` | Optional. The text between 2 details, for example 1 space. The default is 2 spaces.               |
| `lead`      | Optional. A text before the mark, for example `└ ` for an item that belongs to the item above it. |
| `struck`    | Optional. `true` strikes through the name.                                                        |

```tsx
import { ListRow, useTheme } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function BuildRow(props: { readonly name: string; readonly errors: number }) {
  const theme = useTheme();
  return (
    <ListRow
      mark={props.errors === 0 ? 'done' : 'failed'}
      name={props.name}
      detail={[{ text: `${props.errors} errors`, color: theme.text.feedback.error.base }, '2m']}
    />
  );
}
```

### `LongList`

`LongList` draws 1 row for each item. With more items than the limit, it shows the first items and `↓ more`. A left click on `↓ more` opens the full list, and a left click on `↑ less` closes it.

| Prop       | Value                                                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| `each`     | The items.                                                                                                              |
| `idOf`     | A function that gives the id of an item. Each id must occur only 1 time in the list.                                    |
| `limit`    | The value of the row limit setting: a number or `"all"`. The type is `RowLimit`.                                        |
| `children` | A function that draws the row of an item. It gets a function that gives the newest object of the item.                  |
| `state`    | Optional. The type is `OpenState`: an object with `open` and `onToggle`. With no `state`, the list keeps its own state. |

- The row of an item stays while its id is the same, also when new data gives new objects. Call `item()` in the JSX, so that the row shows the newest data.
- The state of the list itself goes away with the list, for example at a fold. To keep the list open after a fold, make the state in `create` and give it in `state`.

```tsx
import type { SidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { ListRow, LongList } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { createSignal } from 'solid-js';

const branches = ['main', 'develop', 'feature/login'];

export const branchList: SidebarPlugin = {
  id: 'acme.branches',
  title: 'Branches',
  create: () => {
    const [open, setOpen] = createSignal(false);
    const onToggle = () => {
      setOpen(!open());
    };
    return {
      render: () => (
        <LongList
          each={branches}
          idOf={(branch) => branch}
          limit={2}
          state={{ open: open(), onToggle }}
        >
          {(branch) => <ListRow name={branch()} />}
        </LongList>
      ),
    };
  },
};
```

### `ClosedList`

`ClosedList` draws a blank row and a row with a text and `+`. A left click on that row opens the list below it. Use it for items that are less important. With no items, it draws nothing.

It has the props `each`, `idOf`, `limit`, and `children` of [`LongList`](#longlist), and these props:

| Prop     | Value                                                                                         |
| -------- | --------------------------------------------------------------------------------------------- |
| `text`   | One text or a list of texts for the row. The texts of a list follow each other with no space. |
| `onOpen` | Optional. A function that runs each time the user opens the list.                             |

```tsx
import { ClosedList, ListRow } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function OldBuilds(props: { readonly names: ReadonlyArray<string> }) {
  return (
    <ClosedList
      text={`${props.names.length} old builds`}
      each={props.names}
      idOf={(name) => name}
      limit="all"
    >
      {(name) => <ListRow mark="done" name={name()} />}
    </ClosedList>
  );
}
```

### `ClickItem`

`ClickItem` makes an item that opens something with a left click. The action runs when the button goes up. While the pointer is on the item, the item has a background.

| Prop       | Value                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| `onClick`  | The action.                                                                                          |
| `children` | A function that draws the item. It gets the function `nameColor`, which gives the color of the name. |

While the pointer is on the item, `nameColor` gives the main text color, `theme.text.base`. Else `nameColor(color)` gives `color`, and `nameColor()` gives the main text color.

The user can have version 1.0.0 of opencode-status-sidebar, which gives no background to `ClickItem`. While the pointer is on the item, `nameColor` then gives the accent color, and the item has no background.

```tsx
import { ClickItem, ListRow } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function CityItem(props: { readonly name: string; readonly onOpen: () => void }) {
  return (
    <ClickItem onClick={() => props.onOpen()}>
      {(nameColor) => <ListRow name={{ text: props.name, color: nameColor() }} />}
    </ClickItem>
  );
}
```

### `Tally`

`Tally` draws marks with their counts next to each other. Use it in `summary`.

| Prop    | Value                                                                                                    |
| ------- | -------------------------------------------------------------------------------------------------------- |
| `items` | The items. The type of an item is `TallyItem`: a text, or an object with `mark` and an optional `count`. |
| `short` | Optional. The items that replace `items` when `items` do not fit next to the title.                      |

- An item with the `count` 0 does not show.
- The items with `in-progress` or `in-progress-still` are always first. The other items keep their sequence.
- In a narrow title row, the gaps get shorter first.

```tsx
import { Tally } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function BuildSummary(props: { readonly running: number; readonly failed: number }) {
  return (
    <Tally
      items={[
        { mark: 'in-progress', count: props.running },
        { mark: 'failed', count: props.failed },
      ]}
      short={[String(props.running + props.failed)]}
    />
  );
}
```

### `Percentage`

`Percentage` draws a number with `%` in the success, warning, or error color. A low value has the success color, and a high value has the error color.

| Prop     | Value                                                                             |
| -------- | --------------------------------------------------------------------------------- |
| `value`  | The number, usually from 0 to 100. Round it, because `Percentage` does not round. |
| `prefix` | Optional. A text before the number in the same color, for example `~`.            |

```tsx
import { Percentage } from '@a1exk-dev/opencode-status-sidebar/sdk';

export function DiskUse(props: { readonly used: number; readonly total: number }) {
  return <Percentage value={Math.round((props.used / props.total) * 100)} />;
}
```

### `useTheme`

`useTheme()` gives the colors of the Sidebar. The names are the names of the opencode theme, and the type is `SidebarTheme`:

| Color                                                                                                    | Use it for                                          |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `theme.text.base`                                                                                        | The names of the items.                             |
| `theme.text.muted`                                                                                       | The details and the empty state.                    |
| `theme.text.faint`                                                                                       | A text that is less important than a detail.        |
| `theme.text.feedback.success.base`, `theme.text.feedback.warning.base`, `theme.text.feedback.error.base` | A good result, work in progress, and an error.      |
| `theme.hue.accent[500]`                                                                                  | A part that stands out, for example the newest bar. |
| `theme.border.base`                                                                                      | A line.                                             |

A color of the opencode theme can have too little contrast on the background of the Sidebar. `useTheme()` then gives a corrected color, so its value can be different from the value in the opencode theme:

- `theme.text.base` never changes.
- A weak accent becomes `theme.text.base`.
- A weak success color can become the color for added lines in a diff. A weak error color can become the color for removed lines.
- Each other weak color keeps its hue and becomes lighter or darker.

With a transparent background, `useTheme()` gives the colors of the opencode theme. Also with a transparent background, `theme.hue.accent[500]` starts from the full accent of the opencode theme, `hue.accent[400]`, so it can differ from `hue.accent[500]` of that theme.

Read a color in the JSX, for example `fg={theme.text.muted}`. The color then changes when the user changes the theme. A color that you store in a variable outside the JSX does not change.

## Rules of the look

Obey these 6 rules, so that your External Sidebar plugin agrees with the Built-in Sidebar plugins:

1. **Empty state:** with no data, the body shows 1 muted line in lowercase with no period, for example `no tasks yet`.
2. **`count`:** use a short muted text with no moving mark, for example `3/12`.
3. **`summary`:** use a `Tally`, or 1 short value.
4. **Work in progress:** use the mark `in-progress` only while work runs. Else use `in-progress-still`.
5. **Own glyphs:** use a Nerd Font glyph with 1 column.
6. **Colors:** take each color from `useTheme()`.

This example obeys rules 1, 2, and 6:

```tsx
import type { SidebarPluginContent } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { ListRow, LongList, useTheme } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { Show } from 'solid-js';

type Task = { readonly id: string; readonly name: string; readonly done: boolean };

export function taskContent(tasks: () => ReadonlyArray<Task>): SidebarPluginContent {
  const theme = useTheme();
  return {
    render: () => (
      <Show when={tasks().length > 0} fallback={<text fg={theme.text.muted}>no tasks yet</text>}>
        <LongList each={tasks()} idOf={(task) => task.id} limit={4}>
          {(task) => <ListRow mark={task().done ? 'done' : 'waiting'} name={task().name} />}
        </LongList>
      </Show>
    ),
    count: () => `${tasks().filter((task) => task.done).length}/${tasks().length}`,
  };
}
```

## Types

`/sdk` also exports these types:

| Type                   | What it is                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `SidebarPlugin`        | An External Sidebar plugin. Its parameter gives the type of each setting, for example `SidebarPlugin<{ rowLimit: RowLimit }>`. |
| `PublicInput`          | The field `sessionID` of the input of `create`.                                                                                |
| `SidebarPluginContent` | The result of `create`.                                                                                                        |
| `Setting`              | One setting. The functions for the settings give this type.                                                                    |
| `SettingValue`         | A value of a setting: a boolean, a number, or a string.                                                                        |
| `OwnValues`            | The type of each setting, by its name.                                                                                         |
| `NoValues`             | The `OwnValues` of an External Sidebar plugin with no settings.                                                                |
| `OwnSettings`          | The field `settings` of an External Sidebar plugin.                                                                            |
| `OwnReaders`           | The field `settings` of the input of `create`.                                                                                 |
| `RowLimit`             | The value of the row limit: a number or `"all"`.                                                                               |
| `Label`                | A text and its color.                                                                                                          |
| `Glyph`                | Your own glyph and its color.                                                                                                  |
| `State`                | The name of a state of a mark.                                                                                                 |
| `ItemMark`             | A `State` or a `Glyph`.                                                                                                        |
| `MarkItem`             | An item of a `Tally` with a mark.                                                                                              |
| `TallyItem`            | An item of a `Tally`: a `MarkItem`, a string, or a `Label`.                                                                    |
| `OpenState`            | The state of a `LongList` that you keep yourself.                                                                              |
| `SidebarTheme`         | The colors that `useTheme()` gives.                                                                                            |

This example gives the type of a setting to `SidebarPlugin`:

```tsx
import type { RowLimit, SidebarPlugin } from '@a1exk-dev/opencode-status-sidebar/sdk';
import { ListRow, LongList, rowLimitSetting } from '@a1exk-dev/opencode-status-sidebar/sdk';

export const files: SidebarPlugin<{ rowLimit: RowLimit }> = {
  id: 'acme.files',
  title: 'Files',
  settings: { rowLimit: rowLimitSetting() },
  create: ({ settings }) => ({
    render: () => (
      <LongList each={['a.ts', 'b.ts']} idOf={(file) => file} limit={settings.rowLimit()}>
        {(file) => <ListRow name={file()} />}
      </LongList>
    ),
  }),
};
```

## Toasts

You write no code for these toasts. Each of them has the title `opencode-status-sidebar`.

### Warning without opencode-status-sidebar

Without opencode-status-sidebar, an External Sidebar plugin shows no rows. The register function then shows 1 warning toast, 30 seconds after its call. The toast names all External Sidebar plugins:

```text
Weather and Builds need opencode-status-sidebar. Install it, or turn it on in /plugins.
```

- The toast shows a maximum of 1 time for each start of opencode, also after a hot reload.
- The toast does not show when opencode-status-sidebar started before, also when the user then turned it or its option `sidebar` off.
- When the installation of opencode-status-sidebar takes longer than 30 seconds, the toast can show although nothing is incorrect.

### Warnings for an incorrect External Sidebar plugin

opencode-status-sidebar examines each External Sidebar plugin when it arrives. An incorrect one shows no rows, and all other Sidebar plugins continue to draw. These are the warnings:

| Cause                                          | Toast                                                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| A field is incorrect                           | `"acme.weather" has an incorrect "create".`                                                               |
| The name or the form of a setting is incorrect | `"acme.weather" has an incorrect "settings.start-at".`                                                    |
| 2 External Sidebar plugins have the same id    | `2 Sidebar plugins have the id "acme.weather". The newest one shows.`                                     |
| The contract version is too new                | `"acme.weather" needs a newer opencode-status-sidebar. Update opencode-status-sidebar.`                   |
| Support for the contract version ended         | `"acme.weather" is too old for this opencode-status-sidebar. Update the Plugin that adds "acme.weather".` |

## Contract versions

The contract version is a whole number. The register function writes the contract version of your copy of `/sdk` into each External Sidebar plugin. It changes only when an old External Sidebar plugin or an old opencode-status-sidebar can fail.

| Contract version | First release | Last major version | How to change to the next version |
| ---------------- | ------------- | ------------------ | --------------------------------- |
| 1                | 1.0.0         | No end             | None                              |

- **First release** is the first release of opencode-status-sidebar that supports the contract version.
- **Last major version** is the last major version of opencode-status-sidebar that supports the contract version.

This is the time of support:

- Each release of a major version supports all contract versions that this major version supported before.
- A major release can end the support for old contract versions.

After the end of the support, build your Plugin with the new version of `/sdk` and publish it. Until then, a user can [stay on the old major version](../users/installation.md#stay-on-a-major-version).
