import type { Model } from "@earendil-works/pi-ai";
import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";

/**
 * Effort levels pi can drive, ordered from cheapest/fastest to deepest.
 *
 * The names are pi's own thinking levels: pi has a single knob for "how hard
 * should the model think", and the providers map it onto their own effort /
 * reasoning-budget parameter. The slider in this plugin only changes which
 * rung of that ladder is active.
 */
export const EFFORT_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

export type EffortLevel = (typeof EFFORT_LEVELS)[number];

/**
 * One line per level, worded like pi's own thinking level list so the two
 * pickers describe the same rung the same way.
 */
export const LEVEL_DESCRIPTIONS: Record<EffortLevel, string> = {
	off: "No reasoning",
	minimal: "Very brief reasoning (~1k tokens)",
	low: "Light reasoning (~2k tokens)",
	medium: "Moderate reasoning (~8k tokens)",
	high: "Deep reasoning (~16k tokens)",
	xhigh: "Extra-high reasoning (~32k tokens)",
	max: "Maximum reasoning",
};

/** pi's own fallback when nothing is configured. */
export const DEFAULT_EFFORT_LEVEL: EffortLevel = "medium";

export function isEffortLevel(value: string): value is EffortLevel {
	return (EFFORT_LEVELS as readonly string[]).includes(value);
}

/**
 * Levels the current model can actually run, cheapest first.
 *
 * Models that do not reason at all only offer "off"; models that map extra
 * levels (xhigh / max) only offer them when the provider understands them.
 */
export function supportedLevels(model: Model<any> | undefined): EffortLevel[] {
	if (!model) return [...EFFORT_LEVELS];
	return getSupportedThinkingLevels(model) as EffortLevel[];
}

/** Settings subset the plugin reads to find the model's default level. */
export interface EffortSettings {
	defaultThinkingLevel?: string;
	modelThinkingLevels?: Record<string, string>;
}

/**
 * The level pi would fall back to for this model: a per-model override first,
 * then the global default, then pi's own default.
 */
export function defaultEffortLevel(
	model: Model<any> | undefined,
	settings: EffortSettings | undefined,
): EffortLevel {
	if (model && settings?.modelThinkingLevels) {
		const perModel = settings.modelThinkingLevels[`${model.provider}/${model.id}`];
		if (perModel && isEffortLevel(perModel)) return perModel;
	}
	const global = settings?.defaultThinkingLevel;
	if (global && isEffortLevel(global)) return global;
	return DEFAULT_EFFORT_LEVEL;
}

/**
 * Index of `level` inside `levels`, falling back to the closest supported
 * level. A session can carry a level the current model no longer supports
 * (the model was switched), and the slider still has to open on something.
 */
export function nearestIndex(levels: readonly EffortLevel[], level: EffortLevel): number {
	const exact = levels.indexOf(level);
	if (exact !== -1) return exact;

	const target = EFFORT_LEVELS.indexOf(level);
	let best = 0;
	let bestDistance = Number.POSITIVE_INFINITY;
	levels.forEach((candidate, index) => {
		const distance = Math.abs(EFFORT_LEVELS.indexOf(candidate) - target);
		if (distance < bestDistance) {
			bestDistance = distance;
			best = index;
		}
	});
	return best;
}

/** Short label shown on the right of the slider. */
export function modelLabel(model: Model<any> | undefined): string | undefined {
	if (!model) return undefined;
	return `${model.provider}/${model.id}`;
}
