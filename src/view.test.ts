import type { Theme } from "@earendil-works/pi-coding-agent";
import { visibleWidth } from "@earendil-works/pi-tui";
import { describe, expect, it } from "vitest";

import { renderEffortView, titledRule } from "./view.js";

const theme = { fg: (_color: string, text: string) => text, bold: (text: string) => text } as unknown as Theme;

const LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

function render(overrides: Partial<Parameters<typeof renderEffortView>[0]> = {}, width = 80): string[] {
	return renderEffortView({ levels: LEVELS, index: 3, ...overrides }, theme, width);
}

describe("effort panel", () => {
	it("opens with the title on the top edge and ends with the key hints", () => {
		const lines = render();
		expect(lines[0]).toBe(`─ Effort ${"─".repeat(71)}`);
		expect(lines[1]).toBe("");
		expect(lines.at(-1)).toBe("←→ adjust · enter confirm · esc cancel");
	});

	it("keeps every line inside the terminal width", () => {
		for (const line of render({}, 100)) {
			expect(visibleWidth(line)).toBeLessThanOrEqual(100);
		}
	});

	it("puts the marker over the selected level", () => {
		const lines = render({ index: 4 });
		const track = lines.find((line) => line.includes("▲"))!;
		const names = lines.find((line) => line.includes("off") && line.includes("high"))!;
		const marker = track.indexOf("▲");
		// The marker sits in the middle of the highlighted name.
		expect(marker - names.indexOf("high")).toBe(Math.floor("high".length / 2));
	});

	it("marks the level the model would use on its own", () => {
		const lines = render({ index: 3, defaultLevel: "medium" });
		expect(lines.some((line) => line.includes("The default thinking level for this model"))).toBe(true);
	});

	it("points at the default level when another one is selected", () => {
		const lines = render({ index: 4, defaultLevel: "medium" });
		expect(lines.some((line) => line.includes("Deep reasoning") && line.includes("default is medium"))).toBe(true);
	});

	it("shows the model and the scope on the right", () => {
		const lines = render({ modelLabel: "test-provider/test-model" });
		expect(lines.some((line) => line.includes("test-provider/test-model"))).toBe(true);
		expect(lines.some((line) => line.includes("session only"))).toBe(true);
	});

	it("falls back to a compact track when the level names do not fit", () => {
		const lines = render({}, 30);
		for (const line of lines) {
			expect(visibleWidth(line)).toBeLessThanOrEqual(30);
		}
		expect(lines.some((line) => line.includes("▲"))).toBe(true);
	});
});

describe("titledRule", () => {
	const plain = (rule: string) => rule;

	it("spans the row with the left label at column 2 and the right label closed by one rule", () => {
		const line = titledRule(30, plain, "Tasks", "3 total");
		expect(line).toBe(`─ Tasks ${"─".repeat(12)} 3 total ─`);
		expect(visibleWidth(line)).toBe(30);
	});

	it("falls back to a shorter right label, then drops it, then cuts the left one", () => {
		expect(titledRule(20, plain, "Tasks", ["1 running, 3 total", "3 total"])).toBe("─ Tasks ── 3 total ─");
		expect(titledRule(12, plain, "Tasks", ["3 total"])).toBe("─ Tasks ────");
		expect(titledRule(8, plain, "Background")).toMatch(/^─ Bac.*….* ─$/);
	});

	it("never leaves the row width", () => {
		for (let width = 1; width < 40; width++) {
			expect(visibleWidth(titledRule(width, plain, "Background tasks", ["1 running, 3 total", "3 total"]))).toBe(width);
		}
	});
});
