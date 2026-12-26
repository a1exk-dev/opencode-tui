import { createSignal, untrack } from 'solid-js';
import type {
  SlotClaim as Claim,
  ConfigEntry,
  EventType,
  ExecutionEvent,
  Host,
  HostEvents,
  Job,
  McpServer,
  Model,
  RevertEvent,
  SessionMessage,
  Skill,
  StagedRevertEvent,
  StreamEvent,
  WorkHostEvent,
} from '../src/host.ts';
import type { FoldersAnswer, TodowriteAnswer, ToolCountsAnswer } from '../src/rpc.ts';
import type { RawOptions } from '../src/settings/options.ts';
import plugin from '../src/tui.tsx';
import type { FakeDialogs } from './fake-dialog.tsx';
import { fakeDialogs } from './fake-dialog.tsx';
import type { ToastOptions, Write } from './fakes.ts';
import { fakeStorage, fakeToast } from './fakes.ts';
import { hostTheme } from './render.ts';

// The host saves each store under the file name `plugin.<id>.<key>`. It throws for a name that does not match this rule.
export const STORAGE_SEGMENT = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

// The fields of a session that the Sidebar shows for a subagent.
export type SessionFields = Omit<
  NonNullable<ReturnType<Host['data']['session']['get']>>,
  'location' | 'revert'
>;

export type FakeJob = Job;

type FakeHostInput = {
  readonly options?: RawOptions;
  // The opencode theme. The default is a theme with only readable colors.
  readonly theme?: () => Host['theme'];
  // The saved settings by their flat names, for example `plugins.mcp.enabled`.
  readonly settings?: RawOptions;
  // The result of each write of the fold state and of the settings.
  readonly write?: Write;
  // The reachable commands of opencode.
  readonly commands?: Host['keymap']['commands'];
  // The folder of each session.
  readonly sessions?: () => Readonly<Record<string, string>>;
  // The sessions of the session family that have more fields than a folder, for example the subagents. A session with no
  // folder in `sessions` gets the folder `/srv/app`.
  readonly tree?: () => Readonly<Record<string, SessionFields>>;
  // Loads a session that opencode does not have.
  readonly syncSession?: Host['data']['session']['sync'];
  // The workspace of each session that has one.
  readonly workspaces?: () => Readonly<Record<string, string>>;
  // The first reverted message of each session with an active revert.
  readonly reverts?: () => Readonly<Record<string, string | undefined>>;
  // The messages of each session. The default is a new session.
  readonly messages?: () => Readonly<Record<string, ReadonlyArray<SessionMessage>>>;
  // The status of each session. Like the host, a session with no known status is idle.
  readonly statuses?: () => Readonly<Record<string, 'idle' | 'running'>>;
  // The running background jobs of all sessions. `absent` is a version of opencode with no `data.job`.
  readonly jobs?: (() => ReadonlyArray<FakeJob>) | 'absent';
  // Answers the requests for the shells. The default is a server that has no shell.
  readonly shells?: Host['client']['shell'];
  // The ids of the prompts that wait in each session. Such a prompt is also in `messages`.
  readonly pending?: () => Readonly<Record<string, ReadonlyArray<string>>>;
  // Answers a request for the messages of a session. The default gives the newest messages of `messages`.
  readonly loadMessages?: LoadMessages;
  // The model list of each location, by its `locationKey`. A location with no list is one that the host did not sync.
  readonly models?: () => Readonly<Record<string, ReadonlyArray<Model> | undefined>>;
  // Loads the model list of a location.
  readonly syncModels?: Host['data']['location']['model']['sync'];
  // The skill list of each location, by its `locationKey`. A location with no list is one that the host did not sync.
  readonly skills?: () => Readonly<Record<string, ReadonlyArray<Skill> | undefined>>;
  // Loads the skill list of a location.
  readonly syncSkills?: Host['data']['location']['skill']['sync'];
  // The MCP servers of each location, by its `locationKey`. A location with no list is one that the host did not sync.
  readonly mcpServers?: () => Readonly<Record<string, ReadonlyArray<McpServer> | undefined>>;
  // Loads the MCP servers of a location.
  readonly syncMcpServers?: Host['data']['location']['mcp']['server']['sync'];
  // Answers a request for the config of a folder. The default is an empty config.
  readonly readConfig?: (directory: string) => Promise<ReadonlyArray<ConfigEntry>>;
  // The page on the screen. The default is the session `ses_1`.
  readonly route?: Host['ui']['router']['current'];
  // The model that the prompt has selected.
  readonly selectedModel?: Host['ui']['model']['current'];
  // Answers the RPC of the server part for a folder. The default is a server that has the `todowrite` tool.
  readonly askTodoTool?: (directory: string) => Promise<TodowriteAnswer>;
  // Answers the RPC method for the folders of the server. The default is a failed call, as with the Plugin only in `cli.json`.
  readonly askFolders?: (directory: string) => Promise<FoldersAnswer>;
  // Answers the RPC method for the tool counts. The default is a failed call, as with the Plugin only in `cli.json`.
  readonly askToolCounts?: (directory: string) => Promise<ToolCountsAnswer>;
  // Gives the project of a folder. The default is a main checkout.
  readonly locate?: (directory: string) => Promise<ProjectFolders>;
};

// The root of the checkout, and the root of the main checkout.
type ProjectFolders = { readonly directory: string; readonly canonical: string };

type SessionLocation = Parameters<Host['data']['location']['model']['list']>[0];

// Like the host, a folder in a workspace and the same folder with no workspace are 2 locations.
export const locationKey = ({ directory, workspaceID }: SessionLocation): string =>
  workspaceID === undefined ? directory : `${workspaceID}:${directory}`;

type DataEvent = StreamEvent | RevertEvent | StagedRevertEvent | WorkHostEvent;
// The events that `emit` sends.
type EmitType = Exclude<EventType, DataEvent['type']> | ExecutionEvent['type'];

const isExecution = (type: EmitType): type is ExecutionEvent['type'] =>
  type.startsWith('session.execution.');
type HostEvent = DataEvent | { readonly type: Exclude<EventType, DataEvent['type']> };

const hasType = <Type extends EventType>(
  event: HostEvent,
  type: Type,
): event is HostEvent & HostEvents[Type] => event.type === type;

export type LoadMessages = Host['client']['message']['list'];

// Gives a page of `messages`, which go from old to new. The page starts with the newest message. Like the server, a cursor
// names the last message of a page, also of the last page. A cursor of a removed message gives an empty page.
export function readPage(
  messages: ReadonlyArray<SessionMessage>,
  { limit = 50, cursor, order }: Parameters<LoadMessages>[0],
): Awaited<ReturnType<LoadMessages>> {
  if (cursor !== undefined && order !== undefined) {
    throw new Error('Cursor cannot be combined with order');
  }
  const end =
    cursor === undefined
      ? messages.length
      : messages.findIndex(({ id }) => `next:${id}` === cursor);
  const data = messages.slice(0, Math.max(end, 0)).toReversed().slice(0, limit);
  const last = data.at(-1);
  return { data, cursor: last === undefined ? {} : { next: `next:${last.id}` } };
}

// The error of the server for a shell that it does not have. Like the client, it is not an `Error`.
export const shellNotFound = ({ id }: { readonly id: string }): Promise<never> =>
  // oxlint-disable-next-line typescript/prefer-promise-reject-errors
  Promise.reject({
    _tag: 'ShellNotFoundError',
    id,
    message: `Shell command not found: ${id}`,
  });

// A small fake of the Plugin Context. It records what the Plugin gives to the host.
export function fakeHost({
  options = {},
  theme = () => hostTheme,
  settings = {},
  write,
  commands = () => [],
  sessions = () => ({ ses_1: '/srv/app' }),
  tree = () => ({}),
  syncSession = () => Promise.resolve(),
  workspaces = () => ({}),
  reverts = () => ({}),
  messages = () => ({}),
  statuses = () => ({}),
  jobs = () => [],
  shells = { get: shellNotFound, output: shellNotFound },
  pending = () => ({}),
  loadMessages = (input) =>
    Promise.resolve(readPage(untrack(messages)[input.sessionID] ?? [], input)),
  models = () => ({}),
  syncModels = () => Promise.resolve(),
  skills = () => ({}),
  syncSkills = () => Promise.resolve(),
  mcpServers = () => ({}),
  syncMcpServers = () => Promise.resolve(),
  readConfig = () => Promise.resolve([]),
  route = () => ({ type: 'session', sessionID: 'ses_1' }),
  selectedModel = () => undefined,
  askTodoTool = () => Promise.resolve({ on: true }),
  askFolders = () => Promise.reject(new Error('RPC is unavailable')),
  askToolCounts = () => Promise.reject(new Error('RPC is unavailable')),
  locate = (directory) => Promise.resolve({ directory, canonical: directory }),
}: FakeHostInput = {}): {
  host: Host;
  claims: Array<Claim>;
  released: Array<Claim>;
  // Tells if the host draws a claim. The host stops when the Plugin releases the claim.
  draws: (claim: Claim) => boolean;
  toasts: Array<ToastOptions>;
  dialogs: FakeDialogs;
  // Saves settings, as the settings view does. `undefined` deletes a saved value.
  saveSettings: (changes: RawOptions) => Promise<void>;
  // Each page that the Plugin opened.
  opened: Array<Parameters<Host['ui']['router']['navigate']>[0]>;
  // The number of event handlers that the Plugin did not release.
  handlerCount: () => number;
  // Sends an event of opencode from a folder to each handler of the Plugin. An event of a run is from the session `ses_1`.
  emit: (type: EmitType, directory: string) => void;
  // Sends an event of a subagent or a shell.
  work: (event: WorkHostEvent) => void;
  // Sends a new piece of the text or of the reasoning of a reply.
  stream: (type: StreamEvent['type'], data: StreamEvent['data']) => void;
  // Tells that a user started a revert.
  stageRevert: (data: StagedRevertEvent['data']) => void;
  // Tells that a new prompt completed a revert. `to` is the first removed message.
  completeRevert: (data: RevertEvent['data']) => void;
} {
  const listeners = new Set<(event: HostEvent) => void>();
  const claims: Array<Claim> = [];
  const [drawn, setDrawn] = createSignal<ReadonlyArray<Claim>>([]);
  const released: Array<Claim> = [];
  const { toast, toasts } = fakeToast();
  const storage = fakeStorage(new Map([['settings', settings]]), write);
  const [, writeSettings] = storage.store<Record<string, RawOptions[string]>>('settings', {
    initial: {},
  });
  const dialogs = fakeDialogs();
  const opened: ReturnType<typeof fakeHost>['opened'] = [];
  const rootOf = (sessionID: string): string => {
    const parentID = tree()[sessionID]?.parentID;
    return parentID === undefined ? sessionID : rootOf(parentID);
  };
  const isBelow = (sessionID: string, topID: string): boolean => {
    const parentID = tree()[sessionID]?.parentID;
    return sessionID === topID || (parentID !== undefined && isBelow(parentID, topID));
  };
  // The server gives the jobs of the full tree of a main session, also when the host does not have their session. All such jobs
  // are in the tree of `ses_1`.
  const isUnknown = (sessionID: string): boolean =>
    tree()[sessionID] === undefined && sessions()[sessionID] === undefined;
  const host: Host = {
    options,
    app: { version: '2.5.1' },
    renderer: { widthMethod: 'unicode' },
    get theme() {
      return theme();
    },
    keymap: { commands, layer: dialogs.layer, mode: { current: dialogs.mode } },
    data: {
      on: (type, handler) => {
        const listener = (event: HostEvent): void => {
          if (hasType(event, type)) {
            handler(event);
          }
        };
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      session: {
        get: (sessionID) => {
          const fields = tree()[sessionID];
          const directory = sessions()[sessionID] ?? (fields && '/srv/app');
          const messageID = reverts()[sessionID];
          return directory === undefined
            ? undefined
            : {
                time: {},
                ...fields,
                location: { directory, workspaceID: workspaces()[sessionID] },
                revert: messageID === undefined ? undefined : { messageID },
              };
        },
        // Like the host, it gives the full tree, with the session itself and in no sequence of time.
        family: (sessionID) =>
          [...new Set([...Object.keys(sessions()), ...Object.keys(tree())])].filter(
            (id) => rootOf(id) === rootOf(sessionID),
          ),
        sync: syncSession,
        status: (sessionID) => statuses()[sessionID] ?? 'idle',
        message: { list: (sessionID) => messages()[sessionID] ?? [] },
        pending: {
          list: (sessionID) => (pending()[sessionID] ?? []).map((id) => ({ id })),
        },
      },
      // Like the host, it gives no job of a session above the session or in a different tree.
      job:
        jobs === 'absent'
          ? undefined
          : {
              list: (sessionID) =>
                jobs().filter(
                  (job) =>
                    isBelow(job.sessionID, sessionID) ||
                    (sessionID === 'ses_1' && isUnknown(job.sessionID)),
                ),
            },
      location: {
        model: {
          list: (location) => models()[locationKey(location)],
          sync: syncModels,
        },
        skill: {
          list: (location) => skills()[locationKey(location)],
          sync: syncSkills,
        },
        mcp: {
          server: {
            list: (location) => mcpServers()[locationKey(location)],
            sync: syncMcpServers,
          },
        },
      },
    },
    client: {
      location: {
        get: async (input) => {
          const directory = input?.location?.directory ?? '/';
          return { directory, project: { id: 'prj_1', ...(await locate(directory)) } };
        },
      },
      config: { get: ({ location }) => readConfig(location.directory) },
      message: { list: loadMessages },
      shell: shells,
      rpc: () => ({
        todowrite: (_input, { location }) => askTodoTool(location.directory),
        folders: (_input, { location }) => askFolders(location.directory),
        toolCounts: (_input, { location }) => askToolCounts(location.directory),
      }),
    },
    ui: {
      slot: (claim) => {
        claims.push(claim);
        setDrawn((all) => [...all, claim]);
        return () => {
          released.push(claim);
          setDrawn((all) => all.filter((other) => other !== claim));
        };
      },
      toast,
      dialog: dialogs.dialog,
      router: {
        navigate: (destination) => {
          opened.push(destination);
        },
        current: route,
      },
      model: { current: selectedModel },
    },
    storage: {
      store: (key, input) => {
        const segment = `plugin.${plugin.id}.${key}`;
        if (!STORAGE_SEGMENT.test(segment)) {
          throw new TypeError(`Invalid storage segment: ${segment}`);
        }
        return storage.store(key, input);
      },
    },
  };
  const send = (event: HostEvent): void => {
    for (const listener of listeners) {
      listener(event);
    }
  };
  return {
    host,
    claims,
    released,
    draws: (claim) => drawn().includes(claim),
    toasts,
    dialogs,
    saveSettings: async (changes) => {
      await writeSettings((draft) => {
        for (const [name, value] of Object.entries(changes)) {
          if (value === undefined) {
            delete draft[name];
          } else {
            draft[name] = value;
          }
        }
      });
    },
    opened,
    handlerCount: () => listeners.size,
    emit: (type, directory) => {
      // The host also gives the folder of the event.
      const location = { directory };
      const event = isExecution(type)
        ? { type, created: Date.now(), data: { sessionID: 'ses_1' }, location }
        : { type, location };
      send(event);
    },
    work: send,
    stream: (type, data) => {
      send({ type, data });
    },
    stageRevert: (data) => {
      send({ type: 'session.revert.staged', data });
    },
    completeRevert: (data) => {
      send({ type: 'session.revert.committed', data });
    },
  };
}

// Gives a function that starts a revert of the session `ses_1`, or cancels it with no message. `setRevert` changes the first
// reverted message in the fake.
export const revertWith =
  (
    { stageRevert }: Pick<ReturnType<typeof fakeHost>, 'stageRevert'>,
    setRevert: (messageID: string | undefined) => void,
  ) =>
  (messageID: string | undefined): void => {
    setRevert(messageID);
    if (messageID !== undefined) {
      stageRevert({ sessionID: 'ses_1', revert: { messageID } });
    }
  };

type ClaimOf<Path> = Extract<Claim, { append: Path } | { replace: Path }>;

// Gives the claim of the Plugin on a sidebar slot.
export function findClaim<Path extends 'sidebar.content' | 'sidebar.footer'>(
  claims: ReadonlyArray<Claim>,
  path: Path,
): ClaimOf<Path> {
  const claim = claims.find(
    (c): c is ClaimOf<Path> =>
      ('append' in c && c.append === path) || ('replace' in c && c.replace === path),
  );
  if (claim === undefined) {
    throw new Error(`The Plugin did not claim ${path}.`);
  }
  return claim;
}
