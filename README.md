# BuildReceipt

**The verifiable “nutrition label” for hackathon builds.**

Paste a GitHub repository (or drop local project files offline) and generate a tamper-evident, SHA-256-verified provenance receipt covering **commit timeline bounds**, **multi-ecosystem dependency credits**, **structured AI-assistance disclosure**, and **credential/secret hygiene**—formatted for one-click Devpost and README submission.

Built for **LaunchPad Hacks 2026** (Oct 16, 2026 12:00 AM ET – Dec 4, 2026 5:00 PM ET).

---

## The Problem

Hackathon rules require every team to:
1. **Distinguish original event-window work from pre-existing code**,
2. **Credit open-source libraries, datasets, and AI tools**, and
3. **Avoid leaking secrets, API keys, or private credentials**.

In practice, teams scramble to assemble this manually in a Devpost textbox minutes before deadline, and judges have only a few minutes per repo to verify compliance. Meanwhile, automated “AI code detectors” are unreliable and adversarial.

## The Solution

**BuildReceipt** replaces guesswork with honest, structured, cryptographically verifiable self-disclosure:

- **Commit Timeline Provenance** — Classifies commits into **in-window**, **pre-existing**, and **post-deadline** using timezone- and DST-aware bounds (including a 1-click **LaunchPad Hacks 2026** Eastern Time preset).
- **Multi-Ecosystem Dependency Credits** — Automatically parses `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, and `go.mod`, tagging frameworks, libraries, and runtime AI SDKs (`openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, `langchain`, `ollama`, etc.).
- **Structured AI-Assistance Disclosure** — Captures AI tools used, scope of assistance, estimated AI/human split, runtime AI APIs, and human verification notes.
- **Credential & Secret Hygiene Audit** — Scans repository trees and manifests for committed `.env` files, private keys (`*.pem`, `id_rsa`), credential files, and exposed token patterns (`sk-...`, `ghp_...`, `AIza...`, `AKIA...`) before you submit.
- **Deterministic SHA-256 Receipt & Built-In Verifier** — Canonicalizes the receipt JSON (`buildreceipt.v1`), hashes it client-side with the Web Crypto API (`SubtleCrypto` SHA-256), and exports both ready-to-paste **Devpost Markdown** and a verifiable **`build-receipt.json`**. Anyone (including judges) can paste the JSON into the **Verifier** tab to detect even a single-character tamper.

---

## Quick 60-Second Demo Walkthrough

1. **Try the built-in Sample Workspaces** (no GitHub token needed):
   - **FinFlow (`CRITICAL · Leak Flagged`)** — Demonstrates catching pre-existing October commits and an accidentally committed `.env.local` file.
   - **PulseTutor (`PASS · 88% In-Window`)** — Demonstrates a clean Next.js + OpenAI sprint build with structured AI disclosure.
   - **VerifiableCLI (`PASS · 100% In-Window`)** — Demonstrates polyglot Rust (`Cargo.toml`) + Python (`pyproject.toml`) attribution.
2. **Inspect any real GitHub repo** — Paste `owner/repo` or a full URL, select the **LaunchPad Hacks 2026** window preset, and inspect in a strict **3-call GitHub API budget** with ETag caching.
3. **Verify tamper resistance** — Export `build-receipt.json`, open the **Verifier** tab, confirm the green SHA-256 match, then edit any single value in the JSON to watch verification fail immediately.

---

## Architecture & Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- **GitHub Inspection Engine (`app/api/github/inspect/route.ts`):** Strict 3-call budget per inspection (repo metadata, commit slice, recursive tree) with in-memory ETag caching and raw manifest offloading.
- **Offline-First Support:** Drag-and-drop local folder scanning + pasted `git log` parsing + IndexedDB draft auto-save (`lib/indexed-db.ts`).
- **Deterministic Provenance (`lib/crypto-receipt.ts`):** Recursive key-sorted canonical JSON + Web Crypto `SHA-256` digest + standalone verification logic.
- **Timezone Engine (`lib/timeline.ts`):** Two-pass `Intl.DateTimeFormat` wall-clock-to-UTC resolution that accurately handles DST transitions (e.g., EDT in October → EST in December for LaunchPad Hacks).

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
# Production build & lint check
npm run lint
npm run build
```

---

## Known Limitations

- **Git metadata is not biometric proof:** Commit timestamps reflect Git metadata and cannot cryptographically prove who typed each line; BuildReceipt supports honest, structured self-disclosure rather than replacing manual code review.
- **GitHub API slice & rate limits:** Unauthenticated public GitHub requests inspect the latest commit slice within GitHub's public rate limit (60 req/hr). Teams with larger or private repositories can provide an optional session-only PAT or use the **Local Files** offline mode.
- **Heuristic secret scanning:** Secret hygiene checks use path and regex heuristics on inspected manifests and tree paths; they complement (and do not replace) rotating compromised keys or full git-history scanners.

---

## Our Own BuildReceipt

> _Before submitting to Devpost, run BuildReceipt on this repository using the **LaunchPad Hacks 2026** preset and paste the generated Markdown receipt here!_
