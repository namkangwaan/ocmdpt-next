# Migrate Node.js to v24 LTS & Enforce `.nvmrc` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Standardize the `ocmdpt-next` repository on Node.js v24 LTS (`24`) via `.nvmrc`, `package.json` `engines`, Docker base images, and local `nvm-windows` setup (migrating off Node 20/22/26).

**Architecture:** Pin major version `24` in `.nvmrc` at repo root so nvm/CI/IDEs resolve the same LTS runtime, enforce `>=24 <25` in `package.json`, update `Dockerfile` to `node:24-alpine`, and install/activate Node 24 + `pnpm` shim on the local Windows `nvm` environment.

**Tech Stack:** Node.js v24 LTS, `nvm-windows`, `pnpm@10.28.1`, Next.js 16.2.2, TypeScript 5, Docker (`node:24-alpine`).

## Global Constraints

- Pin Node.js major version `24` in `.nvmrc` (exact content: `24` + trailing newline).
- Keep `packageManager` as `pnpm@10.28.1` in `package.json`.
- Do not break `pnpm test:unit` (`node --test tests/unit/*.test.ts`), `pnpm lint`, `pnpm exec tsc --noEmit`, or `pnpm build`.
- On Windows (`nvm-windows`), `nvm` does not auto-switch on `cd`; document `nvm use` / `nvm reshim` after installing Node 24.

## Review Focus

- `pnpm` shim missing after switching to a fresh Node 24 install in `nvm-windows` -> run `npm install -g pnpm@10.28.1` (or `corepack enable`) and `nvm reshim`.
- Native TypeScript execution in `node --test tests/unit/*.test.ts` on Node 24 -> verify unit tests pass on Node 24 without flags.
- `DEP0205` (`module.register()` deprecation warning) seen on Node 26 -> verify whether Node 24 eliminates it during `pnpm dev`.
- `Dockerfile` Node base image mismatch (`node:20-alpine` vs `node:24-alpine`) -> align both `builder` and `runner` stages.
- `TASKLIST_TODO.md` and `CHANGELOG.md` tracking rules in `AGENTS.md` -> update when migration tasks are completed.

---

### Task 1: Add `.nvmrc` and Pin Node.js v24 in `package.json` & `Dockerfile`

**Files:**
- Create: `.nvmrc`
- Modify: `package.json`
- Modify: `Dockerfile:2,18`

- [x] **Step 1: Create `.nvmrc` at repository root**

```text
24
```

- [x] **Step 2: Add `engines.node` to `package.json`**

Add `"engines": { "node": ">=24 <25" }` to `package.json` so `pnpm` and CI validate the Node 24 LTS range.

- [x] **Step 3: Update `Dockerfile` base images to `node:24-alpine`**

Update both `FROM node:20-alpine AS builder` and `FROM node:20-alpine AS runner` to `node:24-alpine`.

---

### Task 2: Install and Activate Node.js v24 LTS Locally (`nvm-windows`)

**Files:**
- Modify: `GEMINI.md` (if needed for `.nvmrc` / `nvm use 24` notes)
- Modify: `README.md` (document Node 24 LTS + `.nvmrc`)

- [x] **Step 1: Install Node 24 LTS via `nvm-windows`**

Run: `nvm install 24`
Expected: Downloads and installs the latest Node 24.x LTS release.

- [x] **Step 2: Activate Node 24 and set up `pnpm` shim**

Run:
```powershell
nvm use 24
node -v
corepack enable
corepack prepare pnpm@10.28.1 --activate
nvm reshim
pnpm -v
```
Expected: `node -v` outputs `v24.x.x` and `pnpm -v` outputs `10.28.1`.

---

### Task 3: Verify Build, Type-Check, Lint, and Tests on Node.js v24

- [x] **Step 1: Run TypeScript check, ESLint, unit tests, and production build**

Run:
```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm test:unit
pnpm build
```
Expected: All commands exit with code `0` on Node v24.x.

- [x] **Step 2: Update `TASKLIST_TODO.md` and `CHANGELOG.md`**

Record completion of the Node.js v24 + `.nvmrc` migration per `AGENTS.md` rules.
