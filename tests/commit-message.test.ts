import assert from "node:assert/strict";
import test from "node:test";

import type { ExtensionAPI, ExtensionCommandContext } from "@mariozechner/pi-coding-agent";
import commitMessageExtension from "../extensions/commit-message.ts";

type ExecResult = {
	stdout?: string;
	stderr?: string;
	code?: number;
};

function createUi() {
	const notifications: Array<{ message: string; level: "info" | "warning" | "error" }> = [];
	return {
		notifications,
		notify: (message: string, level: "info" | "warning" | "error") => {
			notifications.push({ message, level });
		},
		select: async (_title: string, options: string[]) => options[0],
		editor: async (_title: string, initial: string) => initial,
	};
}

function createCommandContext(overrides?: Partial<ExtensionCommandContext>): ExtensionCommandContext {
	const ui = createUi();

	return {
		hasUI: true,
		ui,
		cwd: process.cwd(),
		sessionManager: {} as ExtensionCommandContext["sessionManager"],
		modelRegistry: {
			getApiKeyAndHeaders: async () => ({ ok: true, apiKey: "test-key", headers: {} }),
		} as ExtensionCommandContext["modelRegistry"],
		model: undefined,
		signal: undefined,
		isIdle: () => true,
		abort: () => {},
		hasPendingMessages: () => false,
		shutdown: () => {},
		getContextUsage: () => undefined,
		compact: () => {},
		getSystemPrompt: () => "",
		waitForIdle: async () => {},
		newSession: async () => ({ cancelled: false }),
		fork: async () => ({ cancelled: false }),
		navigateTree: async () => ({ cancelled: false }),
		switchSession: async () => ({ cancelled: false }),
		reload: async () => {},
		...overrides,
	} as ExtensionCommandContext;
}

function createApi(execImpl: (command: string, args: string[]) => Promise<ExecResult>) {
	const commands = new Map<string, { description?: string; handler: (args: string, ctx: ExtensionCommandContext) => Promise<void> }>();

	const api = {
		exec: execImpl,
		registerCommand: (name: string, options: { description?: string; handler: (args: string, ctx: ExtensionCommandContext) => Promise<void> }) => {
			commands.set(name, options);
		},
	} as unknown as ExtensionAPI;

	commitMessageExtension(api);

	return { commands };
}

test("registers /commit command", async () => {
	const { commands } = createApi(async () => ({ code: 0, stdout: "", stderr: "" }));
	assert.equal(commands.has("commit"), true);
});

test("shows not-a-repo error", async () => {
	const { commands } = createApi(async () => ({ code: 1, stdout: "", stderr: "fatal: not a git repository" }));
	const command = commands.get("commit");
	assert.ok(command);

	const ctx = createCommandContext();
	await command.handler("", ctx);

	assert.deepEqual(ctx.ui.notifications.at(-1), {
		message: "Not a git repository.",
		level: "error",
	});
});

test("bypasses generation with explicit conventional message and commits", async () => {
	const calls: string[] = [];
	const { commands } = createApi(async (command, args) => {
		calls.push(`${command} ${args.join(" ")}`);

		if (args.join(" ") === "diff --staged --stat") {
			return { code: 0, stdout: " extensions/commit-message.ts | 10 +++++-----\n", stderr: "" };
		}
		if (args.join(" ") === "diff --staged") {
			return {
				code: 0,
				stdout: "diff --git a/file.ts b/file.ts\n+const x = 1\n",
				stderr: "",
			};
		}
		if (args.join(" ") === "rev-parse -q --verify MERGE_HEAD") {
			return { code: 1, stdout: "", stderr: "" };
		}
		if (args.join(" ") === "log --oneline -1") {
			return { code: 0, stdout: "abc123 init\n", stderr: "" };
		}
		if (args[0] === "commit" && args[1] === "-m") {
			return { code: 0, stdout: "[main abc123] feat(auth): add login\n", stderr: "" };
		}
		return { code: 0, stdout: "", stderr: "" };
	});

	const command = commands.get("commit");
	assert.ok(command);

	const ctx = createCommandContext({
		ui: {
			...createUi(),
			select: async (_title: string, options: string[]) => {
				const commitOption = options.find((o) => o === "Commit with this message");
				return commitOption ?? options[0];
			},
		},
	});

	await command.handler("feat(auth): add login", ctx);

	assert.equal(
		calls.some((c) => c.startsWith("git commit -m feat(auth): add login")),
		true,
	);
	assert.deepEqual(ctx.ui.notifications.at(-1), {
		message: "Committed: feat(auth): add login",
		level: "info",
	});
});
