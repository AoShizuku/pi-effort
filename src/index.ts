import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

import {
	defaultEffortLevel,
	isEffortLevel,
	LEVEL_DESCRIPTIONS,
	modelLabel,
	nearestIndex,
	supportedLevels,
	type EffortLevel,
} from "./levels.js";
import { exposeSettings, type SettingsProvider } from "./shizuku-settings.js";
import { EffortSlider } from "./slider.js";

const COMMAND = "effort";

/**
 * `/effort` opens a slider over pi's thinking levels: left/right move the
 * marker, Enter applies the level to this session, Esc leaves it alone.
 *
 * The levels are exactly the ones `/thinking` offers — pi has one knob for
 * "how hard should the model think", and this plugin is a different way to
 * turn it, not a second knob.
 */
export default function piEffort(pi: ExtensionAPI): void {
	exposeSettings(pi, SETTINGS_PROVIDER);
	pi.registerCommand(COMMAND, {
		description: "Set the thinking effort with ←/→ (same levels as /thinking)",
		handler: async (args: string, ctx: ExtensionCommandContext) => {
			const levels = supportedLevels(ctx.model);

			const requested = args.trim().toLowerCase();
			if (requested) {
				applyLevel(pi, ctx, requested, levels);
				return;
			}

			if (!ctx.hasUI || ctx.mode !== "tui") {
				ctx.ui.notify("/effort needs the interactive terminal. Use /effort <level> instead.", "warning");
				return;
			}

			if (levels.length <= 1) {
				ctx.ui.notify("This model has no adjustable thinking levels.", "warning");
				return;
			}

			const current = pi.getThinkingLevel();
			const settings = pi.getSettings();
			const index = nearestIndex(levels, current as EffortLevel);
			const defaultLevel = defaultEffortLevel(ctx.model, settings);

			let chosen: EffortLevel | undefined;
			try {
				chosen = await ctx.ui.custom<EffortLevel | undefined>(
					(tui, theme, _keybindings, done) =>
						new EffortSlider({
							tui,
							theme,
							levels,
							index,
							defaultLevel,
							modelLabel: modelLabel(ctx.model),
							onConfirm: (level) => done(level),
							onCancel: () => done(undefined),
						}),
					{ blocked: { kind: "question", message: "Waiting for effort selection" } },
				);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				ctx.ui.notify(`/effort failed: ${message}`, "error");
				return;
			}

			if (!chosen) return;
			pi.setThinkingLevel(chosen);
			ctx.ui.notify(`Thinking effort: ${chosen} — ${LEVEL_DESCRIPTIONS[chosen]}`, "info");
		},
	});
}

/** The /shizuku settings page: nothing to configure, only a way to the slider. */
export const SETTINGS_PROVIDER: SettingsProvider = {
	id: "pi-effort",
	title: "pi-effort",
	description: "Thinking effort slider",
	items: () => [
		{
			id: "slider",
			kind: "command",
			label: "Thinking effort",
			description: "Opens the ←/→ slider. The levels are the ones /thinking offers for the current model; the choice applies to this session.",
			command: "/effort",
		},
	],
	set: (id) => ({ ok: false, error: `${id} is read-only` }),
};

/** `/effort <level>` sets the level straight away. */
function applyLevel(
	pi: ExtensionAPI,
	ctx: ExtensionCommandContext,
	requested: string,
	levels: readonly EffortLevel[],
): void {
	if (!isEffortLevel(requested)) {
		ctx.ui.notify(`Unknown effort level "${requested}". Try: ${levels.join(", ")}.`, "warning");
		return;
	}
	pi.setThinkingLevel(requested);
	ctx.ui.notify(`Thinking effort: ${requested} — ${LEVEL_DESCRIPTIONS[requested]}`, "info");
}
