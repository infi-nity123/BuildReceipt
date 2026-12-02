import type {
  CommitRecord,
  DependencyCategory,
  DependencyEcosystem,
  DependencyItem,
} from "./types";

const AI_SDK_MAP: Record<string, string> = {
  openai: "OpenAI API / SDK",
  "@anthropic-ai/sdk": "Anthropic Claude SDK",
  anthropic: "Anthropic Claude SDK",
  "@google/generative-ai": "Google Gemini SDK",
  "@google/genai": "Google GenAI SDK",
  "google-generativeai": "Google Gemini SDK",
  "google-genai": "Google GenAI SDK",
  ai: "Vercel AI SDK",
  "@ai-sdk/openai": "Vercel AI SDK (OpenAI)",
  "@ai-sdk/anthropic": "Vercel AI SDK (Anthropic)",
  "@ai-sdk/google": "Vercel AI SDK (Google)",
  langchain: "LangChain",
  "@langchain/core": "LangChain Core",
  "langchain-core": "LangChain Core",
  "langchain-openai": "LangChain OpenAI",
  llamaindex: "LlamaIndex",
  "llama-index": "LlamaIndex",
  replicate: "Replicate API",
  "cohere-ai": "Cohere SDK",
  cohere: "Cohere SDK",
  "@huggingface/inference": "Hugging Face Inference",
  transformers: "Hugging Face Transformers",
  torch: "PyTorch",
  vllm: "vLLM",
  chromadb: "ChromaDB Vector Store",
  "pinecone-client": "Pinecone Vector DB",
  "@pinecone-database/pinecone": "Pinecone Vector DB",
  ollama: "Ollama Local LLM",
  litellm: "LiteLLM",
  "async-openai": "Async OpenAI (Rust)",
  "rig-core": "Rig AI Framework (Rust)",
  "go-openai": "Go OpenAI SDK",
};

const FRAMEWORK_NAMES = new Set([
  "next",
  "react",
  "react-dom",
  "vue",
  "nuxt",
  "svelte",
  "@sveltejs/kit",
  "astro",
  "express",
  "fastify",
  "hono",
  "tailwindcss",
  "@tailwindcss/vite",
  "@tailwindcss/turbopack",
  "fastapi",
  "flask",
  "django",
  "uvicorn",
  "starlette",
  "axum",
  "actix-web",
  "rocket",
  "tokio",
  "github.com/gin-gonic/gin",
  "github.com/gofiber/fiber/v2",
  "github.com/labstack/echo/v4",
]);

const TOOLING_NAMES = new Set([
  "typescript",
  "eslint",
  "prettier",
  "vite",
  "vitest",
  "jest",
  "playwright",
  "cypress",
  "pytest",
  "black",
  "ruff",
  "mypy",
  "@types/node",
  "@types/react",
  "@types/react-dom",
  "eslint-config-next",
]);

function classifyDependency(
  rawName: string,
  isDev: boolean
): { category: DependencyCategory; detectedAiTool?: string } {
  const normalized = rawName.toLowerCase().trim();
  const detectedAiTool = AI_SDK_MAP[normalized];
  if (detectedAiTool) {
    return { category: "ai-sdk", detectedAiTool };
  }
  if (FRAMEWORK_NAMES.has(normalized)) {
    return { category: "framework" };
  }
  if (
    isDev ||
    TOOLING_NAMES.has(normalized) ||
    normalized.startsWith("@types/") ||
    normalized.startsWith("eslint-")
  ) {
    return { category: "tooling" };
  }
  return { category: "library" };
}

function makeDependencyId(
  ecosystem: DependencyEcosystem,
  sourceFile: string,
  name: string,
  isDev: boolean
): string {
  return `${ecosystem}:${sourceFile}:${isDev ? "dev" : "prod"}:${name}`;
}

export function parsePackageJson(
  content: string,
  sourceFile = "package.json"
): DependencyItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }

  if (!parsed || typeof parsed !== "object") {
    return [];
  }

  const record = parsed as Record<string, unknown>;
  const items: DependencyItem[] = [];

  const sections: Array<{ key: "dependencies" | "devDependencies"; isDev: boolean }> = [
    { key: "dependencies", isDev: false },
    { key: "devDependencies", isDev: true },
  ];

  for (const section of sections) {
    const map = record[section.key];
    if (!map || typeof map !== "object" || Array.isArray(map)) continue;

    for (const [name, versionRaw] of Object.entries(map as Record<string, unknown>)) {
      if (typeof versionRaw !== "string") continue;
      const { category, detectedAiTool } = classifyDependency(name, section.isDev);
      items.push({
        id: makeDependencyId("npm", sourceFile, name, section.isDev),
        name,
        version: versionRaw.trim() || "*",
        ecosystem: "npm",
        sourceFile,
        isDev: section.isDev,
        category,
        detectedAiTool,
        includeInReceipt: !section.isDev || category === "ai-sdk",
      });
    }
  }

  return items;
}

export function parseRequirementsTxt(
  content: string,
  sourceFile = "requirements.txt"
): DependencyItem[] {
  const isDevFile = sourceFile.toLowerCase().includes("dev");
  const lines = content.split(/\r?\n/);
  const items: DependencyItem[] = [];

  for (const rawLine of lines) {
    const withoutComment = rawLine.split("#")[0]?.trim() ?? "";
    if (!withoutComment) continue;
    if (
      withoutComment.startsWith("-") ||
      withoutComment.startsWith("--") ||
      withoutComment.startsWith("git+") ||
      withoutComment.startsWith("http://") ||
      withoutComment.startsWith("https://")
    ) {
      continue;
    }

    const withoutMarker = withoutComment.split(";")[0]?.trim() ?? "";
    if (!withoutMarker) continue;

    const match = withoutMarker.match(
      /^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*([!<>=~]{1,2}\s*[^\s,]+(?:\s*,\s*[!<>=~]{1,2}\s*[^\s,]+)*)?/
    );
    if (!match) continue;

    const name = match[1];
    const version = (match[2] ?? "unpinned").replace(/\s+/g, "");
    const { category, detectedAiTool } = classifyDependency(name, isDevFile);

    items.push({
      id: makeDependencyId("pip", sourceFile, name, isDevFile),
      name,
      version,
      ecosystem: "pip",
      sourceFile,
      isDev: isDevFile,
      category,
      detectedAiTool,
      includeInReceipt: !isDevFile || category === "ai-sdk",
    });
  }

  return items;
}

function parsePep508Requirement(spec: string): { name: string; version: string } | null {
  const cleaned = spec.split(";")[0]?.trim() ?? "";
  if (!cleaned) return null;
  const match = cleaned.match(
    /^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(.*)$/
  );
  if (!match) return null;
  return {
    name: match[1],
    version: match[2].trim() || "unpinned",
  };
}

export function parsePyprojectToml(
  content: string,
  sourceFile = "pyproject.toml"
): DependencyItem[] {
  const items: DependencyItem[] = [];
  const lines = content.split(/\r?\n/);
  let currentSection = "";
  let inProjectDepsArray = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.split("#")[0]?.trim() ?? "";
    if (!trimmed) continue;

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim();
      inProjectDepsArray = false;
      continue;
    }

    if (currentSection === "project") {
      if (trimmed.startsWith("dependencies") && trimmed.includes("[")) {
        inProjectDepsArray = true;
        const inlineMatch = trimmed.match(/\[(.*)\]/);
        if (inlineMatch) {
          const tokens = inlineMatch[1].match(/["']([^"']+)["']/g) ?? [];
          for (const tok of tokens) {
            const parsed = parsePep508Requirement(tok.slice(1, -1));
            if (parsed) {
              const { category, detectedAiTool } = classifyDependency(parsed.name, false);
              items.push({
                id: makeDependencyId("pip", sourceFile, parsed.name, false),
                name: parsed.name,
                version: parsed.version,
                ecosystem: "pip",
                sourceFile,
                isDev: false,
                category,
                detectedAiTool,
                includeInReceipt: true,
              });
            }
          }
          if (trimmed.includes("]")) {
            inProjectDepsArray = false;
          }
        }
        continue;
      }

      if (inProjectDepsArray) {
        const tokens = trimmed.match(/["']([^"']+)["']/g) ?? [];
        for (const tok of tokens) {
          const parsed = parsePep508Requirement(tok.slice(1, -1));
          if (parsed) {
            const { category, detectedAiTool } = classifyDependency(parsed.name, false);
            items.push({
              id: makeDependencyId("pip", sourceFile, parsed.name, false),
              name: parsed.name,
              version: parsed.version,
              ecosystem: "pip",
              sourceFile,
              isDev: false,
              category,
              detectedAiTool,
              includeInReceipt: true,
            });
          }
        }
        if (trimmed.includes("]")) {
          inProjectDepsArray = false;
        }
      }
    }

    const isPoetryDeps = currentSection === "tool.poetry.dependencies";
    const isPoetryDevDeps =
      currentSection === "tool.poetry.dev-dependencies" ||
      currentSection === "tool.poetry.group.dev.dependencies";

    if (isPoetryDeps || isPoetryDevDeps) {
      const kv = trimmed.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
      if (!kv) continue;
      const name = kv[1];
      if (name.toLowerCase() === "python") continue;
      const rhs = kv[2].trim();
      let version = "*";
      const strMatch = rhs.match(/^["']([^"']+)["']/);
      const tableVerMatch = rhs.match(/version\s*=\s*["']([^"']+)["']/);
      if (strMatch) version = strMatch[1];
      else if (tableVerMatch) version = tableVerMatch[1];

      const isDev = isPoetryDevDeps;
      const { category, detectedAiTool } = classifyDependency(name, isDev);
      items.push({
        id: makeDependencyId("pip", sourceFile, name, isDev),
        name,
        version,
        ecosystem: "pip",
        sourceFile,
        isDev,
        category,
        detectedAiTool,
        includeInReceipt: !isDev || category === "ai-sdk",
      });
    }
  }

  return items;
}

export function parseCargoToml(
  content: string,
  sourceFile = "Cargo.toml"
): DependencyItem[] {
  const items: DependencyItem[] = [];
  const lines = content.split(/\r?\n/);
  let currentSection = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.split("#")[0]?.trim() ?? "";
    if (!trimmed) continue;

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim();
      continue;
    }

    const isProd = currentSection === "dependencies";
    const isDev = currentSection === "dev-dependencies";
    if (!isProd && !isDev) continue;

    const kv = trimmed.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!kv) continue;

    const name = kv[1];
    const rhs = kv[2].trim();
    let version = "*";
    const strMatch = rhs.match(/^["']([^"']+)["']/);
    const tableVerMatch = rhs.match(/version\s*=\s*["']([^"']+)["']/);
    if (strMatch) version = strMatch[1];
    else if (tableVerMatch) version = tableVerMatch[1];

    const { category, detectedAiTool } = classifyDependency(name, isDev);
    items.push({
      id: makeDependencyId("cargo", sourceFile, name, isDev),
      name,
      version,
      ecosystem: "cargo",
      sourceFile,
      isDev,
      category,
      detectedAiTool,
      includeInReceipt: !isDev || category === "ai-sdk",
    });
  }

  return items;
}

export function parseGoMod(
  content: string,
  sourceFile = "go.mod"
): DependencyItem[] {
  const items: DependencyItem[] = [];
  const lines = content.split(/\r?\n/);
  let inRequireBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//")) continue;

    if (line.startsWith("require (")) {
      inRequireBlock = true;
      continue;
    }
    if (inRequireBlock && line === ")") {
      inRequireBlock = false;
      continue;
    }

    const isIndirect = line.includes("// indirect");
    const clean = line.split("//")[0]?.trim() ?? "";
    const reqTarget = clean.startsWith("require ")
      ? clean.slice("require ".length).trim()
      : inRequireBlock
      ? clean
      : "";

    if (!reqTarget) continue;

    const parts = reqTarget.split(/\s+/);
    if (parts.length < 2) continue;

    const [name, version] = parts;
    const { category, detectedAiTool } = classifyDependency(name, false);
    items.push({
      id: makeDependencyId("go", sourceFile, name, isIndirect),
      name,
      version,
      ecosystem: "go",
      sourceFile,
      isDev: isIndirect,
      category,
      detectedAiTool,
      includeInReceipt: !isIndirect || category === "ai-sdk",
    });
  }

  return items;
}

export function parseManifestFile(path: string, content: string): DependencyItem[] {
  const basename = path.split("/").pop()?.toLowerCase() ?? path.toLowerCase();

  if (basename === "package.json") {
    return parsePackageJson(content, path);
  }
  if (
    basename === "requirements.txt" ||
    basename === "requirements-dev.txt" ||
    basename === "requirements.in"
  ) {
    return parseRequirementsTxt(content, path);
  }
  if (basename === "pyproject.toml") {
    return parsePyprojectToml(content, path);
  }
  if (basename === "cargo.toml") {
    return parseCargoToml(content, path);
  }
  if (basename === "go.mod") {
    return parseGoMod(content, path);
  }
  return [];
}

export function parseAllManifests(
  files: Record<string, string>
): DependencyItem[] {
  const dedup = new Map<string, DependencyItem>();

  for (const [path, content] of Object.entries(files)) {
    const parsed = parseManifestFile(path, content);
    for (const item of parsed) {
      if (!dedup.has(item.id)) {
        dedup.set(item.id, item);
      }
    }
  }

  return Array.from(dedup.values()).sort((a, b) => {
    if (a.ecosystem !== b.ecosystem) return a.ecosystem.localeCompare(b.ecosystem);
    if (a.isDev !== b.isDev) return a.isDev ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

export function isSupportedManifestPath(path: string): boolean {
  const normalized = path.replace(/\\/g, "/");
  if (
    normalized.includes("/node_modules/") ||
    normalized.startsWith("node_modules/") ||
    normalized.includes("/vendor/") ||
    normalized.startsWith("vendor/") ||
    normalized.includes("/.venv/") ||
    normalized.includes("/dist/") ||
    normalized.includes("/build/")
  ) {
    return false;
  }

  const basename = normalized.split("/").pop()?.toLowerCase() ?? "";
  return (
    basename === "package.json" ||
    basename === "requirements.txt" ||
    basename === "requirements-dev.txt" ||
    basename === "requirements.in" ||
    basename === "pyproject.toml" ||
    basename === "cargo.toml" ||
    basename === "go.mod" ||
    basename === ".gitignore"
  );
}

/**
 * Parses pipe-delimited output from:
 * git log -n 100 --pretty=format:"%H|%an|%aI|%s"
 */
export function parseGitLogText(rawText: string): CommitRecord[] {
  const commits: CommitRecord[] = [];
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("|");
    if (parts.length < 4) continue;

    const [shaRaw, authorRaw, isoRaw, ...messageParts] = parts;
    const sha = shaRaw.trim();
    const authorName = authorRaw.trim() || "Unknown";
    const timestampUtc = isoRaw.trim();
    const message = messageParts.join("|").trim() || "(no commit message)";

    const parsedDate = Date.parse(timestampUtc);
    if (!sha || Number.isNaN(parsedDate)) continue;

    commits.push({
      sha,
      shortSha: sha.slice(0, 7),
      message,
      authorName,
      timestampUtc: new Date(parsedDate).toISOString(),
    });
  }

  return commits;
}
