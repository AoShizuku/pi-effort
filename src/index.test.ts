import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { describe, expect, it } from "vitest";

import piEffort from "./index.js";
import { SETTINGS_CHANNEL, SETTINGS_PROTOCOL, type SettingsProvider } from "./shizuku-settings.js";

interface FakeCommand {
	description?: string;
	handler: (args: string, ctx: ExtensionCommandContext) => Promise<void>;
}

function setup(options: { hasUI?: boolean; mode?: string } = {}) {
	const commands = new Map<string, FakeCommand>();
	const notices: { message: string; type?: string }[] = [];
	const applied: string[] = [];
	let customCalls = 0;
	const listeners = new Map<string, (data: unknown) => void>();

	const pi = {
		registerCommand: (name: string, command: FakeCommand) => commands.set(name, command),
		getThinkingLevel: () => "medium",
		getSettings: () => ({ defaultThinkingLevel: "medium" }),
		setThinkingLevel: (level: string) => applied.push(level),
		on: () => undefined,
		events: {
			on: (channel: string, handler: (data: unknown) => void) => {
				listeners.set(channel, handler);
				return () => listeners.delete(channel);
			},
		},
	} as unknown as ExtensionAPI;

	piEffort(pi);

	const ctx = {
		hasUI: options.hasUI ?? true,
		mode: options.mode ?? "tui",
		model: undefined,
		ui: {
			notify: (message: string, type?: string) => notices.push({ message, type }),
			custom: async () => {
				customCalls += 1;
				return undefined;
			},
		},
	} as unknown as ExtensionCommandContext;

	return {
		listeners,
		commands,
		notices,
		applied,
		ctx,
		get customCalls() {
			return customCalls;
		},
	};
}

describe("/effort", () => {
	it("registers a command", () => {
		const { commands } = setup();
		expect(commands.has("effort")).toBe(true);
		expect(commands.get("effort")?.description).toContain("/thinking");
	});

	it("sets a level given as an argument", async () => {
		const { commands, applied, notices, ctx } = setup();
		await commands.get("effort")!.handler("high", ctx);
		expect(applied).toEqual(["high"]);
		expect(notices[0]?.message).toContain("high");
	});

	it("refuses an unknown level", async () => {
		const { commands, applied, notices, ctx } = setup();
		await commands.get("effort")!.handler("ultracode", ctx);
		expect(applied).toEqual([]);
		expect(notices[0]?.type).toBe("warning");
	});

	it("opens the slider when no level is given", async () => {
		const s = setup();
		await s.commands.get("effort")!.handler("", s.ctx);
		expect(s.customCalls).toBe(1);
		expect(s.applied).toEqual([]);
	});

	it("does not open a slider without an interactive terminal", async () => {
		const s = setup({ hasUI: false, mode: "rpc" });
		await s.commands.get("effort")!.handler("", s.ctx);
		expect(s.customCalls).toBe(0);
		expect(s.notices[0]?.type).toBe("warning");
	});

	it("gives the /shizuku settings panel a page that opens /effort", () => {
		const { listeners } = setup();
		const providers: SettingsProvider[] = [];
		listeners.get(SETTINGS_CHANNEL)?.({ protocol: SETTINGS_PROTOCOL, register: (provider: SettingsProvider) => providers.push(provider) });
		expect(providers.map((provider) => provider.id)).toEqual(["pi-effort"]);
		expect(providers[0]!.items()).toEqual([expect.objectContaining({ id: "slider", kind: "command", command: "/effort" })]);
	});
});
