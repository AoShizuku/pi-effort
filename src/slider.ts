import type { Theme } from "@earendil-works/pi-coding-agent";
import { matchesKey, type Component, type Focusable, type TUI } from "@earendil-works/pi-tui";

import type { EffortLevel } from "./levels.js";
import { renderEffortView } from "./view.js";

export interface EffortSliderOptions {
	tui: TUI;
	theme: Theme;
	/** Levels offered by the current model, cheapest first. */
	levels: readonly EffortLevel[];
	/** Level the slider opens on. */
	index: number;
	/** Level pi would use on its own; marked in the description line. */
	defaultLevel?: EffortLevel;
	/** Model name shown in the right column. */
	modelLabel?: string;
	/** Scope note shown in the right column. */
	scopeLabel?: string;
	/** Called with the highlighted level when the user confirms. */
	onConfirm: (level: EffortLevel) => void;
	/** Called when the user backs out. */
	onCancel: () => void;
}

/**
 * The effort slider: a horizontal track with one stop per thinking level.
 *
 * Left/right move the marker, Enter confirms, Esc backs out without changing
 * anything. The level is only applied when the user confirms, so browsing the
 * rungs never changes the session.
 */
export class EffortSlider implements Component, Focusable {
	focused = false;

	private index: number;

	constructor(private readonly options: EffortSliderOptions) {
		this.index = clamp(options.index, 0, Math.max(0, options.levels.length - 1));
	}

	/** Level currently under the marker. */
	get level(): EffortLevel {
		return this.options.levels[this.index] ?? "medium";
	}

	render(width: number): string[] {
		return renderEffortView(
			{
				levels: this.options.levels,
				index: this.index,
				defaultLevel: this.options.defaultLevel,
				modelLabel: this.options.modelLabel,
				scopeLabel: this.options.scopeLabel,
			},
			this.options.theme,
			width,
		);
	}

	invalidate(): void {
		// Nothing is cached; every render rebuilds the panel from the current index.
	}

	handleInput(data: string): void {
		if (matchesKey(data, "left")) {
			this.move(-1);
			return;
		}
		if (matchesKey(data, "right")) {
			this.move(1);
			return;
		}
		if (matchesKey(data, "enter")) {
			this.options.onConfirm(this.level);
			return;
		}
		if (matchesKey(data, "escape") || matchesKey(data, "ctrl+c")) {
			this.options.onCancel();
		}
	}

	/** Move the marker one stop; the ends of the track are hard stops. */
	private move(delta: number): void {
		const last = Math.max(0, this.options.levels.length - 1);
		const next = clamp(this.index + delta, 0, last);
		if (next === this.index) return;
		this.index = next;
		this.options.tui.requestRender();
	}
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), Math.max(min, max));
}
