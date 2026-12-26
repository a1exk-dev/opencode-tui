# Development

[Back to the docs index](../../README.md#docs)

This file tells you how to set up the project, run the checks, and find the code. For the plugin itself, read the [README](../../README.md). The Operator is the owner of this repo, who controls the project and its agents.

## Set up the project

Select one of the 2 setup routes.

### Route 1: Docker only

You need Docker with Compose. You do not need Node or bun on your machine.

```sh
git clone https://github.com/a1exk-dev/opencode-status-sidebar.git
cd opencode-status-sidebar
docker compose run --rm dev
```

The last command builds the image, installs the packages, and runs `bun run check`.

### Route 2: bun and Node

You need bun 1.4.4 and Node 26.4 or newer. `packageManager` in `package.json` gives the bun version. `.node-version` gives the Node version for your version manager.

```sh
git clone https://github.com/a1exk-dev/opencode-status-sidebar.git
cd opencode-status-sidebar
bun install
bun run check
```

## Scripts

| Script                   | What it does                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `bun run check`          | Runs `lint`, `format`, `typecheck`, `test`, `spelling`, and `check:versions`. Changes no file.                  |
| `bun run build`          | Writes `dist/` from `src/`. See [Build](#build).                                                                |
| `bun run fix`            | Runs oxfmt and `oxlint --fix`. These tools correct the problems that they can correct.                          |
| `bun run lint`           | Runs oxlint with `@cloudflare/oxlint-config`, type-aware. Reports only.                                         |
| `bun run format`         | Runs oxfmt in check mode. Reports only.                                                                         |
| `bun run typecheck`      | Runs `tsc --noEmit` with TypeScript 7.                                                                          |
| `bun run test`           | Runs the vitest tests on Node.                                                                                  |
| `bun run spelling`       | Runs cspell on the Markdown and source files.                                                                   |
| `bun run check:versions` | Fails when the version pins disagree. See [Version pins](#version-pins).                                        |
| `bun run check:template` | Runs the checks of the template repo with this Plugin. See [Check the template repo](#check-the-template-repo). |
| `bun run images`         | Makes the images of the README. See [Images of the README](#images-of-the-readme).                              |

`bun run check` runs each script, also after a script fails. You see all problems in one run. `bun run check` does not run `check:template` or `images`. CI runs `check:template` in the job [`template`](#ci), and it does not run `images`.

## Container

`compose.yaml` has one service, `dev`. The `Dockerfile` starts from `node:26-slim` and adds the bun 1.4.4 binary.

- `docker compose run --rm dev` runs `bun run check`.
- To run a different command, put the command after `dev`:

  ```sh
  docker compose run --rm dev bun run test
  ```

- Before each command, the entrypoint runs `bun install --frozen-lockfile`.
- The container runs as the `node` user (uid 1000). On Linux, the files that the tools change keep your uid when your uid is 1000.
- A named volume holds `/app/node_modules`. Thus your host `node_modules` and the container `node_modules` stay separate. oxlint and oxfmt ship a different binary for each operating system.

To install the packages again from zero, delete the volume:

```sh
docker compose down --volumes
```

## Version pins

3 files pin the versions of Node and bun. The pins must agree.

| File            | Pin                                               |
| --------------- | ------------------------------------------------- |
| `Dockerfile`    | `ARG NODE_VERSION=26` and `ARG BUN_VERSION=1.4.4` |
| `.node-version` | `26`                                              |
| `package.json`  | `"packageManager": "bun@1.4.4"`                   |

When you change a version, change it in each file. `bun run check:versions` fails when the `Dockerfile` disagrees with `.node-version` or `packageManager`.

## CI

The `ci` workflow runs the checks. Each push to a branch starts one run of the checks. A same-repo pull request does not start a second run of the checks.

| Event                                                                         | `check`                                                         | `image`                                |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| Push to a branch with no open pull request, or with only a draft pull request | Runs                                                            | Does not run                           |
| Push to a branch with an open pull request that is not a draft                | Runs                                                            | Runs                                   |
| Push to `main`                                                                | Runs                                                            | Runs                                   |
| A same-repo pull request opens, reopens, or becomes ready for review          | Does not run. The push run reported `check` on the same commit. | Runs                                   |
| A push to a same-repo pull request                                            | Does not run. The push run reports it.                          | Does not run. The push run reports it. |
| A pull request from a fork, not a draft                                       | Runs                                                            | Runs                                   |
| A draft pull request                                                          | Does not run                                                    | Does not run                           |

- `check` sets up bun from `packageManager` and Node from `.node-version`. Then it runs `bun install --frozen-lockfile` and one step for each script: `lint`, `format`, `typecheck`, `test`, `spelling`, `check:versions`, and `build`. `bun run check` does not build.
- `image` builds the image and runs `docker compose run --rm dev`.
- `template` runs [`bun run check:template`](#check-the-template-repo) for each push to `develop` and each pull request into `main`. It is not a required check, because a change of the template repo can also break it.
- In the push run, the `pr` job finds an open pull request that is not a draft for the branch. `image` runs only when the `pr` job finds one, or on `main`.
- A job that does not run never reports the name `check` or `image`. GitHub counts a skipped job as a passed check. Thus a skipped job shows the name `check (skipped)`, `image (skipped)`, or the expression of its name.
- A new push stops the older run of the same branch or pull request. Runs on `main` and `develop` always go to the end.
- The workflows pin each action to a full commit SHA, with the version in a comment. To update an action, find the commit of the new tag and change the SHA and the comment:

  ```sh
  gh api repos/actions/checkout/commits/v7.0.1 --jq .sha
  ```

The other workflows enforce Git Flow. [CONTRIBUTING.md](../../CONTRIBUTING.md#merge-rules) gives the merge rules.

| Workflow        | When it runs                                                              | What it does                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source-branch` | A pull request into `main` opens, changes, reopens, or gets a push        | Passes only `release/X.Y.Z` and `hotfix/<name>` from this repo, with a correct version. See [Version check](#version-check).                      |
| `auto-merge`    | A pull request into `develop` opens, reopens, or becomes ready for review | Turns on squash auto-merge for the Operator's pull requests from this repo that are not drafts.                                                   |
| `back-merge`    | A pull request into `main` merges                                         | Opens or reuses the pull request from `main` into `develop`, and turns on auto-merge with a merge commit. Fails with the fix steps on a conflict. |
| `release`       | A pull request into `main` merges                                         | Makes the tag and the GitHub Release, and publishes to npm. See [Release workflow](#release-workflow).                                            |

### Version check

The `source-branch` job finds the correct version from the branch name and the last `vX.Y.Z` tag. The job compares versions as numbers, so `0.10.0` is higher than `0.9.0`. The job ignores tags of a different form.

| Branch          | Correct version                                                                            |
| --------------- | ------------------------------------------------------------------------------------------ |
| `release/X.Y.Z` | `X.Y.Z`, which must be higher than the last tag. With no tag, each version is correct.     |
| `hotfix/<name>` | The last tag plus 1 patch, for example `1.2.4` after `v1.2.3`. With no tag, the job fails. |

These 2 values must agree with the correct version:

- `version` in `package.json`.
- The heading of the top entry in `CHANGELOG.md`, in the form `## [X.Y.Z] - YYYY-MM-DD`. An `Unreleased` section at the top fails the job.

Each error names the expected value and the actual value. `scripts/release-check.ts` makes the comparison, and `scripts/changelog.ts` reads the top entry.

### Release workflow

`.github/workflows/release.yml` starts when a pull request into `main` merges. When a person closes the pull request without a merge, its jobs do not run. The workflow does not run the checks of the pull request again.

The job `release` runs `scripts/release.ts`, which does these steps:

1. It does the [version check](#version-check) again, with the same functions as `source-branch`. An error stops the job before it makes a tag.
2. It makes the tag `vX.Y.Z` on the merge commit.
3. It makes the GitHub Release `vX.Y.Z`. The text is the changelog entry without its heading and without the link definitions.
4. It writes the version to the job output `version`, for the job `publish`.

The job `release` has only the permission `contents: write`.

After a temporary failure, for example a network error, select "Re-run failed jobs". The second run of `release` makes only the part that is absent, and `scripts/release-parts.ts` finds that part. The version check ignores the tag of this release when that tag is on the merge commit.

A second run of `release` fails when a newer version already has a tag, because the version of the release must be higher than the last tag. Thus correct a failed job `release` before you merge the next release.

The job `publish` starts after `release` passes. It checks out the tag, runs `bun install --frozen-lockfile` and `bun run build`, and then runs `scripts/publish.ts`. The script asks npm for the package and selects one of these actions:

| Answer of npm                         | What the script does                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The package does not have the version | Runs `npm publish`, and then waits up to 10 minutes for npm to show the version.                            |
| The package has the version           | Passes and publishes nothing. Thus a second run of the job is safe.                                         |
| The package is not on npm             | Fails, because the first publish is manual. npm accepts a trusted publisher only for a package that exists. |
| A different npm or network error      | Fails and shows the error. During the wait, the script asks npm again until the time limit.                 |

`scripts/npm-state.ts` reads the answer of npm, and `scripts/publish-plan.ts` selects the action. `scripts/publish-version.ts` publishes and waits. npm caches its answer for 5 minutes for each URL, so `scripts/publish.ts` uses a new URL for each request.

When `npm publish` fails, npm can already have the version, for example when the connection stops after the upload. The script then waits up to 3 minutes for npm to show the version. If npm shows the version, the job passes. Else the job fails, and the log shows the npm error.

When a package has only the npm placeholder `0.0.0-stage`, the script handles the package as not on npm.

The job `publish` has only the permissions `id-token: write` and `contents: read`. The repo holds no npm token, because npm accepts the job as a trusted publisher. npm examines the file name `release.yml`, so do not change this name. `publishConfig` in `package.json` makes the package public and adds the provenance.

No test runs the workflow. The tests examine only the functions that make the decisions.

## Layout

| Path       | Contents                                                                                                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`     | The plugin source. The tests and the build read this folder. `src/tui.tsx` is the entry of the TUI part, and only this entry reads the Plugin Context of this Plugin. `src/server.ts` is the entry of the server part. |
| `dist/`    | The output of `bun run build`. The package ships this folder, and `exports` points `./tui` to `dist/tui.js`, `./server` to `dist/server.js`, and `./sdk` to `dist/sdk.js` and `dist/sdk.d.ts`. Git ignores it.         |
| `test/`    | The vitest tests.                                                                                                                                                                                                      |
| `scripts/` | The scripts of the build, the checks, the workflows, and [the images of the README](#images-of-the-readme), for example `check-version-pins.ts` and `images.ts`.                                                       |

### The 2 parts of the Plugin

| Part            | Entry           | Where it runs                           | Config file that loads it       |
| --------------- | --------------- | --------------------------------------- | ------------------------------- |
| The TUI part    | `src/tui.tsx`   | In the terminal UI of opencode          | `opencode.json` or `cli.json`   |
| The server part | `src/server.ts` | In the opencode server, for each folder | `opencode.json`, not `cli.json` |

The server part registers an RPC, and the TUI part calls it with `client.rpc`. The RPC has 3 methods, and it gives no other data:

| Method       | Answer                                                                     | Without an answer                                                       |
| ------------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `todowrite`  | Tells if the tool list of opencode has `todowrite`                         | `Todo` does not show `todowrite is off`                                 |
| `folders`    | The home, config, and cache folders of the opencode server                 | `Skills` and `MCP` find the sources with the folders of the TUI process |
| `toolCounts` | The number of tools for each namespace of the tool list, with no tool name | `MCP` shows no tool count                                               |

The Sidebar plugins ask for these answers, and the TUI part calls only the methods that a Sidebar plugin asks for. It uses the location of the session on the screen. It calls them again after `config.updated` and `plugin.updated`. It also calls `toolCounts` again at these times:

- After `mcp.status.changed`.
- 1 second after the last `mcp.status.changed`, because opencode adds the tools a short time after this event and sends no event for them.
- When the user opens the list of the MCP servers that are not used.

With the Plugin only in `cli.json`, each call fails, and the TUI part shows no toast.

The 2 parts share only the RPC definition in `src/rpc.ts` and the folder rules in `src/opencode-folders.ts`. The server part must not import OpenTUI, Solid, or a module of the Sidebar, because the server does not draw.

The 2 parts have the same id, so one `-<id>` entry turns off the 2 parts. Do not change the id: opencode uses the id of the TUI part in the file names of the fold state and the saved settings.

## External Sidebar plugins

The [author guide](../authors/external-sidebar-plugins.md) is the reference for authors. This section tells how the code in this repo works.

A different Plugin adds an External Sidebar plugin with an entry in a shared registry. opencode starts the Plugins in a fixed sequence, so the entry can arrive before or after the start of this Plugin.

| File                               | Contents                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------- |
| `src/external/registry.ts`         | The registry and its fixed outer form.                                                  |
| `src/external/contract.ts`         | The contract version, the supported versions, and the form of `plugin`.                 |
| `src/external/external-id.ts`      | The rule that tells the id of an External Sidebar plugin from the id of a Built-in one. |
| `src/external/check-entry.ts`      | The check of an entry, and the texts of its warning toasts.                             |
| `src/external/external-plugins.ts` | The list of the correct entries, which notifies a Solid reader.                         |
| `src/external/register.tsx`        | The register function for authors.                                                      |
| `src/external/absent-check.ts`     | The check that warns the user when this Plugin is absent.                               |

### Subpath `/sdk`

`src/sdk.ts` exports all that an author imports from `@a1exk-dev/opencode-status-sidebar/sdk`: the register function, the shared parts, the settings functions, and their types. This Plugin does not import `src/sdk.ts`.

- The names, the props, and the types are public. A change that breaks one of them is a breaking change. The exact look is not public.
- `test/sdk.test.ts` has the list of the public names. When you add a name, add it to `src/sdk.ts` and to this list.
- Do not export an internal part, for example the rule or the clock.
- A public type must not import a module that needs the types of the host, for example `src/settings/settings.ts`. Else the `.d.ts` files of that module also go into the package.

### Register function

An author adds an External Sidebar plugin with 1 call of `registerSidebarPlugin`. The build of the author copies this function and the shared parts.

- **Entry:** the function adds 1 entry with the contract version of its own copy, and it calls each listener of the registry. 2 calls add 2 External Sidebar plugins.
- **Remove function:** the function gives back `remove`, which removes the entry, stops the wait for the check for this Plugin, and calls each listener. A second call does nothing.
- **End of the author's Plugin:** opencode ends each keymap layer of a Plugin when it ends the Plugin. The function thus adds a keymap layer with no commands, and the end of the layer calls `remove`. The author writes no cleanup.
- **Providers:** `create`, `render`, `count`, and `summary` run inside `PluginContextProvider` with the Plugin Context of the author, and inside the providers of the shared parts. The function takes the values for the shared parts from the field `internal`. The author does not see this field.
- **Errors:** an error in `create` leaves the providers as a value. The function then throws the error again, and the body shows it.
- **Incorrect External Sidebar plugin:** the function does not throw. This Plugin checks the entry and shows the warning toast.

The opencode docs do not promise that the keymap layer ends with the Plugin. Thus do the [check of an External Sidebar plugin](#check-an-external-sidebar-plugin) before each release.

### Check for this Plugin

Without this Plugin, an External Sidebar plugin shows no rows. The register function thus does a check 30 seconds after its call, and it can show [a warning toast](../authors/external-sidebar-plugins.md#warning-without-opencode-status-sidebar).

The check does these steps:

1. When `checked` in the registry is `true`, it does nothing more.
2. It sets `checked` to `true`.
3. When `running` is `false`, it shows 1 toast that names all External Sidebar plugins in the registry.

- **End of `checked`:** `checked` stays `true` until opencode ends. The author guide gives the [effect on the toast](../authors/external-sidebar-plugins.md#warning-without-opencode-status-sidebar).
- **No toast after a start of this Plugin:** this Plugin sets `checked` when it starts. No toast shows when `sidebar` is off, or when the user turns this Plugin off later.
- **End of the wait:** `remove` and the end of the keymap layer stop the wait. A hot reload before the toast starts a new wait of 30 seconds.
- **Cause of the 30 seconds:** opencode starts the Plugins of `cli.json` before its server installs the packages of `opencode.json`. The author guide gives the [effect of a slow installation](../authors/external-sidebar-plugins.md#warning-without-opencode-status-sidebar).
- **Version of opencode:** the register function does not examine it.

### Registry

The registry is on `globalThis`, with the key `Symbol.for('a1exk-dev.opencode-status-sidebar')`. The first Plugin that needs the registry makes it.

```ts
type Entry = { readonly version: number; readonly plugin: unknown };

type Registry = {
  entries: ReadonlyArray<Entry>;
  readonly listeners: Set<() => void>;
  running: boolean;
  checked: boolean;
};
```

| Member      | Rule                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `entries`   | The entries in the sequence of their arrival. To add or remove an entry, set a new list and then call each listener. The entries stay when `sidebar` is off and when this Plugin ends.                 |
| `listeners` | This Plugin adds its listener when it starts and removes it when it ends.                                                                                                                              |
| `running`   | It is `true` while this Plugin runs.                                                                                                                                                                   |
| `checked`   | It is `true` after the check for this Plugin, so that only one author's Plugin warns about an absent Sidebar. This Plugin sets it to `true` when it starts, and it stays `true` when this Plugin ends. |

Do not change the key, the form of the registry, or the 2 members of an entry. Each Plugin has its own copy of this code, possibly from a different version. A change of this outer form stops the External Sidebar plugins of these Plugins, and no toast can tell the user why.

### Contract version

The `version` of an entry is the contract version, a whole number. The contract is all that crosses between the 2 Plugins at run time:

- The `plugin` of the entry.
- The input and the result of `create`, with the settings.
- The theme, the clock, the row background, and the width of the title row in the field `internal`. The row background is optional, because an older version of this Plugin does not give it.

Obey these rules when you change the contract:

1. Increase `CONTRACT_VERSION` only when an old author's Plugin or an old version of this Plugin can fail with the change.
2. Do not increase it for a change of the props of the shared parts. The build of each author copies the shared parts.
3. Keep each version that this Plugin can draw in `SUPPORTED_VERSIONS`. For all other versions, this Plugin does not draw the entry and shows a toast that tells which Plugin to update.
4. For a new version and for the end of an old one, change the [table of the contract versions](../authors/external-sidebar-plugins.md#contract-versions). Add one item with a link to the table to `CHANGELOG.md`.

## Build

opencode draws a Plugin from an npm install only when the package exports a built file. A source entry draws nothing. Thus `bun run build` writes `dist/tui.js` and `dist/server.js` from `src/`. It also writes `dist/sdk.js` and the `.d.ts` files for authors.

```sh
bun run build
```

The build does these steps:

1. It deletes the old `dist/`.
2. It runs the Solid transform of `@opentui/solid` on each `.ts` and `.tsx` file in `src/`.
3. It puts the value of each JSON import into the result. For example, `import pkg from '../package.json' with { type: 'json' }` changes to `const pkg = {…};`. Thus `dist/tui.js` holds the opencode-status-sidebar version as text.
4. It rewrites the imports of the result. The 6 host packages `solid-js`, `solid-js/store`, `@opentui/solid`, `@opentui/solid/components`, `@opentui/core`, and `@opencode/plugin/tui` change to `opentui:runtime-module:<encodeURIComponent(id)>`. For example, `@opentui/solid` changes to `opentui:runtime-module:%40opentui%2Fsolid`. A relative `.ts` or `.tsx` import changes to `.js`. This applies to static and dynamic imports. Other imports stay as they are. For example, `@opencode/plugin` and `@opencode/plugin/rpc` stay, because opencode gives these modules to the 2 parts.
5. It writes the result to `dist/`, with the `.js` extension.
6. It runs `tsc` with `tsconfig.sdk.json`, because the Solid transform writes no types. `tsc` writes `dist/sdk.d.ts` and the `.d.ts` file of each module that `src/sdk.ts` needs.

`scripts/build.ts` does steps 1 to 5. `dist/sdk.js` and its modules have the same `opentui:runtime-module:*` imports as `dist/tui.js`. The build of an author copies this code into the `dist/tui.js` of the author, and it keeps these imports.

The imports in the `.d.ts` files end with `.ts` or `.tsx`. TypeScript finds the `.d.ts` files for them.

The build stops with a non-zero exit code when `src/tui.tsx` is not there. The build prints this error on stderr, and it writes no file in `dist/`. `scripts/inline-json.ts` holds the JSON step, and `test/inline-json.test.ts` tests it. `scripts/rewrite-imports.ts` holds the rewrite, and `test/rewrite-imports.test.ts` tests it. `scripts/build-sources.ts` finds the source files and gives the output path of each file, and `test/build-sources.test.ts` tests it.

The job `check` in [CI](#ci) runs `bun run build` on each push, and it fails when the build fails. CI does not keep the `dist/` that it builds. The job `publish` of the [release workflow](#release-workflow) builds again before `npm publish`, because the opencode installer runs no scripts.

### Local Plugin file

The tests import from `src/`, so they need no build. To see a change in opencode with no build, make 2 local Plugin files in a test project. Let each file re-export the source of one part.

`.opencode/plugins/<name>/tui.tsx` starts the TUI part:

```tsx
export { default } from '/absolute/path/to/opencode-status-sidebar/src/tui.tsx';
```

`.opencode/plugins/<name>/server.ts` starts the server part:

```ts
export { default } from '/absolute/path/to/opencode-status-sidebar/src/server.ts';
```

opencode finds the 2 files with no entry in a config file, compiles them, and draws the Sidebar. Without `server.ts`, `Todo` never shows `todowrite is off`, `Skills` and `MCP` use the folders of the TUI process, and `MCP` shows no tool count. Do not commit these files.

### Check the tarball

Before each release, install the packed tarball. This check shows a change of the runtime-module id format.

```sh
bun run build
npm pack
OPENCODE_CONFIG_CONTENT='{"plugins":["file:/absolute/path/to/a1exk-dev-opencode-status-sidebar-<version>.tgz"]}' opencode --standalone
```

`OPENCODE_CONFIG_CONTENT` has the form of `opencode.json`, so the command starts the 2 parts. `--standalone` starts a new server, which reads this variable. A background server that already runs does not read it.

Open a session, and send a prompt that makes no todo list. Do not start the session with a `!command`, because `Todo` then shows `no tasks yet`. The Plugin must draw in the sidebar. When the `todowrite` tool is off, `Todo` must show `todowrite is off`. This text proves that the server part runs.

To start only the TUI part, as for a user who has the Plugin only in `cli.json`, use `OPENCODE_CLI_CONFIG_CONTENT` with the same value. `Todo` then shows `no tasks yet`.

### Check an External Sidebar plugin

Do this check after the check of the tarball, before each release. It examines the full path from the 2 tarballs to the Sidebar. Do it in the newest opencode version and in the minimum version, opencode 2.5.1. It is one part of the [checks before a release](#checks-before-and-after-a-release).

Prepare the check:

1. Make the tarball of this Plugin:

   ```sh
   bun run build
   npm pack
   ```

2. Clone the template repo `a1exk-dev/opencode-status-sidebar-plugin-template`. In its `package.json`, set the version of `@a1exk-dev/opencode-status-sidebar` to `file:` and the absolute path of the tarball.
3. In the clone, make the tarball of `Prompts`:

   ```sh
   bun install --no-cache
   bun run check
   npm pack
   ```

4. Get the opencode binary of the minimum version from npm. This command does not change your opencode installation:

   ```sh
   npm pack @opencode/cli-linux-x64@2.5.1
   tar xzf opencode-cli-linux-x64-2.5.1.tgz
   package/bin/opencode --version
   ```

5. Make an empty folder that opencode uses as `HOME`, so that your config and your saved settings do not change the result. Write its `.config/opencode/opencode.json`. The model provider is a closed port, so opencode keeps your prompts and no model runs:

   ```json
   {
     "plugins": ["file:/absolute/path/to/a1exk-dev-opencode-status-sidebar-<version>.tgz"],
     "autoupdate": false,
     "model": "closed/none",
     "enabled_providers": ["closed"],
     "provider": {
       "closed": {
         "npm": "@ai-sdk/openai-compatible",
         "options": { "baseURL": "http://127.0.0.1:9/v1", "apiKey": "x" },
         "models": { "none": { "name": "none" } }
       }
     }
   }
   ```

6. Write its `.config/opencode/cli.json`:

   ```json
   { "plugins": ["file:/absolute/path/to/example-opencode-prompts-0.0.0.tgz"] }
   ```

7. Start opencode in an empty folder. In the clone, opencode also loads the source:

   ```sh
   env -i PATH="$PATH" TERM="$TERM" LANG="$LANG" HOME=/absolute/path/to/home-folder opencode --standalone
   ```

Then examine each case:

| Case              | What you do                                                                                                                                                                                     | Correct result                                                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drawing           | Send 5 prompts.                                                                                                                                                                                 | `Prompts` shows the 4 newest prompts and `↓ more`.                                                                                                                          |
| Settings          | Type `/status-sidebar`. Open `Prompts` in the level `Plugins`. Set `Newest first` to off.                                                                                                       | The level shows `Start state`, `Row limit`, and `Newest first`. The oldest prompt goes to the top at once.                                                                  |
| Off and on        | Turn `example.prompts-plugin` off and on in `/plugins`.                                                                                                                                         | The rows go away and return 1 time.                                                                                                                                         |
| Hot reload        | Remove the tarball of `Prompts` from `cli.json`. Copy `dist/tui.js` of the clone to `.config/opencode/plugins/prompts/tui.js` in the `HOME` folder. Start opencode. Change `title` in the copy. | The new title shows 1 time, and the old title goes away.                                                                                                                    |
| Failed `setup`    | In the clone, make `setup` async. Make `setup` throw an error 15 seconds after the register call. Make the tarball again. Start opencode. Then turn the Plugin on in `/plugins`.                | After the start, no rows show. After you turn the Plugin on, the rows show for 15 seconds and then go away.                                                                 |
| Failed hot reload | In the copy of the case `Hot reload`, change `title`. Then add a line that throws an error after the register call.                                                                             | The new title does not show. opencode keeps the previous version, and `/plugins` shows the error.                                                                           |
| Absent Plugin     | Remove `plugins` from `opencode.json`. Start opencode. Wait 30 seconds.                                                                                                                         | 1 [warning toast](../authors/external-sidebar-plugins.md#warning-without-opencode-status-sidebar) shows after 30 seconds. It does not show with the tarball of this Plugin. |

### Checks before and after a release

Do these checks for each release. They have 2 parts: the checks before the merge into `main`, and the [checks after the publish](#after-the-publish).

| Question            | Answer                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Who does them?      | An agent does the checks and writes the result of each case in the release pull request. The Operator reads them.  |
| When?               | On the release branch or the hotfix branch, after the version change and before the merge into `main`.             |
| Which versions?     | The full list in the minimum version, opencode 2.5.1, and in the newest opencode version on that day.              |
| Which installation? | The tarball from `npm pack`, with a `file:` entry and an empty `HOME` folder.                                      |
| Which data?         | The fake model and the small MCP servers of [`bun run images`](#images-of-the-readme). No check uses a real model. |
| Which systems?      | Linux. There is no macOS check, and the release pull request says so.                                              |

`bun run check` and [`bun run check:template`](#check-the-template-repo) must also pass on this branch.

#### Prepare the checks

1. Make the tarball of this Plugin:

   ```sh
   bun run build
   npm pack
   ```

2. Get the 2 opencode binaries from npm, each in its own folder. These commands do not change your opencode installation:

   ```sh
   for version in 2.5.1 "$(npm view @opencode/cli-linux-x64 version)"; do
     mkdir -p "/absolute/path/to/opencode-$version"
     (
       cd "/absolute/path/to/opencode-$version" &&
         npm pack "@opencode/cli-linux-x64@$version" &&
         tar xzf ./*.tgz &&
         package/bin/opencode --version
     )
   done
   ```

3. Start the fake model and the MCP server that asks for a sign-in. Run this command in the root folder of this repo. The first argument is a folder that does not exist yet, and the second argument is the entry for `plugins`:

   ```sh
   node --input-type=module -e '
   import { writeFileSync } from "node:fs";
   import { startFakeModel } from "./scripts/sample-session/fake-model.ts";
   import { createSampleHome } from "./scripts/sample-session/sample-home.ts";
   import { passkeySession } from "./scripts/sample-session/session.ts";
   import { startSignInServer } from "./scripts/sample-session/sign-in-server.ts";

   const [folder, plugin] = process.argv.slice(1);
   const model = await startFakeModel(passkeySession);
   const signIn = await startSignInServer();
   const { env, project } = await createSampleHome({
     folder,
     plugins: [plugin],
     modelUrl: model.url,
     signInUrl: signIn.url,
   });
   const values = Object.entries(env).map(([key, value]) => `"${key}=${value}"`);
   writeFileSync(`${folder}/run.sh`, `cd "${project}" && exec env -i ${values.join(" ")} "$@"\n`);
   for (const { prompt } of passkeySession.turns) console.log(prompt);
   ' /absolute/path/to/sample file:/absolute/path/to/a1exk-dev-opencode-status-sidebar-<version>.tgz
   ```

   The command prints the 9 prompts of the session. It also writes `run.sh`, which starts a command in the sample project with the new `HOME` folder. The 2 servers run until you press `ctrl+c`.

4. Start opencode in a second terminal with 122 columns and 90 rows. An agent can use tmux for this terminal:

   ```sh
   sh /absolute/path/to/sample/run.sh /absolute/path/to/opencode-<version>/package/bin/opencode --standalone
   ```

5. Send the 9 prompts in their sequence, with the exact text. Before the next prompt, wait for the end of the turn. After `How does sign-in work today?` and `Plan the work.`, also wait for `The result of the subagent agrees with this.`

The last turn does not end, so that 2 subagents and a background shell run. Examine the Sidebar directly after the last prompt, because the commands of the session stop after some minutes.

One fake model plays the session one time. For the second opencode version, do steps 3 to 5 again with a new folder.

The sample home starts the 4 MCP servers `github`, `playwright`, `linear`, and `context7` from `fake-mcp-server.ts`. Each of their tools answers `ok`. The server `grafana` is the MCP server of step 3 that asks for a sign-in.

#### Before the merge into `main`

Do each case in the 2 opencode versions:

| Case                    | What you do                                                                                                                                                                                                    | Correct result                                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New install             | Send the prompts. Then click `2 not used` in `MCP`. This case is the [check of the tarball](#check-the-tarball) with an empty `HOME` folder.                                                                   | The Sidebar draws, so the TUI part runs. `context7` and `linear` show `2 tools`. Only the server part gives this number, so the server part runs.            |
| Header                  | Look at the Header after the last prompt.                                                                                                                                                                      | The path is `~/projects/web-shop`, and the branch is `feat/passkeys`. The counts are `↑2 ↓0 !2 ?1`, and the last row is `+4 -1 lines changed`.               |
| `Context`               | Look at `Context` after the last prompt.                                                                                                                                                                       | The title row shows `82k / 200k` and `41%`. The bar and its 3 rows show.                                                                                     |
| `Speed`                 | Look at `Speed` during a turn and after the last prompt.                                                                                                                                                       | `TTFT`, `PP`, and `TG` have values, and the chart has 1 bar for each turn. During a turn, `TG` has `~`.                                                      |
| `Todo`                  | Look at `Todo` after the last prompt. Click `↓ more`.                                                                                                                                                          | The title row shows `4/7`, and `Add the passkey button to the form` is in progress. The full list shows 7 items.                                             |
| `Skills`                | Look at `Skills` after the last prompt.                                                                                                                                                                        | `security-review` and `test-first` show `user`. `api-design` and `database-migrations` show `project`. A row shows the number of the available skills.       |
| `MCP`                   | Look at `MCP` after the last prompt. Click `github`.                                                                                                                                                           | The title row shows `4/5`. `grafana` shows `sign in`, `github` shows `×3`, and `playwright` shows `×4`. The click shows the 3 tools that the session called. |
| `Agents & shells`       | Look at `Agents & shells` after the last prompt.                                                                                                                                                               | 2 subagents and the shell `bun test --watch` run, and their times increase. The last row shows `2 ended`.                                                    |
| Settings view           | Type `/status-sidebar`. Open `Sidebar plugins`, select `Speed`, and press `x`. Close opencode. Start it again with the command of step 4 and `--continue`.                                                     | The settings view opens, and `Speed` goes away at once. After the restart, `Speed` is still off.                                                             |
| External Sidebar plugin | Do the 7 cases of the [check of an External Sidebar plugin](#check-an-external-sidebar-plugin). That check has its own `HOME` folder. Its model provider is a closed port, so it does not need the fake model. | The table of that check gives the result of each case.                                                                                                       |
| opencode themes         | Look at the Sidebar in the theme `catppuccin` with the color mode `dark`, which the sample home sets. Then press `ctrl+p`, select `Color mode`, and change the value to `light`.                               | You can read each row in the 2 color modes, and the Sidebar uses the colors of the opencode theme.                                                           |
| Narrow terminal         | Do this case last, because opencode saves the state of its sidebar. Make the terminal 60 columns wide. Press `ctrl+x` and then `b`.                                                                            | opencode first hides the Sidebar. After the keys, it draws the Sidebar above the session. Each row stays inside the Sidebar.                                 |

In the release pull request, write 1 row for each case with the result in each version. Give the 2 version numbers. Also write that there is no macOS check:

```markdown
| Case        | opencode 2.5.1 | opencode <newest version> |
| ----------- | -------------- | ------------------------- |
| New install | Pass           | Pass                      |

There is no macOS check.
```

#### When a case fails

Each failed case stops the release. Do these steps:

1. Correct the problem on the release branch or the hotfix branch.
2. Make the tarball again.
3. Do the affected cases again in the 2 opencode versions.
4. Write the new results in the release pull request.

The Operator can accept a small visual problem. Then open an issue for the problem, and put its link next to the case in the release pull request. The agent does not accept a failed case without the Operator.

#### After the publish

Do these checks after the workflows of the merge into `main` end:

| Check           | Who          | What you do                                                                                                                                                                             | Correct result                                                                      |
| --------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Tag             | The agent    | `git ls-remote --tags origin vX.Y.Z`                                                                                                                                                    | The tag is on the merge commit of the release pull request.                         |
| GitHub Release  | The agent    | `gh release view vX.Y.Z`                                                                                                                                                                | The text is the changelog entry of this version.                                    |
| npm version     | The agent    | `npm view @a1exk-dev/opencode-status-sidebar version`                                                                                                                                   | npm shows the new version.                                                          |
| Back-merge      | The agent    | `gh pr list --base develop --head main --state all --limit 1`                                                                                                                           | The pull request of this release from `main` into `develop` has the state `MERGED`. |
| Install by name | The agent    | Do steps 3 to 5 of [the preparation](#prepare-the-checks) in the newest opencode version, with a new folder. Use `@a1exk-dev/opencode-status-sidebar` as the second argument of step 3. | The Sidebar draws, and the versions footer shows the new version.                   |
| npm page        | The Operator | Open `https://www.npmjs.com/package/@a1exk-dev/opencode-status-sidebar`. npm refuses automated page loads.                                                                              | The page shows the README, the images, and the new version.                         |

When a check after the publish fails, a hotfix release corrects the problem.

### Check the template repo

An author starts from the [template repo](https://github.com/a1exk-dev/opencode-status-sidebar-plugin-template). `check:template` finds a change of `/sdk` that breaks the project of an author. The job `template` in [CI](#ci) runs it for each push to `develop` and each pull request into `main`.

```sh
bun run check:template
```

The script does these steps in a new temporary folder, and it deletes the folder at the end:

1. It runs `bun run build` and `npm pack` in this repo.
2. It clones the template repo.
3. It puts the `.tgz` file in place of the version of this Plugin in `package.json` of the clone, and it runs `bun install`.
4. It runs `bun run check` in the clone: the types, the unit tests, and the build.

The script stops with a non-zero exit code when one of these steps fails.

To examine a change of the template repo before you push it, give the path of your clone. The script also accepts a URL. It uses only the commits, not the changes that you did not commit:

```sh
bun run check:template /absolute/path/to/opencode-status-sidebar-plugin-template
```

The script does not draw. To see the sample `Prompts` in opencode, obey the README of the template repo.

When you correct `build.ts` of the template repo, name the correction in `CHANGELOG.md`. The existing copies of the template repo do not get it.

## Images of the README

`bun run images` makes `docs/images/sidebar.png` and `docs/images/settings.png`. Run it after a change of the look, examine the 2 images, and commit them. A run takes approximately 1 minute.

```sh
bun run images
```

The script needs these tools on the machine:

| Tool                                                    | How the script finds it                                                                                |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| opencode, tmux, git, npm, bun, and `ps`                 | In the `PATH`                                                                                          |
| JetBrainsMono Nerd Font                                 | With `fc-list` of fontconfig                                                                           |
| `chrome-headless-shell`, the headless shell of Chromium | `CHROMIUM_PATH`, then the newest version of Playwright, then the `PATH`. A full Chromium does not work |

To get the headless shell, run this command:

```sh
npx playwright install chromium-headless-shell
```

The script does these steps in a new temporary folder:

1. It examines the tools and the font.
2. It runs `bun run build` and `npm pack`.
3. It starts opencode with the `.tgz` file in its own tmux server. opencode gets a new HOME folder and a sample project, and it does not read your config.
4. It plays a session about passkey sign-in with a fake model and small MCP servers. It calls no real model.
5. It draws the screen with Chromium and writes the 2 images.

When a tool is absent or a step gives no result in time, the script stops with an error that names the cause. It then changes no image. At the end, it stops the processes that it started and deletes the temporary folder.

2 runs show the same session. Small differences stay, because opencode measures real times and its spinners move.

`scripts/images/` holds the control of opencode and the drawing. `scripts/sample-session/` holds the parts that a different check can use again. The [checks before a release](#prepare-the-checks) use all of them:

| Module               | What it gives                                                                         |
| -------------------- | ------------------------------------------------------------------------------------- |
| `session.ts`         | The prompts of the user and the answers of the fake model                             |
| `fake-model.ts`      | `startFakeModel(session)`, a model server on `127.0.0.1` that plays a session         |
| `fake-mcp-server.ts` | An MCP server on stdin and stdout. Its argument gives the names of the tools          |
| `sign-in-server.ts`  | `startSignInServer()`, a remote MCP server that asks for a sign-in                    |
| `sample-home.ts`     | `createSampleHome(options)`, a HOME folder with the config, the skills, and a project |

The fake model has 2 limits:

- One server plays the session one time. Start a new server for each run.
- A subagent ends only when a turn names it as `endingSubagent`. Each other subagent never ends.

## Render tests

`vitest.config.ts` compiles TSX with vite-plugin-solid for `@opentui/solid`. Thus a test can render a component with `testRender` from `@opentui/solid`. The render tests need Node 26.4 or newer.

`@opentui/solid` imports `solid-js/dist/solid.js`. `vitest.config.ts` sets the alias `solid-js` to the same file. Without the alias, the test code and `@opentui/solid` use 2 copies of Solid, and a signal change does not draw again. A second alias gives `solid-js/store` the build that agrees with `solid-js/dist/solid.js`.
