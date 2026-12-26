import type { Plugin } from '@opencode/plugin/tui';
import type { RGBA } from '@opentui/core';
import type { FoldersAnswer, StatusRpc, TodowriteAnswer, ToolCountsAnswer } from './rpc.ts';
import type { SidebarTheme } from './theme.ts';

type Context = Plugin.Context;
type Session = NonNullable<ReturnType<Context['data']['session']['get']>>;

type HostMessage = ReturnType<Context['data']['session']['message']['list']>[number];
type HostReply = Extract<HostMessage, { type: 'assistant' }>;
type HostTool = Extract<HostReply['content'][number], { type: 'tool' }>;
type HostToolState<Status> = Extract<HostTool['state'], { status: Status }>;
type HostUserMessage = Extract<HostMessage, { type: 'user' }>;
type HostSkillMessage = Extract<HostMessage, { type: 'skill' }>;
type HostPromptSkill = NonNullable<HostUserMessage['skills']>[number];
type PendingInput = Pick<ReturnType<Context['data']['session']['pending']['list']>[number], 'id'>;
type HostIdle = Extract<HostMessage, { type: 'idle' }>;
type HostCompaction = Extract<HostMessage, { type: 'compaction' }>;
type HostModel = NonNullable<ReturnType<Context['data']['location']['model']['list']>>[number];
type HostSkill = NonNullable<ReturnType<Context['data']['location']['skill']['list']>>[number];
type HostMcpServer = NonNullable<
  ReturnType<Context['data']['location']['mcp']['server']['list']>
>[number];

// One call of a tool. The model writes the input. While the call has the status `streaming`, the input is not complete.
export type ToolCall = Pick<HostTool, 'type' | 'name'> & {
  readonly time: Pick<HostTool['time'], 'created'>;
  readonly state:
    | Pick<HostToolState<'streaming'>, 'status'>
    | Pick<HostToolState<'running'>, 'status' | 'input' | 'metadata'>
    | Pick<HostToolState<'completed'>, 'status' | 'input' | 'metadata'>
    | (Pick<HostToolState<'error'>, 'status' | 'input' | 'metadata'> & {
        readonly error?: Pick<HostToolState<'error'>['error'], 'type'>;
      });
};

// A part of a reply: a call of a tool, or a text that the Plugin does not read.
type ReplyPart = ToolCall | Pick<Exclude<HostReply['content'][number], HostTool>, 'type'>;

// A message of a session. A reply is one assistant message, and it has `tokens` only after it ends.
export type SessionMessage =
  | (Pick<HostReply, 'id' | 'type' | 'model' | 'tokens'> & {
      readonly time: Pick<HostReply['time'], 'created' | 'firstToken' | 'streamed' | 'completed'>;
      readonly content: ReadonlyArray<ReplyPart>;
    })
  | Pick<HostCompaction, 'id' | 'type' | 'status'>
  | (Pick<HostUserMessage, 'id' | 'type'> & {
      readonly time: Pick<HostUserMessage['time'], 'created'>;
      // The skills that the user attached to the prompt.
      readonly skills?: ReadonlyArray<Pick<HostPromptSkill, 'id' | 'name' | 'text'>> | undefined;
    })
  // A skill that a client started with no call of the model.
  | (Pick<HostSkillMessage, 'id' | 'type' | 'skill' | 'name' | 'text'> & {
      readonly time: Pick<HostSkillMessage['time'], 'created'>;
    })
  // opencode adds it when a run ends, except when the server stops.
  | (Pick<HostIdle, 'id' | 'type' | 'outcome'> & {
      readonly time: Pick<HostIdle['time'], 'created'>;
      // Only a failed run has it.
      readonly error?: Pick<NonNullable<HostIdle['error']>, 'message'> | undefined;
    })
  | Pick<
      Exclude<
        HostMessage,
        HostReply | HostCompaction | HostUserMessage | HostSkillMessage | HostIdle
      >,
      'id' | 'type'
    >;

export type Reply = Extract<SessionMessage, { type: 'assistant' }>;

// A folder, and its workspace when it has one. Each location has its own list of models. The host type of a session does not
// name `workspaceID`, but the events `session.created` and `session.moved` give it.
export type Location = { readonly directory: string; readonly workspaceID?: string | undefined };

// A session. While a revert is active, `revert.messageID` is its first reverted message.
type SessionInfo = Pick<Session, 'parentID' | 'title' | 'agent' | 'outcome' | 'metadata'> & {
  // `busy` is the start of the last run, and `idle` is the end of a run. During a run, `outcome` and `idle` are from the run
  // before it. After the end of a run, opencode gives the new values a short time later than the status `idle`.
  readonly time: Partial<Pick<Session['time'], 'created' | 'busy' | 'idle'>>;
  readonly location: Location;
  readonly revert?: Pick<NonNullable<Session['revert']>, 'messageID'> | undefined;
};

type HostJob = ReturnType<Context['data']['job']['list']>[number];
type HostShellJob = Extract<HostJob, { kind: 'shell' }>;
type HostSubagentJob = Extract<HostJob, { kind: 'subagent' }>;

// A background job. `sessionID` is the session that started it. The Plugin reads only the jobs of the kinds `shell` and
// `subagent`.
export type Job =
  | (Pick<HostShellJob, 'kind' | 'sessionID' | 'shellID' | 'command'> & {
      readonly time: Pick<HostShellJob['time'], 'started'>;
    })
  // `agent` is the display name of the agent, not its ID.
  | Pick<HostSubagentJob, 'kind' | 'sessionID' | 'childSessionID' | 'agent' | 'description'>
  | Pick<Exclude<HostJob, HostShellJob | HostSubagentJob>, 'kind' | 'sessionID'>;

type HostShell = Awaited<ReturnType<Context['client']['shell']['get']>>['data'];
type HostShellPage = Awaited<ReturnType<Context['client']['shell']['output']>>['data'];

// Names a shell of a folder.
export type ShellInput = {
  readonly id: string;
  readonly location: { readonly directory: string };
};

// The state of a shell. `exit` is the exit code, and it is absent while the shell runs.
export type ShellState = Pick<HostShell, 'status' | 'exit'>;

// A piece of the output of a shell. `cursor` is the start of the next piece, and `size` is the size of the full output.
export type ShellPage = Readonly<Pick<HostShellPage, 'output' | 'cursor' | 'size'>>;

// A model that opencode offers.
export type Model = Pick<HostModel, 'id' | 'providerID'> & {
  readonly limit: Pick<HostModel['limit'], 'context'>;
};

// A skill that opencode offers.
export type Skill = Pick<HostSkill, 'id' | 'name' | 'description' | 'path'>;

// An MCP server in the config of opencode, and the state of its connection.
export type McpServer = Pick<HostMcpServer, 'name' | 'status'>;

// The config of 1 MCP server. It can hold secrets, so the type gives the Plugin no field of it.
type UnreadConfig = Readonly<Record<never, never>>;

// An entry of the opencode config: a document, or a config folder with no `info`. A document also has secrets, so the type has
// only the path and the server names. The path is absent when the text of the document does not come from a file.
export type ConfigEntry = {
  readonly path?: string | undefined;
  readonly info?: {
    readonly mcp?:
      | { readonly servers?: Readonly<Record<string, UnreadConfig>> | undefined }
      | undefined;
  };
};

// A list that opencode holds for each location.
export type LocationList<Item> = {
  // Gives undefined when opencode does not have the list of the location. `sync` then loads the list.
  readonly list: (location: Location) => ReadonlyArray<Item> | undefined;
  readonly sync: (location: Location) => Promise<void>;
};

export type EventType = Parameters<Context['data']['on']>[0];

// A new piece of the text or of the reasoning of a reply.
export type StreamEvent = {
  readonly type: 'session.text.delta' | 'session.reasoning.delta';
  readonly data: {
    readonly sessionID: string;
    readonly assistantMessageID: string;
    readonly delta: string;
  };
};

// A new prompt completed a revert. opencode removed the message `to` and all messages after it.
export type RevertEvent = {
  readonly type: 'session.revert.committed';
  readonly data: { readonly sessionID: string; readonly to: string };
};

// A user starts a revert. The messages stay in opencode until a new prompt completes the revert.
export type StagedRevertEvent = {
  readonly type: 'session.revert.staged';
  readonly data: { readonly sessionID: string; readonly revert: { readonly messageID: string } };
};

type ExecutionType =
  | 'session.execution.started'
  | 'session.execution.succeeded'
  | 'session.execution.failed'
  | 'session.execution.interrupted';

// A session starts or ends a run. `created` is the time of the event in milliseconds.
export type ExecutionEvent<Type extends ExecutionType = ExecutionType> = {
  readonly type: Type;
  readonly created: number;
  // Only a failed run has an error.
  readonly data: { readonly sessionID: string; readonly error?: { readonly type: string } };
};

// A new session. opencode can load the session some time after this event.
export type SessionCreatedEvent = {
  readonly type: 'session.created';
  readonly data: Pick<Session, 'parentID' | 'title' | 'agent'> & { readonly sessionID: string };
};

// A session continues with a different agent. `agent` is the ID of the new agent.
export type AgentSelectedEvent = {
  readonly type: 'session.agent.selected';
  readonly data: { readonly sessionID: string; readonly agent: string };
};

// A background job starts, continues, or ends. A foreground shell gives this event only at its end.
export type JobEvent = {
  readonly type: 'experimental.job.updated';
  readonly created: number;
  readonly data: { readonly info: Job & Pick<HostJob, 'status'> };
};

// A new shell of any kind.
export type ShellCreatedEvent = {
  readonly type: 'shell.created';
  readonly created: number;
  readonly data: {
    readonly info: {
      readonly id: string;
      readonly command: string;
      // A shell of a tool call has the `sessionID` of the call, and `background` when the agent started it in the background.
      readonly metadata: { readonly sessionID?: unknown; readonly background?: unknown };
    };
  };
};

// The end of a shell of any kind. A signal from outside opencode gives the status `exited` with no exit code.
export type ShellExitedEvent = {
  readonly type: 'shell.exited';
  readonly created: number;
  readonly data: {
    readonly id: string;
    readonly status: 'running' | 'exited' | 'timeout' | 'killed';
    readonly exit?: number;
  };
};

// An event of a subagent or a shell.
export type WorkHostEvent =
  | ExecutionEvent
  | SessionCreatedEvent
  | AgentSelectedEvent
  | JobEvent
  | ShellCreatedEvent
  | ShellExitedEvent;

// The data that the Plugin reads, by event type.
type EventData = {
  readonly [Type in StreamEvent['type']]: StreamEvent['data'];
} & {
  readonly [Type in RevertEvent['type']]: RevertEvent['data'];
} & {
  readonly [Type in StagedRevertEvent['type']]: StagedRevertEvent['data'];
};

// The event of each type. An event has `data` here only when the Plugin reads it.
export type HostEvents = {
  readonly [Type in EventType]: Type extends ExecutionType
    ? ExecutionEvent<Type>
    : Type extends WorkHostEvent['type']
      ? Extract<WorkHostEvent, { readonly type: Type }>
      : Type extends keyof EventData
        ? { readonly type: Type; readonly data: EventData[Type] }
        : { readonly type: Type };
};

// The server rejects a request that has `order` and `cursor` together.
type MessageListInput = Pick<
  Parameters<Context['client']['message']['list']>[0],
  'sessionID' | 'limit' | 'order' | 'cursor'
>;

// The colors that the Plugin reads from the opencode theme. A color can be too weak on its background, so the parts that draw get
// their colors from `src/readable-colors/`. `src/tui.tsx` only selects the background of the Sidebar and the background of a dialog.
export type OpencodeTheme = Pick<SidebarTheme, 'text' | 'border'> & {
  readonly hue: { readonly accent: { readonly 400: RGBA } };
  readonly background: {
    // The background of a dialog, for the theme of the dialog surface.
    readonly base: RGBA;
    readonly raised: {
      // The background of the Sidebar.
      readonly base: RGBA;
      // The background of the selected row and of the row below the pointer.
      readonly max: RGBA;
    };
  };
  // The colors of the added and the removed lines in a diff.
  readonly diff: { readonly highlight: { readonly added: RGBA; readonly removed: RGBA } };
};

// The members of the Plugin Context that the Plugin uses. Only the entry `src/tui.tsx` reads the Plugin Context of this Plugin.
// The entry gives each module only the members that the module uses.
// Plugin.Context is assignable to Host, so a test can give a small fake with no type assertion.
export type Host = {
  readonly options: Context['options'];
  readonly app: Pick<Context['app'], 'version'>;
  readonly ui: Pick<Context['ui'], 'slot' | 'toast'> & {
    // `show` replaces an open dialog of any owner and resets the options, so call `set` after it. `clear` also closes the dialog
    // of any owner.
    readonly dialog: Pick<Context['ui']['dialog'], 'show' | 'set' | 'clear'>;
    readonly router: Pick<Context['ui']['router'], 'navigate' | 'current'>;
    readonly model: Pick<Context['ui']['model'], 'current'>;
  };
  readonly renderer: Pick<Context['renderer'], 'widthMethod'>;
  readonly theme: OpencodeTheme & {
    // The colors on the background of a dialog.
    readonly surface: (name: 'dialog') => OpencodeTheme;
  };
  readonly keymap: Pick<Context['keymap'], 'commands' | 'layer'> & {
    // The mode is `modal` while a dialog of any owner is open.
    readonly mode: Pick<Context['keymap']['mode'], 'current'>;
  };
  readonly storage: Pick<Context['storage'], 'store'>;
  readonly data: {
    // Calls the handler after each event of the type, from each folder and each session. Gives the function that stops it.
    readonly on: <Type extends EventType>(
      type: Type,
      handler: (event: HostEvents[Type]) => void,
    ) => () => void;
    readonly session: {
      readonly get: (sessionID: string) => SessionInfo | undefined;
      // The IDs of all sessions in the family of the session, also the session itself.
      readonly family: (sessionID: string) => ReadonlyArray<string>;
      // Loads a session that opencode does not have.
      readonly sync: Context['data']['session']['sync'];
      // Tells if opencode works in the session. It is `idle` while opencode does not know the status yet.
      readonly status: Context['data']['session']['status'];
      // `list` also gives the prompts that wait, each at the position where the user sent it.
      readonly message: { readonly list: (sessionID: string) => ReadonlyArray<SessionMessage> };
      // The inputs that wait for their delivery. A prompt has the id of its user message.
      readonly pending: { readonly list: (sessionID: string) => ReadonlyArray<PendingInput> };
    };
    // The running background jobs of the session and of each session below it, in no sequence of time. opencode marks this
    // member as experimental, so a version of opencode can be without it. Only `runningJobs` reads it.
    readonly job?: { readonly list: (sessionID: string) => ReadonlyArray<Job> } | undefined;
    readonly location: {
      readonly model: LocationList<Model>;
      readonly skill: LocationList<Skill>;
      readonly mcp: { readonly server: LocationList<McpServer> };
    };
  };
  readonly client: {
    readonly location: Pick<Context['client']['location'], 'get'>;
    readonly config: {
      // Gives the config of a location, from the lowest to the highest priority.
      readonly get: (input: {
        readonly location: { readonly directory: string };
      }) => Promise<ReadonlyArray<ConfigEntry>>;
    };
    readonly message: {
      // Reads the messages from the server. The result does not change the messages that opencode holds.
      readonly list: (input: MessageListInput) => Promise<{
        readonly data: ReadonlyArray<SessionMessage>;
        // `next` gives the page after this one. The last page also has it.
        readonly cursor: { readonly next?: string | null | undefined };
      }>;
    };
    // opencode finds a shell only in its own folder. A request for a shell that the server does not have fails with a
    // `ShellNotFoundError`.
    readonly shell: {
      readonly get: (input: ShellInput) => Promise<{ readonly data: ShellState }>;
      // `cursor` and `limit` are numbers of bytes. A cursor after the end gives no text and the `size` of the output.
      readonly output: (
        input: ShellInput & { readonly cursor: number; readonly limit?: number },
      ) => Promise<{ readonly data: ShellPage }>;
    };
    // Gives the methods of the RPC that the server part registers. A call fails when the location has no server part, for
    // example when only `cli.json` has the Plugin. opencode finds a location by its folder.
    readonly rpc: (definition: typeof StatusRpc) => {
      readonly todowrite: RpcMethod<TodowriteAnswer>;
      readonly folders: RpcMethod<FoldersAnswer>;
      readonly toolCounts: RpcMethod<ToolCountsAnswer>;
    };
  };
};

// One command of a keymap layer.
export type KeymapCommand = NonNullable<
  ReturnType<Parameters<Host['keymap']['layer']>[0]>['commands']
>[number];

type RpcMethod<Answer> = (
  input: Readonly<Record<string, never>>,
  options: { readonly location: { readonly directory: string } },
) => Promise<Answer>;

// One claim of a host slot, for example `{ replace: 'sidebar.footer', render }`.
export type SlotClaim = Parameters<Host['ui']['slot']>[0];
