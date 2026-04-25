# @s1lver091/pi-commit-message

A [pi](https://github.com/badlogic/pi-mono) extension that adds the `/commit` command to generate Conventional Commits messages from staged diffs and commit directly.

## Features

- Reads staged git diff automatically
- Generates Conventional Commits messages using the active LLM
- Interactive confirmation loop: commit, edit, regenerate, or cancel
- Smart scope detection from changed files
- Handles edge cases: initial commits, merge resolutions, large diffs, binary files
- Safe git operations using array-form arguments

## Installation

### From npm

```bash
pi install npm:@s1lver091/pi-commit-message
```

### From GitHub

```bash
pi install git:github.com/s1lver091/pi-commit-message
```

### Local development

```bash
pi install /path/to/pi-commit-message
```

## Usage

```
/commit                     — generates message from diff
/commit closes #42          — passes extra context to the LLM
/commit feat(auth): add login  — bypasses generation with explicit message
```

## Local verification

```bash
npm run check
```

## Project structure

```
├── extensions/
│   └── commit-message.ts    — main extension implementation
├── tests/
│   └── commit-message.test.ts  — automated tests
├── commit-message.md        — functional specifications
├── package.json
└── README.md
```

## License

MIT
