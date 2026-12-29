<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

## This repository

`fdw-tgk` holds the turn-based game layer (`@fdw-tgk/*`), the middle one of
three layers, each in its own repository, cloned side by side: `fdw-dnd5` →
`fdw-tgk` → `fdw-kit`.

- **No rule of a particular game** here, and no import from `@fdw-dnd5/*`.
- `packages/<name>`: the packages; `apps/docs`: the documentation; `specs/`:
  roadmap, journal, designs and QA, in French. Code and comments in English.
- `@fdw-kit/*` is linked from `../fdw-kit` (root `package.json`) and consumed
  built: `npm run siblings` rebuilds it after a change there. A package that
  uses it also declares it in its own `dependencies`, by version.
- A need for the layer below is met in `fdw-kit`, following its `CLAUDE.md`,
  not worked around here.
- After a change of the public API, run `npm run siblings && npm run ci` in
  `fdw-dnd5`.

## Environment

- Node 24 (nvm) or above, never the system Node 18: prefix commands with
  `PATH=$(ls -d $HOME/.nvm/versions/node/v24.* | tail -1)/bin:$PATH` (node,
  npm, npx, nx, vitest). If the Nx daemon was started under Node 18: `npx nx daemon --stop`
  or `NX_DAEMON=false`.
- If `NX_WORKSPACE_ROOT_PATH` is set (inherited from the editor), Nx works on
  that repository whatever the current directory: run
  `unset NX_WORKSPACE_ROOT_PATH` first.

## Definition of done

A task is finished only when all of these hold:

1. **Roadmap up to date**: `specs/roadmap.md` holds **only what remains to
   do**; what is done moves to `specs/journal.md` (a dated entry) and to the
   design doc of the phase, and is removed from the roadmap (its "Reste",
   its state in the overview table, the next tasks).
2. **Code formatted**: `npm run format`, then `npm run format:check` is clean.
3. **CI green** locally: `npm run ci` runs the steps of
   `.github/workflows/ci.yml` (format, typecheck, lint, test, build,
   `ci:test`, `docs:check`, `docs:links`,
   `docs:examples`).
   Report any failure with its output; never hide it.
4. **Docs up to date + tutorials**: guides updated and tutorial(s) in
   `apps/docs/src/content/docs/tutorials` (EN and FR, live example).
5. **Test plan and QA up to date** (`specs/qa/`, see below).

## Iteration size

- **No too-small iterations.** Group small sub-steps (the "restes" of a
  phase, neighbouring fixes, related leftovers) into chunks of a few steps,
  delivered together as one iteration: one journal entry, one set of tests
  and docs. Example: 12 micro-steps ship as 3 lots, not 12.
- A big step may be split into sub-steps, but each delivered iteration must
  stay a meaningful chunk. Follow the lots of `specs/roadmap.md`
  ("Les prochaines tâches"); when adding work to the roadmap, group it the
  same way.

## Test plan and QA

`specs/qa/` (strategy in `specs/qa/README.md`) is updated at **every step**:

- **Coverage**: every package's vitest config uses
  `coverage(import.meta.dirname)` from `tools/vitest/coverage.mjs` (a new
  package too). After a step that touches a package: `npm run coverage`
  (or `npx nx test <project>` for the packages touched), then
  `npm run coverage:update` to rewrite the table of
  `specs/qa/test-plan.md`. A package's coverage never drops; a floor
  (`coverage(dir, { lines: N })`) is only ever raised.
- **Test plan** (`specs/qa/test-plan.md`): the family of the package says
  what is newly verified; gaps filled leave its "Manques"; a new package
  joins its family.
- **QA scenarios** (`specs/qa/scenarios/<product>.md`): a feature added or
  changed in an application has its scenario (new ID, never reused), with
  its exact E2E test name, or `À automatiser`, or `Manuel` and why. A new
  product gets its file and a row in `specs/qa/scenarios/README.md`. A
  renamed or removed E2E test updates the scenarios citing it.

## Communication

- Minimal chat replies: a few lines, no option surveys. Effort goes into code,
  tests and docs.
- Never commit, push or open a PR unless explicitly asked.
- **Commit message at the end of every step**: when a step leaves something to
  commit, end the reply with a ready-to-use message for **each repository
  touched** (`type(scope): summary`, in English, as in `git log`).
- Never attribute work to Claude in PRs or commits: no
  `Co-Authored-By: Claude …`, no "🤖 Generated with Claude Code"; Claude never
  appears as author or co-author.

## Token Usage Optimization

- **Subagents (`Task` tool):** Do not spawn subagents by default. Handle tasks sequentially within the main session. Only use a subagent when a broad search risks polluting the main context window, and strictly limit usage to 1 subagent at a time (never spawn parallel subagents).
- **Codebase Exploration:** Prefer targeted `Grep` and `Glob` searches over reading entire files or scanning the whole repository. Read only relevant line ranges (`offset` / `limit`) when inspecting large files.
- **Command Execution:** Truncate or filter verbose terminal outputs (e.g., `| head -n 50` or quiet flags like `--silent`) to avoid injecting thousands of log lines into the context.
- **Responses & Output:** Keep responses concise. Do not echo large blocks of unchanged code already present in files, and skip redundant summaries once edits are complete.
- **Excluded Directories & Files:** Do not read, search, or traverse `node_modules/`, `dist/`, `build/`, `.next/`, `.git/`, `coverage/`, `__pycache__/`, `.venv/`, or lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `uv.lock`) during routine exploration, unless I explicitly ask you to inspect them.
