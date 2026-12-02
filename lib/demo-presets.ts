import { parseAllManifests } from "./parsers";
import { scanRepositorySecurity } from "./security-scanner";
import type {
  AiDisclosure,
  ApiBudgetTelemetry,
  CommitRecord,
  DependencyItem,
  HackathonWindow,
  RepoMetadata,
  SecurityFinding,
} from "./types";

export interface DemoPreset {
  id: string;
  label: string;
  badge: string;
  summary: string;
  repoUrl: string;
  repoMeta: RepoMetadata;
  window: HackathonWindow;
  commits: CommitRecord[];
  dependencies: DependencyItem[];
  securityFindings: SecurityFinding[];
  aiDisclosure: AiDisclosure;
  telemetry: ApiBudgetTelemetry;
}

const PRESET_1_RAW_FILES: Record<string, string> = {
  "package.json": JSON.stringify(
    {
      name: "pulse-tutor",
      version: "0.1.0",
      dependencies: {
        next: "^16.1.0",
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        openai: "^4.77.0",
        ai: "^4.0.15",
        "@ai-sdk/openai": "^1.0.8",
        zod: "^3.24.1",
        "lucide-react": "^0.468.0",
      },
      devDependencies: {
        typescript: "^5.7.2",
        tailwindcss: "^4.0.0",
        eslint: "^9.16.0",
        vitest: "^2.1.8",
      },
    },
    null,
    2
  ),
  ".gitignore": "node_modules/\n.next/\n.env\n.env*.local\ndist/\n",
};

const PRESET_1_TREE = [
  "README.md",
  "package.json",
  ".gitignore",
  ".env.example",
  "tsconfig.json",
  "app/layout.tsx",
  "app/page.tsx",
  "app/api/tutor/route.ts",
  "lib/spaced-repetition.ts",
  "components/StudyCard.tsx",
  "components/QuizSession.tsx",
];

const PRESET_1_COMMITS: CommitRecord[] = [
  {
    sha: "9a1f8c2d4e5b6a7c8d9e0f1a2b3c4d5e6f7a8b9c",
    shortSha: "9a1f8c2",
    message: "feat: finalize seed data and markdown export template",
    authorName: "Maya Lin",
    authorLogin: "mayalin",
    timestampUtc: "2026-11-22T14:42:00Z",
  },
  {
    sha: "8b2e7d1c3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8d",
    shortSha: "8b2e7d1",
    message: "fix: guard streaming timeout when OpenAI response stalls",
    authorName: "Devon Patel",
    authorLogin: "devonp",
    timestampUtc: "2026-11-22T12:15:00Z",
  },
  {
    sha: "7c3d6e0b2a1f4c5d6e7f8a9b0c1d2e3f4a5b6c7e",
    shortSha: "7c3d6e0",
    message: "feat: add SM-2 spaced repetition scheduler + unit tests",
    authorName: "Maya Lin",
    authorLogin: "mayalin",
    timestampUtc: "2026-11-22T09:30:00Z",
  },
  {
    sha: "6d4c5f9a1b2e3d4c5b6a7f8e9d0c1b2a3f4e5d6f",
    shortSha: "6d4c5f9",
    message: "feat: build interactive flashcard canvas with keyboard shortcuts",
    authorName: "Elena Torres",
    authorLogin: "etorres",
    timestampUtc: "2026-11-22T03:18:00Z",
  },
  {
    sha: "5e5b4a8f0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5a",
    shortSha: "5e5b4a8",
    message: "feat: wire Vercel AI SDK streaming route for Socratic hints",
    authorName: "Devon Patel",
    authorLogin: "devonp",
    timestampUtc: "2026-11-21T22:50:00Z",
  },
  {
    sha: "4f6a3b7e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4f",
    shortSha: "4f6a3b7",
    message: "feat: scaffold Next.js 16 app shell and Tailwind theme tokens",
    authorName: "Elena Torres",
    authorLogin: "etorres",
    timestampUtc: "2026-11-21T16:10:00Z",
  },
  {
    sha: "3a7b2c6d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b",
    shortSha: "3a7b2c6",
    message: "chore: add .env.example template and README architecture diagram",
    authorName: "Maya Lin",
    authorLogin: "mayalin",
    timestampUtc: "2026-11-21T04:05:00Z",
  },
  {
    sha: "2b8c1d5e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c",
    shortSha: "2b8c1d5",
    message: "chore: initial create-next-app starter template before kickoff",
    authorName: "Maya Lin",
    authorLogin: "mayalin",
    timestampUtc: "2026-11-20T22:15:00Z",
  },
];

const PRESET_2_RAW_FILES: Record<string, string> = {
  "apps/web/package.json": JSON.stringify(
    {
      name: "finflow-web",
      version: "0.4.2",
      dependencies: {
        react: "^18.3.1",
        "react-dom": "^18.3.1",
        recharts: "^2.14.1",
        "lucide-react": "^0.454.0",
      },
      devDependencies: {
        vite: "^5.4.10",
        typescript: "^5.6.3",
      },
    },
    null,
    2
  ),
  "services/agent/requirements.txt": [
    "fastapi==0.115.5",
    "uvicorn==0.32.1",
    "anthropic>=0.40.0",
    "langchain-core>=0.3.20",
    "pydantic>=2.10.2",
    "httpx==0.28.0",
  ].join("\n"),
  ".gitignore": "node_modules/\n__pycache__/\ndist/\n",
};

const PRESET_2_TREE = [
  "README.md",
  ".gitignore",
  ".env.local",
  "apps/web/package.json",
  "apps/web/src/App.tsx",
  "apps/web/src/components/CashflowChart.tsx",
  "services/agent/requirements.txt",
  "services/agent/main.py",
  "services/agent/categorizer.py",
  "services/agent/credentials.json",
];

const PRESET_2_COMMITS: CommitRecord[] = [
  {
    sha: "f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0",
    shortSha: "f1a2b3c",
    message: "docs: fix broken architecture diagram link in README after deadline",
    authorName: "Marcus Vance",
    authorLogin: "mvance",
    timestampUtc: "2026-11-22T18:20:00Z",
  },
  {
    sha: "e2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1",
    shortSha: "e2b3c4d",
    message: "feat: add anomaly alert banner and CSV export endpoint",
    authorName: "Priya Nair",
    authorLogin: "pnair",
    timestampUtc: "2026-11-22T14:55:00Z",
  },
  {
    sha: "d3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2",
    shortSha: "d3c4d5e",
    message: "feat: connect Anthropic tool-calling categorizer to FastAPI",
    authorName: "Marcus Vance",
    authorLogin: "mvance",
    timestampUtc: "2026-11-22T08:12:00Z",
  },
  {
    sha: "c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3",
    shortSha: "c4d5e6f",
    message: "feat: build cashflow projection chart in React",
    authorName: "Priya Nair",
    authorLogin: "pnair",
    timestampUtc: "2026-11-21T20:40:00Z",
  },
  {
    sha: "b5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4",
    shortSha: "b5e6f7a",
    message: "feat: add FastAPI healthcheck and CORS middleware",
    authorName: "Marcus Vance",
    authorLogin: "mvance",
    timestampUtc: "2026-11-21T05:30:00Z",
  },
  {
    sha: "a6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5",
    shortSha: "a6f7a8b",
    message: "chore: pre-existing monorepo template + auth middleware",
    authorName: "Marcus Vance",
    authorLogin: "mvance",
    timestampUtc: "2026-10-14T19:00:00Z",
  },
  {
    sha: "97a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6",
    shortSha: "97a8b9c",
    message: "init: university capstone base repository setup",
    authorName: "Marcus Vance",
    authorLogin: "mvance",
    timestampUtc: "2026-10-10T15:25:00Z",
  },
];

const PRESET_3_RAW_FILES: Record<string, string> = {
  "Cargo.toml": `[package]
name = "verifiable-cli"
version = "0.1.0"
edition = "2021"

[dependencies]
tokio = { version = "1.42", features = ["full"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
clap = { version = "4.5", features = ["derive"] }
rig-core = "0.6.0"
sha2 = "0.10.8"

[dev-dependencies]
tempfile = "3.14"
`,
  "eval/pyproject.toml": `[project]
name = "verifiable-eval"
version = "0.1.0"
dependencies = [
  "anthropic>=0.40.0",
  "ollama>=0.4.2",
  "pytest>=8.3.0"
]
`,
  ".gitignore": "target/\n.env\n.env.*\n__pycache__/\n",
};

const PRESET_3_TREE = [
  "Cargo.toml",
  "Cargo.lock",
  ".gitignore",
  "src/main.rs",
  "src/hasher.rs",
  "src/audit.rs",
  "eval/pyproject.toml",
  "eval/run_bench.py",
];

const PRESET_3_COMMITS: CommitRecord[] = [
  {
    sha: "1111aaaa2222bbbb3333cccc4444dddd5555eeee",
    shortSha: "1111aaa",
    message: "feat: export deterministic JSON ledger and CLI exit codes",
    authorName: "Kenji Sato",
    authorLogin: "ksato",
    timestampUtc: "2026-11-22T14:20:00Z",
  },
  {
    sha: "2222bbbb3333cccc4444dddd5555eeee6666ffff",
    shortSha: "2222bbb",
    message: "feat: wire Ollama local fallback evaluator in Python suite",
    authorName: "Nadia Kim",
    authorLogin: "nkim",
    timestampUtc: "2026-11-22T06:45:00Z",
  },
  {
    sha: "3333cccc4444dddd5555eeee6666ffff77770000",
    shortSha: "3333ccc",
    message: "feat: implement SHA-256 streaming file digest in Rust",
    authorName: "Kenji Sato",
    authorLogin: "ksato",
    timestampUtc: "2026-11-21T19:30:00Z",
  },
  {
    sha: "4444dddd5555eeee6666ffff7777000088881111",
    shortSha: "4444ddd",
    message: "init: scaffold verifiable-cli workspace at hackathon kickoff",
    authorName: "Kenji Sato",
    authorLogin: "ksato",
    timestampUtc: "2026-11-21T03:05:00Z",
  },
];

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "pulse-tutor",
    label: "PulseTutor (Clean Sprint Build)",
    badge: "PASS · 88% In-Window",
    summary:
      "Next.js 16 + OpenAI + Vercel AI SDK project with clean .gitignore and one pre-kickoff starter scaffold commit.",
    repoUrl: "https://github.com/launchpad-ai/pulse-tutor",
    repoMeta: {
      sourceType: "demo",
      owner: "launchpad-ai",
      name: "pulse-tutor",
      fullName: "launchpad-ai/pulse-tutor",
      htmlUrl: "https://github.com/launchpad-ai/pulse-tutor",
      defaultBranch: "main",
      description:
        "Socratic AI flashcard and spaced-repetition study companion powered by Next.js and OpenAI.",
      license: "MIT",
      pushedAt: "2026-11-22T14:42:00Z",
      totalFilesScanned: PRESET_1_TREE.length,
    },
    window: {
      presetName: "36h Build Sprint",
      startLocal: "2026-11-20T22:00",
      endLocal: "2026-11-22T10:00",
      timezone: "America/New_York",
    },
    commits: PRESET_1_COMMITS,
    dependencies: parseAllManifests(PRESET_1_RAW_FILES),
    securityFindings: scanRepositorySecurity(PRESET_1_TREE, PRESET_1_RAW_FILES),
    aiDisclosure: {
      toolsUsed: ["Cursor", "Claude 3.7 Sonnet", "ChatGPT"],
      customTools: "",
      scopes: [
        "UI component scaffolding",
        "Unit test generation",
        "Debugging & refactoring",
      ],
      aiContributionPercent: 35,
      humanVerificationNotes:
        "All SM-2 scheduling math and API streaming error boundaries were reviewed and verified with Vitest unit tests.",
      runtimeAiApisUsed: true,
    },
    telemetry: {
      apiCallsMade: 3,
      maxBudgetCalls: 3,
      cacheHit: false,
      rawFilesOffloaded: 2,
      rateLimitRemaining: 57,
      rateLimitLimit: 60,
      rateLimitResetUtc: "2026-11-22T15:30:00Z",
    },
  },
  {
    id: "finflow-agent",
    label: "FinFlow (Pre-existing + .env Risk)",
    badge: "CRITICAL · Leak Flagged",
    summary:
      "Full-stack React + FastAPI project built atop an older capstone template with an accidentally committed .env.local file.",
    repoUrl: "https://github.com/finflow-team/finflow-agent",
    repoMeta: {
      sourceType: "demo",
      owner: "finflow-team",
      name: "finflow-agent",
      fullName: "finflow-team/finflow-agent",
      htmlUrl: "https://github.com/finflow-team/finflow-agent",
      defaultBranch: "main",
      description:
        "Automated cashflow categorizer and anomaly alert agent using FastAPI and Anthropic Claude.",
      license: "Apache-2.0",
      pushedAt: "2026-11-22T18:20:00Z",
      totalFilesScanned: PRESET_2_TREE.length,
    },
    window: {
      presetName: "36h Build Sprint",
      startLocal: "2026-11-20T22:00",
      endLocal: "2026-11-22T10:00",
      timezone: "America/New_York",
    },
    commits: PRESET_2_COMMITS,
    dependencies: parseAllManifests(PRESET_2_RAW_FILES),
    securityFindings: scanRepositorySecurity(PRESET_2_TREE, PRESET_2_RAW_FILES),
    aiDisclosure: {
      toolsUsed: ["GitHub Copilot", "Claude Code"],
      customTools: "",
      scopes: [
        "Boilerplate & API wiring",
        "Data visualization components",
      ],
      aiContributionPercent: 45,
      humanVerificationNotes:
        "Disclosed 2 pre-existing base repository commits from October. Flagged .env.local for removal from git tracking.",
      runtimeAiApisUsed: true,
    },
    telemetry: {
      apiCallsMade: 3,
      maxBudgetCalls: 3,
      cacheHit: true,
      rawFilesOffloaded: 3,
      rateLimitRemaining: 54,
      rateLimitLimit: 60,
      rateLimitResetUtc: "2026-11-22T15:30:00Z",
    },
  },
  {
    id: "verifiable-cli",
    label: "VerifiableCLI (Rust + Python)",
    badge: "PASS · 100% In-Window",
    summary:
      "Polyglot Cargo.toml + pyproject.toml project demonstrating deterministic multi-ecosystem attribution.",
    repoUrl: "https://github.com/rustchain-labs/verifiable-cli",
    repoMeta: {
      sourceType: "demo",
      owner: "rustchain-labs",
      name: "verifiable-cli",
      fullName: "rustchain-labs/verifiable-cli",
      htmlUrl: "https://github.com/rustchain-labs/verifiable-cli",
      defaultBranch: "main",
      description:
        "High-speed Rust provenance CLI with Python evaluation harness supporting Anthropic and Ollama.",
      license: "MIT",
      pushedAt: "2026-11-22T14:20:00Z",
      totalFilesScanned: PRESET_3_TREE.length,
    },
    window: {
      presetName: "36h Build Sprint",
      startLocal: "2026-11-20T22:00",
      endLocal: "2026-11-22T10:00",
      timezone: "America/New_York",
    },
    commits: PRESET_3_COMMITS,
    dependencies: parseAllManifests(PRESET_3_RAW_FILES),
    securityFindings: scanRepositorySecurity(PRESET_3_TREE, PRESET_3_RAW_FILES),
    aiDisclosure: {
      toolsUsed: ["Claude Code", "Ollama Local"],
      customTools: "",
      scopes: [
        "Test fixture generation",
        "CLI argument parsing boilerplate",
      ],
      aiContributionPercent: 25,
      humanVerificationNotes:
        "Core SHA-256 streaming logic written manually and verified against sha256sum outputs.",
      runtimeAiApisUsed: true,
    },
    telemetry: {
      apiCallsMade: 3,
      maxBudgetCalls: 3,
      cacheHit: false,
      rawFilesOffloaded: 3,
      rateLimitRemaining: 51,
      rateLimitLimit: 60,
      rateLimitResetUtc: "2026-11-22T15:30:00Z",
    },
  },
];
