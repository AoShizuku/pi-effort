import type { Model } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import {
	DEFAULT_EFFORT_LEVEL,
	defaultEffortLevel,
	isEffortLevel,
	modelLabel,
	nearestIndex,
	supportedLevels,
} from "./levels.js";

function model(overrides: Partial<Model<any>> = {}): Model<any> {
	return {
		id: "test-model",
		name: "Test Model",
		provider: "test-provider",
		reasoning: true,
		contextWindow: 200_000,
		maxTokens: 16_000,
		...overrides,
	} as unknown as Model<any>;
}

describe("level names", () => {
	it("accepts every pi thinking level and nothing else", () => {
		for (const level of ["off", "minimal", "low", "medium", "high", "xhigh", "max"]) {
			expect(isEffortLevel(level)).toBe(true);
		}
		expect(isEffortLevel("ultracode")).toBe(false);
		expect(isEffortLevel("")).toBe(false);
	});
});

describe("supported levels", () => {
	it("offers only off for a model that cannot reason", () => {
		expect(supportedLevels(model({ reasoning: false }))).toEqual(["off"]);
	});

	it("offers the mapped levels plus the provider defaults", () => {
		expect(supportedLevels(model())).toEqual(["off", "minimal", "low", "medium", "high"]);
	});

	it("adds xhigh and max only when the model maps them", () => {
		const levels = supportedLevels(model({ thinkingLevelMap: { xhigh: "xhigh" } }));
		expect(levels).toContain("xhigh");
		expect(levels).not.toContain("max");
	});

	it("drops a level the model marks unsupported", () => {
		const levels = supportedLevels(model({ thinkingLevelMap: { minimal: null } }));
		expect(levels).not.toContain("minimal");
	});

	it("falls back to the full ladder without a model", () => {
		expect(supportedLevels(undefined)).toContain("max");
	});
});

describe("default level", () => {
	it("prefers the per-model override", () => {
		const level = defaultEffortLevel(model(), {
			defaultThinkingLevel: "low",
			modelThinkingLevels: { "test-provider/test-model": "high" },
		});
		expect(level).toBe("high");
	});

	it("falls back to the global default", () => {
		expect(defaultEffortLevel(model(), { defaultThinkingLevel: "low" })).toBe("low");
	});

	it("falls back to pi's own default", () => {
		expect(defaultEffortLevel(model(), undefined)).toBe(DEFAULT_EFFORT_LEVEL);
		expect(defaultEffortLevel(model(), { defaultThinkingLevel: "nonsense" })).toBe(DEFAULT_EFFORT_LEVEL);
	});
});

describe("nearest level", () => {
	it("finds an exact match", () => {
		expect(nearestIndex(["off", "low", "high"], "low")).toBe(1);
	});

	it("lands on the closest supported level when the session carries an unsupported one", () => {
		// xhigh is one step above high, minimal is one step below off.
		expect(nearestIndex(["off", "medium", "high"], "xhigh")).toBe(2);
		expect(nearestIndex(["off", "medium", "high"], "minimal")).toBe(0);
	});
});

describe("model label", () => {
	it("names the provider and the model", () => {
		expect(modelLabel(model())).toBe("test-provider/test-model");
		expect(modelLabel(undefined)).toBeUndefined();
	});
});
