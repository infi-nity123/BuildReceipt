"use client";

import React, { useState } from "react";
import { summarizeSecurityFindings } from "@/lib/security-scanner";
import type { SecurityFinding } from "@/lib/types";
import { CheckIcon, CopyIcon, ShieldAlertIcon, ShieldCheckIcon } from "./Icons";

interface SecurityHygieneCardProps {
  findings: SecurityFinding[];
  totalFilesScanned: number;
}

function extractCopyableSnippet(remediation: string): string | null {
  const match = remediation.match(/`([^`]+)`/);
  return match ? match[1] : null;
}

export function SecurityHygieneCard({
  findings,
  totalFilesScanned,
}: SecurityHygieneCardProps) {
  const [filterMode, setFilterMode] = useState<"all" | "issues">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const summary = summarizeSecurityFindings(findings);
  const issueCount = summary.criticalCount + summary.warningCount;

  const displayedFindings =
    filterMode === "issues" && issueCount > 0
      ? findings.filter((f) => f.severity !== "pass")
      : findings;

  const badgeStyle =
    summary.overallStatus === "critical"
      ? "bg-danger-soft text-danger border-danger/30"
      : summary.overallStatus === "warning"
      ? "bg-caution-soft text-caution border-caution/30"
      : "bg-verified-soft text-verified border-verified/30";

  const badgeText =
    summary.overallStatus === "critical"
      ? `CRITICAL · ${summary.criticalCount} LEAK RISK${summary.criticalCount === 1 ? "" : "S"}`
      : summary.overallStatus === "warning"
      ? `WARNING · ${summary.warningCount} HYGIENE CHECK${summary.warningCount === 1 ? "" : "S"}`
      : "PASS · CLEAN REPOSITORY";

  const handleCopySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      aria-labelledby="security-hygiene-heading"
      className="surface-panel overflow-hidden rounded-lg"
    >
      {/* Header Band */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            {summary.overallStatus === "pass" ? (
              <ShieldCheckIcon className="h-4 w-4 text-verified" />
            ) : (
              <ShieldAlertIcon
                className={`h-4 w-4 ${
                  summary.overallStatus === "critical"
                    ? "text-danger"
                    : "text-caution"
                }`}
              />
            )}
            <h2
              id="security-hygiene-heading"
              className="text-sm font-semibold text-ink"
            >
              Credential &amp; Secret Hygiene Audit
            </h2>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Checked {totalFilesScanned} path{totalFilesScanned === 1 ? "" : "s"}{" "}
            for committed <code>.env</code> secrets, key files,{" "}
            <code>.gitignore</code> rules, and token literals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {issueCount > 0 && (
            <div className="flex items-center rounded-md border border-rule bg-sheet-muted p-0.5">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                  filterMode === "all"
                    ? "bg-sheet text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                All Checks ({findings.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("issues")}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                  filterMode === "issues"
                    ? "bg-sheet text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Action Required ({issueCount})
              </button>
            </div>
          )}

          <span
            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${badgeStyle}`}
          >
            {badgeText}
          </span>
        </div>
      </div>

      {/* Flush Structured Audit Findings */}
      <ul className="divide-y divide-rule border-t border-rule">
        {displayedFindings.map((finding) => {
          const rowBg =
            finding.severity === "critical"
              ? "bg-danger-soft/35"
              : finding.severity === "warning"
              ? "bg-caution-soft/35"
              : "bg-sheet";

          const pillClasses =
            finding.severity === "critical"
              ? "bg-danger text-white"
              : finding.severity === "warning"
              ? "bg-caution text-white"
              : "bg-verified-soft text-verified";

          const copySnippet =
            finding.severity !== "pass"
              ? extractCopyableSnippet(finding.remediation)
              : null;

          return (
            <li
              key={finding.id}
              className={`px-4 py-3 text-xs sm:px-5 ${rowBg}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${pillClasses}`}
                  >
                    {finding.severity}
                  </span>
                  <span className="font-semibold text-ink">{finding.rule}</span>
                </div>
                <code className="rounded bg-sheet-muted px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  {finding.path}
                </code>
              </div>

              <p className="mt-1.5 text-xs text-ink">{finding.detail}</p>

              {finding.severity !== "pass" && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-rule/70 pt-2 text-[11px] text-ink-muted">
                  <span>
                    <strong className="text-ink">Remediation:</strong>{" "}
                    {finding.remediation}
                  </span>
                  {copySnippet && (
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(finding.id, copySnippet)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-rule bg-sheet px-2 py-0.5 font-mono text-[10px] font-medium text-ink hover:bg-sheet-muted"
                    >
                      {copiedId === finding.id ? (
                        <>
                          <CheckIcon className="h-3 w-3 text-verified" />
                          Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon className="h-3 w-3" />
                          Copy fix
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
