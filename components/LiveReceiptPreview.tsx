"use client";

import React, { useState } from "react";
import type { CanonicalReceiptPayload, SignedReceiptDocument } from "@/lib/types";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ReceiptIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "./Icons";

interface LiveReceiptPreviewProps {
  payload: CanonicalReceiptPayload;
  sha256: string;
  markdown: string;
  onRefreshTimestamp: () => void;
  onOpenVerifierWithCurrent: (signedJson: string) => void;
}

type PreviewTab = "ticket" | "markdown" | "json";

export function LiveReceiptPreview({
  payload,
  sha256,
  markdown,
  onRefreshTimestamp,
  onOpenVerifierWithCurrent,
}: LiveReceiptPreviewProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>("ticket");
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const signedDocument: SignedReceiptDocument = {
    sha256Fingerprint: sha256,
    payload,
  };
  const signedJsonPretty = JSON.stringify(signedDocument, null, 2);

  const safeFileStem = payload.project.fullName.replace(/[^a-zA-Z0-9_-]/g, "-");

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyHash = async () => {
    if (!sha256) return;
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([signedJsonPretty], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `build-receipt-${safeFileStem}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `build-receipt-${safeFileStem}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const aiList = [
    ...payload.aiDisclosure.toolsUsed,
    ...(payload.aiDisclosure.customTools ? [payload.aiDisclosure.customTools] : []),
  ];

  const audit = payload.securityAudit;

  return (
    <aside
      aria-label="Live BuildReceipt export and cryptographic fingerprint"
      className="lg:sticky lg:top-20"
    >
      <div className="overflow-hidden rounded-lg border border-rule-strong bg-sheet shadow-sm">
        {/* Ticket Stamp Header */}
        <div className="bg-ticket px-4 py-3.5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ReceiptIcon className="h-4 w-4 shrink-0 text-blueprint-soft" />
              <span className="font-mono text-xs font-semibold tracking-tight">
                BUILD RECEIPT MANIFEST
              </span>
            </div>
            <button
              type="button"
              onClick={onRefreshTimestamp}
              className="shrink-0 rounded border border-white/20 px-2 py-0.5 font-mono text-[10px] text-ticket-muted transition-colors duration-150 hover:border-white/40 hover:text-white"
              title="Re-stamp UTC generation timestamp"
            >
              Re-stamp UTC
            </button>
          </div>

          <div className="mt-2.5 rounded border border-white/15 bg-white/5 px-2.5 py-2">
            <div className="flex items-center justify-between text-[10px] text-ticket-muted">
              <span className="font-mono">WEB CRYPTO SHA-256 FINGERPRINT</span>
              <button
                type="button"
                onClick={handleCopyHash}
                className="inline-flex items-center gap-1 font-mono text-[10px] text-white/90 hover:text-white"
              >
                {copiedHash ? (
                  <>
                    <CheckIcon className="h-3 w-3 text-emerald-300" />
                    Copied
                  </>
                ) : (
                  <>
                    <CopyIcon className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="mt-1 break-all font-mono text-[11px] leading-snug text-emerald-300 tabular-nums">
              {sha256 || "Computing SHA-256 digest..."}
            </div>
          </div>
        </div>

        {/* Perforated edge divider */}
        <div className="h-1.5 bg-ticket">
          <div className="receipt-perforation h-full w-full" />
        </div>

        {/* Preview Tabs */}
        <div className="border-b border-rule bg-paper px-3 py-2">
          <div
            role="tablist"
            aria-label="Receipt output format"
            className="grid grid-cols-3 gap-1 rounded-md border border-rule bg-sheet-muted p-0.5"
          >
            {(
              [
                { id: "ticket", label: "Manifest Summary" },
                { id: "markdown", label: "Markdown" },
                { id: "json", label: "Signed JSON" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded px-1.5 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors duration-150 sm:px-2 sm:py-1 ${
                  activeTab === tab.id
                    ? "bg-sheet text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Body */}
        <div className="max-h-[60vh] overflow-y-auto p-4 lg:max-h-[470px]">
          {activeTab === "ticket" && (
            <div className="divide-y divide-dashed divide-rule font-mono text-xs">
              <div className="pb-2.5">
                <div className="text-[10px] text-ink-muted">PROJECT</div>
                <div className="mt-0.5 font-sans text-sm font-bold text-ink">
                  {payload.project.fullName}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted">
                  Branch: {payload.project.defaultBranch} · License:{" "}
                  {payload.project.license ?? "Unspecified"}
                </div>
              </div>

              <div className="py-2.5">
                <div className="text-[10px] text-ink-muted">BUILD WINDOW</div>
                <div className="mt-1 flex justify-between gap-2 text-[11px]">
                  <span className="text-ink-muted">Timezone</span>
                  <span className="text-right text-ink">
                    {payload.hackathonWindow.timezone}
                  </span>
                </div>
                <div className="mt-0.5 flex justify-between gap-2 text-[11px] tabular-nums">
                  <span className="text-ink-muted">Start (Local)</span>
                  <span className="text-ink">{payload.hackathonWindow.startLocal}</span>
                </div>
                <div className="mt-0.5 flex justify-between gap-2 text-[11px] tabular-nums">
                  <span className="text-ink-muted">End (Local)</span>
                  <span className="text-ink">{payload.hackathonWindow.endLocal}</span>
                </div>
              </div>

              <div className="py-2.5">
                <div className="text-[10px] text-ink-muted">COMMIT LEDGER</div>
                <div className="mt-1 flex justify-between text-[11px] tabular-nums">
                  <span className="text-ink-muted">In-window commits</span>
                  <span className="font-bold text-verified">
                    {payload.timelineSummary.inWindowCount}/
                    {payload.timelineSummary.totalCommitsAnalyzed} (
                    {payload.timelineSummary.inWindowPercent}%)
                  </span>
                </div>
                <div className="mt-0.5 flex justify-between text-[11px] tabular-nums">
                  <span className="text-ink-muted">Pre-existing</span>
                  <span className="text-caution">
                    {payload.timelineSummary.preExistingCount}
                  </span>
                </div>
                <div className="mt-0.5 flex justify-between text-[11px] tabular-nums">
                  <span className="text-ink-muted">Post-window</span>
                  <span className="text-danger">
                    {payload.timelineSummary.postWindowCount}
                  </span>
                </div>
              </div>

              <div className="py-2.5">
                <div className="text-[10px] text-ink-muted">
                  DEPENDENCY ATTRIBUTIONS ({payload.dependencies.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {payload.dependencies.length === 0 ? (
                    <span className="text-[11px] text-ink-muted">None included</span>
                  ) : (
                    payload.dependencies.slice(0, 14).map((d) => (
                      <span
                        key={`${d.ecosystem}-${d.name}`}
                        className="rounded border border-rule bg-paper px-1.5 py-0.5 text-[10px] text-ink"
                      >
                        {d.name}
                      </span>
                    ))
                  )}
                  {payload.dependencies.length > 14 && (
                    <span className="px-1 py-0.5 text-[10px] text-ink-muted tabular-nums">
                      +{payload.dependencies.length - 14} more
                    </span>
                  )}
                </div>
              </div>

              <div className="py-2.5">
                <div className="text-[10px] text-ink-muted">AI DISCLOSURE</div>
                <div className="mt-1 text-[11px] text-ink">
                  {aiList.length > 0 ? aiList.join(", ") : "No AI tools selected"}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  Share: ~{payload.aiDisclosure.aiContributionPercent}% AI-assisted
                </div>
              </div>

              <div className="py-2.5">
                <div className="text-[10px] text-ink-muted">SECRET HYGIENE AUDIT</div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                  {audit.overallStatus === "pass" ? (
                    <>
                      <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-verified" />
                      <span className="font-semibold text-verified">
                        PASS — Clean tree ({payload.project.totalFilesScanned} paths)
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldAlertIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          audit.overallStatus === "critical"
                            ? "text-danger"
                            : "text-caution"
                        }`}
                      />
                      <span
                        className={`font-semibold tabular-nums ${
                          audit.overallStatus === "critical"
                            ? "text-danger"
                            : "text-caution"
                        }`}
                      >
                        {audit.overallStatus.toUpperCase()} — {audit.criticalCount}{" "}
                        critical, {audit.warningCount} warning
                      </span>
                    </>
                  )}
                </div>
              </div>

              <p className="pt-2.5 font-sans text-[11px] leading-relaxed text-ink-muted">
                {payload.limitationsStatement}
              </p>
            </div>
          )}

          {activeTab === "markdown" && (
            <pre className="whitespace-pre-wrap break-words rounded border border-rule bg-paper p-3 font-mono text-[11px] leading-relaxed text-ink">
              {markdown}
            </pre>
          )}

          {activeTab === "json" && (
            <pre className="whitespace-pre-wrap break-words rounded border border-rule bg-paper p-3 font-mono text-[11px] leading-relaxed text-ink">
              {signedJsonPretty}
            </pre>
          )}
        </div>

        {/* Action Footer */}
        <div className="space-y-2 border-t border-rule bg-paper p-3">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-blueprint px-3 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blueprint/90"
          >
            {copiedMd ? (
              <>
                <CheckIcon className="h-4 w-4" />
                Copied Markdown
              </>
            ) : (
              <>
                <CopyIcon className="h-4 w-4" />
                Copy Markdown Manifest
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="flex items-center justify-center gap-1.5 rounded-md border border-rule-strong bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-sheet-muted"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Download .md
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex items-center justify-center gap-1.5 rounded-md border border-rule-strong bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-sheet-muted"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              Export .json
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenVerifierWithCurrent(signedJsonPretty)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-rule-strong bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-sheet-muted"
          >
            <ShieldCheckIcon className="h-3.5 w-3.5 text-verified" />
            Verify Digest
          </button>
        </div>
      </div>
    </aside>
  );
}
