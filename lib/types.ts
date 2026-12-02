export interface CommitRecord {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  authorLogin?: string;
  timestampUtc: string;
  url?: string;
}

export type CommitClassification = "in-window" | "pre-existing" | "post-window";

export interface ClassifiedCommit extends CommitRecord {
  classification: CommitClassification;
  localFormattedTime: string;
  timestampMs: number;
}

export type DependencyEcosystem = "npm" | "pip" | "cargo" | "go" | "custom";
export type DependencyCategory = "ai-sdk" | "framework" | "library" | "tooling";

export interface DependencyItem {
  id: string;
  name: string;
  version: string;
  ecosystem: DependencyEcosystem;
  sourceFile: string;
  isDev: boolean;
  category: DependencyCategory;
  detectedAiTool?: string;
  includeInReceipt: boolean;
}

export type SecuritySeverity = "critical" | "warning" | "pass";

export interface SecurityFinding {
  id: string;
  severity: SecuritySeverity;
  path: string;
  rule: string;
  detail: string;
  remediation: string;
}

export interface AiDisclosure {
  toolsUsed: string[];
  customTools: string;
  scopes: string[];
  aiContributionPercent: number;
  humanVerificationNotes: string;
  runtimeAiApisUsed: boolean;
}

export interface HackathonWindow {
  presetName: string;
  startLocal: string;
  endLocal: string;
  timezone: string;
}

export interface RepoMetadata {
  sourceType: "github" | "local" | "demo";
  owner: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  defaultBranch: string;
  description: string;
  license: string | null;
  pushedAt: string;
  totalFilesScanned: number;
}

export interface ApiBudgetTelemetry {
  apiCallsMade: number;
  maxBudgetCalls: 3;
  cacheHit: boolean;
  rawFilesOffloaded: number;
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  rateLimitResetUtc: string | null;
}

export interface CanonicalReceiptPayload {
  schemaVersion: "buildreceipt.v1";
  generatedAtUtc: string;
  project: {
    fullName: string;
    sourceType: "github" | "local" | "demo";
    htmlUrl: string;
    defaultBranch: string;
    license: string | null;
    totalFilesScanned: number;
  };
  hackathonWindow: {
    presetName: string;
    timezone: string;
    startLocal: string;
    endLocal: string;
    startUtc: string;
    endUtc: string;
  };
  timelineSummary: {
    totalCommitsAnalyzed: number;
    inWindowCount: number;
    preExistingCount: number;
    postWindowCount: number;
    inWindowPercent: number;
    contributors: string[];
    earliestInWindowCommit: {
      shortSha: string;
      timestampUtc: string;
      message: string;
    } | null;
    latestInWindowCommit: {
      shortSha: string;
      timestampUtc: string;
      message: string;
    } | null;
  };
  dependencies: Array<{
    name: string;
    version: string;
    ecosystem: DependencyEcosystem;
    category: DependencyCategory;
    isDev: boolean;
    sourceFile: string;
    detectedAiTool?: string;
  }>;
  aiDisclosure: AiDisclosure;
  securityAudit: {
    overallStatus: SecuritySeverity;
    criticalCount: number;
    warningCount: number;
    passCount: number;
    findings: Array<{
      severity: SecuritySeverity;
      path: string;
      rule: string;
      detail: string;
    }>;
  };
  limitationsStatement: string;
}

export interface SignedReceiptDocument {
  sha256Fingerprint: string;
  payload: CanonicalReceiptPayload;
}

export interface DraftRecord {
  id: string;
  title: string;
  updatedAt: string;
  repoUrl: string;
  window: HackathonWindow;
  repoMeta: RepoMetadata;
  commits: CommitRecord[];
  dependencies: DependencyItem[];
  securityFindings: SecurityFinding[];
  aiDisclosure: AiDisclosure;
  telemetry: ApiBudgetTelemetry;
}

export interface GitHubInspectResponse {
  repoMeta: RepoMetadata;
  commits: CommitRecord[];
  treePaths: string[];
  rawFiles: Record<string, string>;
  telemetry: ApiBudgetTelemetry;
}
