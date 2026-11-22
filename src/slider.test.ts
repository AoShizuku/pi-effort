import type { Theme } from "@earendil-works/pi-coding-agent";
import type { TUI } from "@earendil-works/pi-tui";
import { describe, expect, it } from "vitest";

import { EffortSlider } from "./slider.js";

const theme = { fg: (_color: string, text: string) => text, bold: (text: string) => text } as unknown as Theme;

const LEVELS = ["off", "low", "medium", "high"] as const;

function slider(overrides: Partial<ConstructorParameters<typeof EffortSlider>[0]> = {}) {
	let renders = 0;
	const confirmed: string[] = [];
	let cancelled = 0;
	const tui = { requestRender: () => (renders += 1) } as unknown as TUI;

	const component = new EffortSlider({
		tui,
		theme,
		levels: LEVELS,
		index: 1,
		onConfirm: (level) => confirmed.push(level),
		onCancel: () => (cancelled += 1),
		...overrides,
	});

	return {
		component,
		confirmed,
		get cancelled() {
			return cancelled;
		},
		get renders() {
			return renders;
		},
	};
}

describe("effort slider", () => {
	it("starts on the level it was given", () => {
		expect(slider().component.level).toBe("low");
	});

	it("moves one stop per arrow key", () => {
		const { component } = slider();
		component.handleInput("\u001b[C");
		expect(component.level).toBe("medium");
		component.handleInput("\u001b[D");
		expect(component.level).toBe("low");
	});

	it("stops at the ends of the track", () => {
		const { component } = slider({ index: 0 });
		component.handleInput("\u001b[D");
		expect(component.level).toBe("off");
		component.handleInput("\u001b[C");
		component.handleInput("\u001b[C");
		component.handleInput("\u001b[C");
		expect(component.level).toBe("high");
	});

	it("redraws when the marker moves", () => {
		const s = slider();
		s.component.handleInput("\u001b[C");
		expect(s.renders).toBe(1);
	});

	it("does not redraw when the marker cannot move", () => {
		const s = slider({ index: 0 });
		s.component.handleInput("\u001b[D");
		expect(s.renders).toBe(0);
	});

	it("confirms the highlighted level on enter", () => {
		const { component, confirmed } = slider();
		component.handleInput("\r");
		expect(confirmed).toEqual(["low"]);
	});

	it("backs out on escape without confirming", () => {
		const s = slider();
		s.component.handleInput("\u001b");
		expect(s.confirmed).toEqual([]);
		expect(s.cancelled).toBe(1);
	});
});
