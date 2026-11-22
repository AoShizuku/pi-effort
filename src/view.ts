import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

import { LEVEL_DESCRIPTIONS, type EffortLevel } from "./levels.js";

/** Left gutter shared with the other pi plugins (pi-shizuku README.md). */
export const GUTTER = 2;

/** Spaces between two level labels on the track. */
const LABEL_GAP = 3;
/** Tightest label gap still readable when the terminal is narrow. */
const MIN_LABEL_GAP = 1;

const FASTER = "Faster";
const SMARTER = "Smarter";

export interface EffortView {
	/** Levels offered by the current model, cheapest first. */
	levels: readonly EffortLevel[];
	/** Index of the highlighted level. */
	index: number;
	/** Level pi would use on its own; marked in the description line. */
	defaultLevel?: EffortLevel;
	/** Model name shown in the right column. */
	modelLabel?: string;
	/** Scope note shown in the right column. */
	scopeLabel?: string;
}

/**
 * One line describing the highlighted level.
 *
 * The wording stays inside pi's vocabulary: the slider talks about thinking
 * levels, and points back at the default the model would use on its own.
 */
export function describeEffort(level: EffortLevel, defaultLevel?: EffortLevel): string {
	if (!defaultLevel) return LEVEL_DESCRIPTIONS[level];
	if (level === defaultLevel) return "The default thinking level for this model";
	return `${LEVEL_DESCRIPTIONS[level]} · default is ${defaultLevel}`;
}

/** Render the whole effort panel at the given viewport width. */
export function renderEffortView(view: EffortView, theme: Theme, width: number): string[] {
	const safeWidth = Math.max(1, width);
	const content = safeWidth > GUTTER ? safeWidth - GUTTER : safeWidth;
	const levels = view.levels.length > 0 ? view.levels : (["medium"] as EffortLevel[]);
	const selected = clamp(view.index, 0, levels.length - 1);

	const lines: string[] = [];
	// The title sits on the top edge, which carries on the editor's top border (design_style.md §4.1);
	// the slider sits in the content column, the key line at column 0.
	lines.push(titledRule(safeWidth, (rule) => theme.fg("borderMuted", rule), theme.bold(theme.fg("accent", "Effort"))));
	lines.push("");

	for (const line of renderTrack(levels, selected, view, theme, content)) {
		lines.push(pad(line));
	}

	lines.push("");
	lines.push(pad(center(theme.fg("muted", describeEffort(levels[selected]!, view.defaultLevel)), content)));
	lines.push("");
	lines.push(theme.fg("dim", "←→ adjust · enter confirm · esc cancel"));

	return lines.map((line) => (visibleWidth(line) > safeWidth ? truncateToWidth(line, safeWidth, "…") : line));
}

/** The three rows of the slider: the end labels, the track, and the level names. */
function renderTrack(
	levels: readonly EffortLevel[],
	selected: number,
	view: EffortView,
	theme: Theme,
	content: number,
): string[] {
	const full = fullLayout(levels, content);
	const right = rightColumn(view, theme);

	if (!full) {
		return compactTrack(levels, selected, right, theme, content);
	}

	const { gap, total, starts } = full;
	const marker = starts[selected]! + Math.floor(levels[selected]!.length / 2);

	const ends = endLabels(total, theme);
	const track = trackRow(total, marker, theme);
	const names = labelRow(levels, selected, gap, theme);

	if (!right) return [ends, track, names];

	return [
		appendRight(ends, right[0]!, content, total),
		appendRight(track, right[1]!, content, total),
		names,
	];
}

/** Right-align a note in the free space next to the track. */
function appendRight(row: string, note: string, content: number, leftWidth: number): string {
	const padWidth = content - leftWidth - visibleWidth(note) - 2;
	if (padWidth <= 0) return row;
	return row + " ".repeat(padWidth) + note;
}

/** Right column: which model is running and what scope the change has. */
function rightColumn(view: EffortView, theme: Theme): [string, string] | undefined {
	const model = view.modelLabel ? theme.fg("muted", view.modelLabel) : undefined;
	const scope = theme.fg("dim", view.scopeLabel ?? "session only");
	if (!model) return undefined;
	return [model, scope];
}

/**
 * Full layout: every level gets a name under the track, spaced far enough
 * apart to read. Returns undefined when the names cannot fit side by side.
 */
function fullLayout(
	levels: readonly EffortLevel[],
	content: number,
): { gap: number; total: number; starts: number[] } | undefined {
	const sum = levels.reduce((acc, level) => acc + level.length, 0);
	for (let gap = LABEL_GAP; gap >= MIN_LABEL_GAP; gap--) {
		const total = sum + gap * (levels.length - 1);
		if (total > content) continue;
		const starts: number[] = [];
		let cursor = 0;
		for (const level of levels) {
			starts.push(cursor);
			cursor += level.length + gap;
		}
		return { gap, total, starts };
	}
	return undefined;
}

/** Narrow-terminal fallback: the track survives, the other names do not. */
function compactTrack(
	levels: readonly EffortLevel[],
	selected: number,
	right: [string, string] | undefined,
	theme: Theme,
	content: number,
): string[] {
	const trackWidth = Math.max(1, content);
	const marker =
		levels.length > 1
			? Math.round((selected * (trackWidth - 1)) / (levels.length - 1))
			: Math.floor(trackWidth / 2);

	const ends = endLabels(trackWidth, theme);
	const track = trackRow(trackWidth, marker, theme);

	const label = levels[selected]!;
	const start = clamp(marker - Math.floor(label.length / 2), 0, Math.max(0, trackWidth - label.length));
	const names = " ".repeat(start) + theme.bold(theme.fg("accent", label));

	if (!right) return [ends, track, names];
	return [
		appendRight(ends, right[0]!, content, trackWidth),
		appendRight(track, right[1]!, content, trackWidth),
		names,
	];
}

/** "Faster" on the left, "Smarter" on the right, both inside the track width. */
function endLabels(trackWidth: number, theme: Theme): string {
	if (trackWidth < FASTER.length + SMARTER.length + 2) return "";
	const spacer = " ".repeat(trackWidth - FASTER.length - SMARTER.length);
	return theme.fg("muted", FASTER + spacer + SMARTER);
}

/** The track itself, with the marker triangle at the given column. */
function trackRow(trackWidth: number, marker: number, theme: Theme): string {
	const column = clamp(marker, 0, Math.max(0, trackWidth - 1));
	const before = "─".repeat(column);
	const after = "─".repeat(Math.max(0, trackWidth - column - 1));
	return theme.fg("muted", before) + theme.fg("accent", "▲") + theme.fg("muted", after);
}

/** The level names under the track, the selected one highlighted. */
function labelRow(levels: readonly EffortLevel[], selected: number, gap: number, theme: Theme): string {
	const parts: string[] = [];
	levels.forEach((level, index) => {
		if (index > 0) parts.push(" ".repeat(gap));
		parts.push(index === selected ? theme.bold(theme.fg("accent", level)) : theme.fg("dim", level));
	});
	return parts.join("");
}

/**
 * A titled rule, `─ left ───── right ─`, the full width (design_style.md §4.1): a bottom panel's top edge, and
 * the same shape for a divider inside a panel. Labels come in already colored; only the rule is painted here.
 * When the row is narrow the fill shrinks to one `─` first, then each right label is tried in turn (full form,
 * then shorter ones) and finally dropped, and last the left label is cut with `…`. The leading `─ ` and the
 * closing `─` always stay.
 */
export function titledRule(
	width: number,
	paint: (rule: string) => string,
	left: string,
	right: string | readonly string[] = [],
): string {
	const rule = (count: number) => paint("─".repeat(count));
	if (width < 4) return rule(Math.max(0, width));
	const leftWidth = visibleWidth(left);
	for (const label of typeof right === "string" ? [right] : right) {
		// `─ ` left ` ` fill ` ` right ` ─`
		const fill = width - leftWidth - visibleWidth(label) - 6;
		if (label && fill >= 1) return `${rule(1)} ${left} ${rule(fill)} ${label} ${rule(1)}`;
	}
	const shown = leftWidth <= width - 4 ? left : truncateToWidth(left, width - 4, "…");
	return `${rule(1)} ${shown} ${rule(width - 3 - visibleWidth(shown))}`;
}

function pad(line: string): string {
	return GUTTER > 0 ? " ".repeat(GUTTER) + line : line;
}

function center(text: string, width: number): string {
	const rest = width - visibleWidth(text);
	if (rest <= 0) return text;
	const left = Math.floor(rest / 2);
	return " ".repeat(left) + text;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), Math.max(min, max));
}
