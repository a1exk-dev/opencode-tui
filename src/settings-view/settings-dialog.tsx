import type { JSX } from '@opentui/solid';
import { For, Show } from 'solid-js';
import type { Host } from '../host.ts';
import { useReleaseClick } from '../parts/release-click.ts';
import { Rule } from '../parts/rule.tsx';
import type { ReadableTheme } from '../readable-colors/readable-theme.ts';
import type { SettingsEditor } from '../settings/settings.ts';
import { Cell } from './cell.tsx';
import { LevelView } from './level-view.tsx';
import type { LevelState } from './open-levels.ts';
import { createOpenLevels } from './open-levels.ts';
import { topLevel } from './top-level.ts';

const PADDING = 2;

// The rows above and below the level: the title row, the rule, a blank row after each of them, and the blank rows at the 2 ends.
// opencode draws the blank row at the top.
const OUTER_ROWS = 6;

// The title row with the names of the open levels, and the current level.
export function SettingsDialog(props: {
  readonly keymap: Pick<Host['keymap'], 'layer'>;
  readonly theme: ReadableTheme;
  readonly edit: SettingsEditor;
  readonly onClose: () => void;
}): JSX.Element {
  const levels = createOpenLevels((open) => topLevel(props.edit, open));
  const close = useReleaseClick(() => {
    props.onClose();
  });
  return (
    <box paddingLeft={PADDING} paddingRight={PADDING} paddingBottom={1} gap={1}>
      <box flexDirection="row" flexShrink={0} justifyContent="space-between">
        {/* On a narrow screen, the row cuts the names and not `esc`. */}
        <box flexDirection="row" flexShrink={1} overflow="hidden">
          <For each={levels.all()}>
            {({ level }, index): JSX.Element => (
              <>
                <Show when={index() > 0}>
                  <Cell text=" › " color={props.theme.text.muted} />
                </Show>
                <Cell text={level.title} color={props.theme.text.base} bold />
              </>
            )}
          </For>
        </box>
        <box flexShrink={0} paddingLeft={1} {...close}>
          <Cell text="esc" color={props.theme.text.muted} />
        </box>
      </box>
      <Rule glyph="═" color={props.theme.text.faint} />
      <Show when={levels.current()} keyed>
        {(state: LevelState): JSX.Element => (
          <LevelView
            state={state}
            outerRows={OUTER_ROWS}
            keymap={props.keymap}
            theme={props.theme}
            onBack={levels.back}
          />
        )}
      </Show>
    </box>
  );
}
