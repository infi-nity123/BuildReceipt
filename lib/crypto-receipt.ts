import { summarizeSecurityFindings } from "./security-scanner";
import type { TimelineAnalysis } from "./timeline";
import type {
  AiDisclosure,
  CanonicalReceiptPayload,
  DependencyItem,
  HackathonWindow,
  RepoMetadata,
  SecurityFinding,
  SignedReceiptDocument,
} from "./types";

export const LIMITATIONS_STATEMENT =
  "Commit timestamps reflect git metadata and cannot cryptographically prove who typed each line; BuildReceipt assists honest, structured self-disclosure rather than replacing manual code review.";

export function sortKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysRecursively);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      const val = (value as Record<string, unknown>)[key];
      if (val !== undefined) {
        sorted[key] = sortKeysRecursively(val);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortKeysRecursively(value));
}

export async function computeSha256Hex(canonicalJsonString: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error("Web Crypto SubtleCrypto API is unavailable in this context.");
  }
  const encoded = new TextEncoder().encode(canonicalJsonString);
  const digestBuffer = await cryptoObj.subtle.digest("SHA-256", encoded);
  const bytes = new Uint8Array(digestBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function buildCanonicalPayload(params: {
  generatedAtUtc: string;
  repoMeta: RepoMetadata;
  window: HackathonWindow;
  timeline: TimelineAnalysis;
  dependencies: DependencyItem[];
  aiDisclosure: AiDisclosure;
  securityFindings: SecurityFinding[];
}): CanonicalReceiptPayload {
  const {
    generatedAtUtc,
    repoMeta,
    window,
    timeline,
    dependencies,
    aiDisclosure,
    securityFindings,
  } = params;

  const includedDeps = dependencies
    .filter((d) => d.includeInReceipt)
    .map((d) => ({
      name: d.name,
      version: d.version,
      ecosystem: d.ecosystem,
      category: d.category,
      isDev: d.isDev,
      sourceFile: d.sourceFile,
      ...(d.detectedAiTool ? { detectedAiTool: d.detectedAiTool } : {}),
    }))
    .sort((a, b) => {
      if (a.ecosystem !== b.ecosystem) return a.ecosystem.localeCompare(b.ecosystem);
      return a.name.localeCompare(b.name);
    });

  const auditSummary = summarizeSecurityFindings(securityFindings);

  return {
    schemaVersion: "buildreceipt.v1",
    generatedAtUtc,
    project: {
      fullName: repoMeta.fullName,
      sourceType: repoMeta.sourceType,
      htmlUrl: repoMeta.htmlUrl,
      defaultBranch: repoMeta.defaultBranch,
      license: repoMeta.license,
      totalFilesScanned: repoMeta.totalFilesScanned,
    },
    hackathonWindow: {
      presetName: window.presetName,
      timezone: window.timezone,
      startLocal: window.startLocal,
      endLocal: window.endLocal,
      startUtc: timeline.startUtcIso,
      endUtc: timeline.endUtcIso,
    },
    timelineSummary: {
      totalCommitsAnalyzed: timeline.totalCommits,
      inWindowCount: timeline.inWindowCount,
      preExistingCount: timeline.preExistingCount,
      postWindowCount: timeline.postWindowCount,
      inWindowPercent: timeline.inWindowPercent,
      contributors: [...timeline.contributors].sort(),
      earliestInWindowCommit: timeline.earliestInWindowCommit
        ? {
            shortSha: timeline.earliestInWindowCommit.shortSha,
            timestampUtc: timeline.earliestInWindowCommit.timestampUtc,
            message: timeline.earliestInWindowCommit.message,
          }
        : null,
      latestInWindowCommit: timeline.latestInWindowCommit
        ? {
            shortSha: timeline.latestInWindowCommit.shortSha,
            timestampUtc: timeline.latestInWindowCommit.timestampUtc,
            message: timeline.latestInWindowCommit.message,
          }
        : null,
    },
    dependencies: includedDeps,
    aiDisclosure: {
      toolsUsed: [...aiDisclosure.toolsUsed].sort(),
      customTools: aiDisclosure.customTools.trim(),
      scopes: [...aiDisclosure.scopes].sort(),
      aiContributionPercent: aiDisclosure.aiContributionPercent,
      humanVerificationNotes: aiDisclosure.humanVerificationNotes.trim(),
      runtimeAiApisUsed: aiDisclosure.runtimeAiApisUsed,
    },
    securityAudit: {
      overallStatus: auditSummary.overallStatus,
      criticalCount: auditSummary.criticalCount,
      warningCount: auditSummary.warningCount,
      passCount: auditSummary.passCount,
      findings: securityFindings.map((f) => ({
        severity: f.severity,
        path: f.path,
        rule: f.rule,
        detail: f.detail,
      })),
    },
    limitationsStatement: LIMITATIONS_STATEMENT,
  };
}

export async function verifyReceiptJson(rawJsonString: string): Promise<{
  valid: boolean;
  expectedHash: string;
  computedHash: string;
  payload?: CanonicalReceiptPayload;
  error?: string;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonString);
  } catch {
    return {
      valid: false,
      expectedHash: "",
      computedHash: "",
      error: "Invalid JSON syntax. Please paste a complete build-receipt.json document.",
    };
  }

  if (!parsed || typeof parsed !== "object") {
    return {
      valid: false,
      expectedHash: "",
      computedHash: "",
      error: "Receipt document must be a JSON object.",
    };
  }

  const doc = parsed as Partial<SignedReceiptDocument>;
  if (typeof doc.sha256Fingerprint !== "string" || !doc.payload) {
    return {
      valid: false,
      expectedHash: "",
      computedHash: "",
      error: 'Missing required "sha256Fingerprint" or "payload" field.',
    };
  }

  const canonical = canonicalStringify(doc.payload);
  const computedHash = await computeSha256Hex(canonical);
  const expectedHash = doc.sha256Fingerprint.toLowerCase().trim();

  return {
    valid: expectedHash === computedHash,
    expectedHash,
    computedHash,
    payload: doc.payload,
  };
}

export function generateDevpostMarkdown(
  payload: CanonicalReceiptPayload,
  sha256: string
): string {
  const { project, hackathonWindow, timelineSummary, dependencies, aiDisclosure, securityAudit } =
    payload;

  const statusEmoji =
    securityAudit.overallStatus === "pass"
      ? "PASS (No leaked secrets detected)"
      : securityAudit.overallStatus === "warning"
      ? `WARNING (${securityAudit.warningCount} hygiene warning${securityAudit.warningCount === 1 ? "" : "s"})`
      : `CRITICAL (${securityAudit.criticalCount} credential risk${securityAudit.criticalCount === 1 ? "" : "s"} flagged)`;

  const aiToolsList = [
    ...aiDisclosure.toolsUsed,
    ...(aiDisclosure.customTools ? [aiDisclosure.customTools] : []),
  ];

  const groupedDeps = new Map<string, typeof dependencies>();
  for (const dep of dependencies) {
    const key = dep.ecosystem.toUpperCase();
    const list = groupedDeps.get(key) ?? [];
    list.push(dep);
    groupedDeps.set(key, list);
  }

  const depLines: string[] = [];
  if (dependencies.length === 0) {
    depLines.push("- _No third-party dependencies included in manifest._");
  } else {
    for (const [eco, items] of groupedDeps.entries()) {
      const formatted = items
        .map(
          (i) =>
            `\`${i.name}@${i.version}\`${i.detectedAiTool ? ` _(${i.detectedAiTool})_` : ""}`
        )
        .join(", ");
      depLines.push(`- **${eco}** (${items.length}): ${formatted}`);
    }
  }

  const findingsLines = securityAudit.findings
    .filter((f) => f.severity !== "pass")
    .map((f) => `- **[${f.severity.toUpperCase()}] ${f.rule}** (\`${f.path}\`): ${f.detail}`);

  return [
    `## BuildReceipt — Provenance & Transparency Manifest`,
    ``,
    `> Generated for **${project.fullName}** (${project.sourceType === "github" ? project.htmlUrl : "Local / Offline Workspace"})`,
    ``,
    `### 1. Build Window & Commit Provenance`,
    `- **Window:** \`${hackathonWindow.startLocal}\` to \`${hackathonWindow.endLocal}\` (\`${hackathonWindow.timezone}\`)`,
    `- **UTC Bounds:** \`${hackathonWindow.startUtc}\` -> \`${hackathonWindow.endUtc}\``,
    `- **Commits Analyzed:** ${timelineSummary.totalCommitsAnalyzed} total — **${timelineSummary.inWindowCount} in-window (${timelineSummary.inWindowPercent}%)**, ${timelineSummary.preExistingCount} pre-existing, ${timelineSummary.postWindowCount} post-deadline`,
    `- **Contributors:** ${timelineSummary.contributors.length > 0 ? timelineSummary.contributors.join(", ") : "N/A"}`,
    timelineSummary.earliestInWindowCommit
      ? `- **First In-Window Commit:** \`${timelineSummary.earliestInWindowCommit.shortSha}\` at \`${timelineSummary.earliestInWindowCommit.timestampUtc}\` — _"${timelineSummary.earliestInWindowCommit.message}"_`
      : `- **First In-Window Commit:** _None in selected window_`,
    timelineSummary.latestInWindowCommit
      ? `- **Latest In-Window Commit:** \`${timelineSummary.latestInWindowCommit.shortSha}\` at \`${timelineSummary.latestInWindowCommit.timestampUtc}\` — _"${timelineSummary.latestInWindowCommit.message}"_`
      : `- **Latest In-Window Commit:** _None in selected window_`,
    ``,
    `### 2. Built With & Third-Party Dependency Credits`,
    ...depLines,
    ``,
    `### 3. Structured AI-Assistance Disclosure`,
    `- **AI Tools / Models Used:** ${aiToolsList.length > 0 ? aiToolsList.join(", ") : "None disclosed"}`,
    `- **Usage Scope:** ${aiDisclosure.scopes.length > 0 ? aiDisclosure.scopes.join(", ") : "Not specified"}`,
    `- **Estimated AI-Assisted Share:** ~${aiDisclosure.aiContributionPercent}% AI-assisted / ~${100 - aiDisclosure.aiContributionPercent}% manual implementation`,
    `- **Runtime AI APIs in App:** ${aiDisclosure.runtimeAiApisUsed ? "Yes (runtime model/inference SDKs integrated)" : "No"}`,
    `- **Human Verification Notes:** ${aiDisclosure.humanVerificationNotes || "Team manually reviewed, integrated, and tested generated code."}`,
    ``,
    `### 4. Credential & Secret Hygiene Audit`,
    `- **Audit Status:** **${statusEmoji}** (${project.totalFilesScanned} tree paths scanned)`,
    ...(findingsLines.length > 0
      ? findingsLines
      : [`- No committed \`.env\` secrets, private key files, or exposed token patterns found.`]),
    ``,
    `### 5. Limitations & Verifiable Receipt Fingerprint`,
    `_${payload.limitationsStatement}_`,
    ``,
    `\`\`\`text`,
    `Schema: ${payload.schemaVersion}`,
    `Generated (UTC): ${payload.generatedAtUtc}`,
    `SHA-256 Receipt Digest: ${sha256}`,
    `\`\`\``,
  ].join("\n");
}

export const generateReceiptMarkdown = generateDevpostMarkdown;
