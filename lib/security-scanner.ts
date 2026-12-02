import type { SecurityFinding, SecuritySeverity } from "./types";

const SAFE_ENV_TEMPLATES = new Set([
  ".env.example",
  ".env.sample",
  ".env.template",
  ".env.dist",
  "env.example",
  "env.sample",
]);

const ENV_FILE_REGEX = /(^|\/)\.env(\.[a-z0-9_-]+)?$/i;
const PRIVATE_KEY_FILE_REGEX = /(^|\/)(id_rsa|id_ed25519|id_dsa|.*\.pem|.*\.key|.*\.p12|.*\.pfx)$/i;
const CREDENTIAL_FILE_REGEX =
  /(^|\/)(credentials\.json|service-account[^/]*\.json|firebase-adminsdk[^/]*\.json|\.npmrc|\.pypirc|\.netrc|secrets\.ya?ml|secrets\.json)$/i;

const SECRET_PATTERNS: Array<{
  rule: string;
  regex: RegExp;
  detail: string;
}> = [
  {
    rule: "OpenAI / Anthropic Secret Key Pattern",
    regex: /\bsk-(?:proj-|ant-api\d+-)?[A-Za-z0-9_-]{20,}\b/,
    detail: "Detected an API key matching the sk-... secret token format.",
  },
  {
    rule: "GitHub Personal Access Token",
    regex: /\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/,
    detail: "Detected a GitHub PAT literal inside repository files.",
  },
  {
    rule: "Google Cloud / Gemini API Key",
    regex: /\bAIza[0-9A-Za-z\-_]{35}\b/,
    detail: "Detected a Google API key starting with AIza...",
  },
  {
    rule: "AWS Access Key ID",
    regex: /\bAKIA[0-9A-Z]{16}\b/,
    detail: "Detected an AWS IAM Access Key ID (AKIA...).",
  },
  {
    rule: "Private Key Block",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
    detail: "Detected an embedded PEM/SSH private key block.",
  },
];

export function scanRepositorySecurity(
  filePaths: string[],
  fileContents: Record<string, string>
): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const normalizedPaths = filePaths.map((p) => p.replace(/\\/g, "/"));

  let envLeakCount = 0;
  let keyFileCount = 0;
  let inlineSecretCount = 0;

  for (const path of normalizedPaths) {
    const basename = path.split("/").pop()?.toLowerCase() ?? "";
    if (SAFE_ENV_TEMPLATES.has(basename)) {
      continue;
    }

    if (ENV_FILE_REGEX.test(path)) {
      envLeakCount += 1;
      findings.push({
        id: `env:${path}`,
        severity: "critical",
        path,
        rule: "Tracked .env Environment File",
        detail: `Environment file "${path}" is committed in the repository tree and may expose secrets or API tokens in shared or public repositories.`,
        remediation:
          "Remove the file from git tracking (`git rm --cached " +
          path +
          "`), add `.env*` (except `!.env.example`) to `.gitignore`, and rotate any exposed keys immediately.",
      });
      continue;
    }

    if (PRIVATE_KEY_FILE_REGEX.test(path)) {
      keyFileCount += 1;
      findings.push({
        id: `keyfile:${path}`,
        severity: "critical",
        path,
        rule: "Private Key / Certificate Artifact",
        detail: `Key or certificate file "${path}" appears in the tracked repository tree.`,
        remediation:
          "Remove private key files from version control, add `*.pem` / `*.key` to `.gitignore`, and revoke the key pair.",
      });
      continue;
    }

    if (CREDENTIAL_FILE_REGEX.test(path)) {
      keyFileCount += 1;
      findings.push({
        id: `credfile:${path}`,
        severity: "warning",
        path,
        rule: "Credential Configuration File",
        detail: `Potential credential configuration file "${path}" was detected in the file tree.`,
        remediation:
          "Verify this file contains only non-secret placeholders or load credentials via runtime environment variables.",
      });
    }
  }

  // Scan available file contents (manifests, .env files if dropped locally, etc.)
  for (const [rawPath, content] of Object.entries(fileContents)) {
    const path = rawPath.replace(/\\/g, "/");
    const basename = path.split("/").pop()?.toLowerCase() ?? "";
    if (SAFE_ENV_TEMPLATES.has(basename)) continue;

    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        inlineSecretCount += 1;
        findings.push({
          id: `inline:${pattern.rule}:${path}`,
          severity: "critical",
          path,
          rule: pattern.rule,
          detail: `${pattern.detail} Found in "${path}".`,
          remediation:
            "Strip hardcoded tokens from source/config files, load via `process.env`, and rotate the compromised secret.",
        });
      }
    }
  }

  // Check .gitignore coverage
  const gitignoreEntry = Object.entries(fileContents).find(
    ([p]) => p.replace(/\\/g, "/").toLowerCase() === ".gitignore"
  );
  const hasGitignoreInTree = normalizedPaths.some(
    (p) => p.toLowerCase() === ".gitignore"
  );

  if (!hasGitignoreInTree && !gitignoreEntry && normalizedPaths.length > 0) {
    findings.push({
      id: "gitignore:missing",
      severity: "warning",
      path: ".gitignore",
      rule: "Missing Root .gitignore",
      detail:
        "No root `.gitignore` file was detected. Teammates may accidentally commit `.env`, `node_modules/`, or local caches.",
      remediation:
        "Add a root `.gitignore` ignoring `.env`, `.env.*`, `node_modules/`, and build outputs.",
    });
  } else if (gitignoreEntry) {
    const giContent = gitignoreEntry[1];
    const ignoresEnv = /(^|\n)\s*\.env(\*|\.local)?\s*($|\n|#)/m.test(giContent);
    if (!ignoresEnv) {
      findings.push({
        id: "gitignore:no-env-rule",
        severity: "warning",
        path: ".gitignore",
        rule: ".gitignore Missing .env Rule",
        detail:
          "Root `.gitignore` exists, but does not explicitly ignore `.env` or `.env*` files.",
        remediation: "Add `.env` and `.env*.local` to your root `.gitignore`.",
      });
    } else {
      findings.push({
        id: "pass:gitignore-env",
        severity: "pass",
        path: ".gitignore",
        rule: ".gitignore Protects .env Secrets",
        detail: "Root `.gitignore` explicitly excludes `.env` files from version control.",
        remediation: "No action needed.",
      });
    }
  }

  if (envLeakCount === 0) {
    findings.push({
      id: "pass:no-tracked-env",
      severity: "pass",
      path: "repository tree",
      rule: "No Tracked .env Files",
      detail: `Scanned ${normalizedPaths.length} file path${normalizedPaths.length === 1 ? "" : "s"} with zero committed .env secrets found.`,
      remediation: "No action needed.",
    });
  }

  if (keyFileCount === 0 && inlineSecretCount === 0) {
    findings.push({
      id: "pass:no-secret-patterns",
      severity: "pass",
      path: "scanned manifests",
      rule: "No Exposed Private Keys or Token Literals",
      detail: "No PEM/SSH private keys or common cloud/LLM API key literals detected in scanned content.",
      remediation: "No action needed.",
    });
  }

  const order: Record<SecuritySeverity, number> = {
    critical: 0,
    warning: 1,
    pass: 2,
  };

  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function summarizeSecurityFindings(findings: SecurityFinding[]): {
  overallStatus: SecuritySeverity;
  criticalCount: number;
  warningCount: number;
  passCount: number;
} {
  let criticalCount = 0;
  let warningCount = 0;
  let passCount = 0;

  for (const finding of findings) {
    if (finding.severity === "critical") criticalCount += 1;
    else if (finding.severity === "warning") warningCount += 1;
    else passCount += 1;
  }

  const overallStatus: SecuritySeverity =
    criticalCount > 0 ? "critical" : warningCount > 0 ? "warning" : "pass";

  return { overallStatus, criticalCount, warningCount, passCount };
}
