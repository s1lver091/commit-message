import assert from "node:assert/strict";
import test from "node:test";

function truncateDiff(diff: string, maxLength = 8000): string {
	if (diff.length <= maxLength) {
		return diff;
	}
	return `${diff.slice(0, maxLength)}\n[diff truncated for length]`;
}

function detectScope(diff: string): string {
	const files = new Set<string>();
	const re = /^diff --git a\/(\S+)/gm;
	let match: RegExpExecArray | null;

	while ((match = re.exec(diff)) !== null) {
		files.add(match[1]);
	}

	const changedFiles = [...files];
	if (changedFiles.length === 0) {
		return "";
	}

	if (changedFiles.length === 1) {
		const file = changedFiles[0].split("/").pop() ?? changedFiles[0];
		const dotIndex = file.lastIndexOf(".");
		return dotIndex > 0 ? file.slice(0, dotIndex) : file;
	}

	const topLevelDirs = changedFiles
		.map((f) => f.split("/")[0])
		.filter((d) => d.length > 0);
	const uniqueDirs = [...new Set(topLevelDirs)];

	return uniqueDirs.length === 1 ? uniqueDirs[0] : "";
}

function looksLikeConventionalCommitSubject(input: string): boolean {
	const re = /^\w+(\(\w+\))?!?:/;
	return re.test(input.trim());
}

function firstLine(message: string): string {
	return (message.split(/\r?\n/)[0] ?? "").trim();
}

// detectScope tests
test("detectScope: single file without extension", () => {
	assert.equal(detectScope("diff --git a/foo.ts b/foo.ts"), "foo");
});

test("detectScope: single file with extension", () => {
	assert.equal(detectScope("diff --git a/README.md b/README.md"), "README");
});

test("detectScope: single file in nested path", () => {
	assert.equal(detectScope("diff --git a/src/bar.ts b/src/bar.ts"), "bar");
});

test("detectScope: multiple files in same directory", () => {
	assert.equal(
		detectScope("diff --git a/lib/a.ts\ndiff --git a/lib/b.ts"),
		"lib",
	);
});

test("detectScope: multiple files in different directories", () => {
	assert.equal(
		detectScope("diff --git a/src/a.ts\ndiff --git a/docs/b.ts"),
		"",
	);
});

test("detectScope: empty diff", () => {
	assert.equal(detectScope(""), "");
});

// truncateDiff tests
test("truncateDiff: short diff unchanged", () => {
	assert.equal(truncateDiff("hello world", 8000), "hello world");
});

test("truncateDiff: exact length unchanged", () => {
	const diff = "a".repeat(8000);
	assert.equal(truncateDiff(diff, 8000), diff);
});

test("truncateDiff: truncates long diff", () => {
	const diff = "a".repeat(9000);
	const result = truncateDiff(diff, 8000);
	assert.ok(result.length < diff.length);
	assert.ok(result.includes("[diff truncated for length]"));
});

test("truncateDiff: custom max length", () => {
	const diff = "hello world!";
	const result = truncateDiff(diff, 5);
	assert.equal(result, "hello\n[diff truncated for length]");
});

// looksLikeConventionalCommitSubject tests
test("looksLikeConventionalCommitSubject: valid feat", () => {
	assert.equal(looksLikeConventionalCommitSubject("feat: add login"), true);
});

test("looksLikeConventionalCommitSubject: valid fix with scope", () => {
	assert.equal(looksLikeConventionalCommitSubject("fix(api): handle null"), true);
});

test("looksLikeConventionalCommitSubject: valid with breaking change", () => {
	assert.equal(looksLikeConventionalCommitSubject("feat!: major"), true);
});

test("looksLikeConventionalCommitSubject: valid with scope and breaking", () => {
	assert.equal(looksLikeConventionalCommitSubject("fix(core)!: remove deprecated"), true);
});

test("looksLikeConventionalCommitSubject: valid docs type", () => {
	assert.equal(looksLikeConventionalCommitSubject("docs: update README"), true);
});

test("looksLikeConventionalCommitSubject: valid chore type", () => {
	assert.equal(looksLikeConventionalCommitSubject("chore(deps): bump version"), true);
});

test("looksLikeConventionalCommitSubject: invalid — no type", () => {
	assert.equal(looksLikeConventionalCommitSubject("closes #42"), false);
});

test("looksLikeConventionalCommitSubject: invalid — no colon", () => {
	assert.equal(looksLikeConventionalCommitSubject("feat add login"), false);
});

test("looksLikeConventionalCommitSubject: invalid — empty string", () => {
	assert.equal(looksLikeConventionalCommitSubject(""), false);
});

test("looksLikeConventionalCommitSubject: trims whitespace", () => {
	assert.equal(looksLikeConventionalCommitSubject("  feat: add login  "), true);
});

// firstLine tests
test("firstLine: single line message", () => {
	assert.equal(firstLine("feat: add login"), "feat: add login");
});

test("firstLine: multiline message", () => {
	assert.equal(
		firstLine("feat: add login\n\nbody text\nmore body"),
		"feat: add login",
	);
});

test("firstLine: message with empty first line", () => {
	assert.equal(firstLine("\nfeat: add login"), "");
});

test("firstLine: windows line endings", () => {
	assert.equal(
		firstLine("feat: add login\r\n\r\nbody text"),
		"feat: add login",
	);
});
