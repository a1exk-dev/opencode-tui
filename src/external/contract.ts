import type { Parts } from '../parts/context.ts';
import type { PublicInput, SidebarPluginContent } from '../plugins/plugin.ts';
import type { OwnReaders, OwnSettings, OwnValues } from '../settings/setting.ts';

// The version of the contract between this Plugin and the Plugin of an author. The contract is the types of this file and the types
// that they use. The version goes up only when one of the 2 sides can fail.
export const CONTRACT_VERSION = 1;

// The contract versions that this Plugin can draw.
export const SUPPORTED_VERSIONS: ReadonlyArray<number> = [CONTRACT_VERSION];

// What the Sidebar gives to the shared parts of an External Sidebar plugin. The build of the author copies the shared parts, so a
// copy does not see the Solid contexts of the Sidebar.
export type Internal = {
  // The theme, the clock, and the row background.
  readonly parts: Parts;
  // The terminal columns next to the title in the title row. The first layout sets the width, so read it while you draw.
  readonly titleRoom: () => number;
};

// The input of `create` in an entry. The author does not see `internal`.
export type EntryInput<Values extends OwnValues = OwnValues> = PublicInput & {
  readonly settings: OwnReaders<Values>;
  readonly internal: Internal;
};

// The `plugin` of an entry.
export type EntryPlugin = {
  readonly id: string;
  readonly title: string;
  readonly settings?: OwnSettings;
  readonly create: (input: EntryInput) => SidebarPluginContent;
};
