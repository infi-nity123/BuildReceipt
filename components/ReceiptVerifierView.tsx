"use client";

import React, { useEffect, useRef, useState } from "react";
import { verifyReceiptJson } from "@/lib/crypto-receipt";
import type { CanonicalReceiptPayload } from "@/lib/types";
import { ShieldAlertIcon, ShieldCheckIcon, UploadIcon } from "./Icons";

interface ReceiptVerifierViewProps {
  initialJsonText: string;
  activeReceiptJson: string;
}

export function ReceiptVerifierView({
  initialJsonText,
  activeReceiptJson,
}: ReceiptVerifierViewProps) {
  const [jsonInput, setJsonInput] = useState(initialJsonText);
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<{
    valid: boolean;
    expectedHash: string;
    computedHash: string;
    payload?: CanonicalReceiptPayload;
    error?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!jsonInput.trim()) {
        setResult(null);
        return;
      }
      const res = await verifyReceiptJson(jsonInput);
      if (!cancelled) {
        setResult(res);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [jsonInput]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonInput(text);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonInput(text);
  };

  const handleSimulateTamper = () => {
    try {
      const parsed = JSON.parse(jsonInput) as {
        sha256Fingerprint?: string;
        payload?: CanonicalReceiptPayload;
      };
      if (!parsed.payload) return;
      parsed.payload.timelineSummary.inWindowCount += 1;
      setJsonInput(JSON.stringify(parsed, null, 2));
    } catch {
      // ignore if invalid JSON
    }
  };

  const payload = result?.payload;
  const aiTools = payload
    ? [
        ...payload.aiDisclosure.toolsUsed,
        ...(payload.aiDisclosure.customTools
          ? [payload.aiDisclosure.customTools]
          : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section
        aria-label="Receipt integrity verifier"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`surface-panel overflow-hidden rounded-lg transition-colors duration-150 ${
          isDragOver ? "ring-2 ring-blueprint" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-ink sm:text-lg">
              Client-Side Receipt Integrity Verifier
            </h1>
            <p className="mt-0.5 text-xs text-ink-muted">
              Paste or drop any exported <code>build-receipt.json</code> document to verify its cryptographic integrity. Web Crypto recomputes the canonical SHA-256 digest locally in your browser with zero server calls.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setJsonInput(activeReceiptJson)}
              className="rounded-md border border-rule-strong bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-sheet-muted"
            >
              Load Active Studio Receipt
            </button>
            <button
              type="button"
              onClick={handleSimulateTamper}
              disabled={!result?.payload}
              className="rounded-md border border-caution/40 bg-caution-soft px-3 py-1.5 text-xs font-medium text-caution transition-colors duration-150 hover:bg-caution/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Simulate 1-Field Tamper
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleUploadFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blueprint px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blueprint/90"
            >
              <UploadIcon className="h-3.5 w-3.5" />
              Upload JSON
            </button>
          </div>
        </div>

        <div className="grid divide-y divide-rule lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {/* JSON Input Column */}
          <div className="min-w-0 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label
                htmlFor="verifier-json-input"
                className="block text-xs font-semibold text-ink"
              >
                Signed Receipt Document (JSON)
              </label>
              <span className="text-[11px] text-ink-muted">
                Drag &amp; drop a .json file anywhere here
              </span>
            </div>
            <textarea
              id="verifier-json-input"
              rows={12}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              placeholder="Paste exported build-receipt.json here or drop a .json file..."
              className="mt-2 w-full rounded-md border border-rule bg-paper p-3 font-mono text-[11px] leading-relaxed text-ink lg:min-h-[340px]"
            />
          </div>

          {/* Verification & Audit Breakdown Column */}
          <div className="min-w-0 bg-paper/35 p-4 sm:p-5">
            <div className="text-xs font-semibold text-ink">
              Verification Result &amp; Audit Summary
            </div>

            {!result ? (
              <div className="mt-2 rounded-md border border-dashed border-rule-strong bg-sheet p-8 text-center text-xs text-ink-muted">
                Paste or drop a receipt JSON document, or click{" "}
                <strong>Load Active Studio Receipt</strong> to inspect its SHA-256 verification status.
              </div>
            ) : result.error ? (
              <div
                role="alert"
                className="mt-2 rounded-md border border-danger/30 bg-danger-soft p-4 text-xs text-danger"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldAlertIcon className="h-4 w-4 shrink-0" />
                  Verification Failed
                </div>
                <p className="mt-1">{result.error}</p>
              </div>
            ) : (
              <div className="mt-2 overflow-hidden rounded-md border border-rule bg-sheet">
                {/* Status Banner */}
                <div
                  className={`flex items-center gap-2.5 border-b border-rule px-4 py-3 ${
                    result.valid ? "bg-verified-soft/75" : "bg-danger-soft/75"
                  }`}
                >
                  {result.valid ? (
                    <ShieldCheckIcon className="h-5 w-5 shrink-0 text-verified" />
                  ) : (
                    <ShieldAlertIcon className="h-5 w-5 shrink-0 text-danger" />
                  )}
                  <span
                    className={`text-sm font-bold ${
                      result.valid ? "text-verified" : "text-danger"
                    }`}
                  >
                    {result.valid
                      ? "VERIFIED — Canonical SHA-256 Digest Matches"
                      : "MISMATCH — Payload Altered After Signing"}
                  </span>
                </div>

                {/* Expected vs Recomputed Digests */}
                <div className="divide-y divide-rule font-mono text-[11px] tabular-nums">
                  <div className="px-4 py-2.5">
                    <div className="text-[10px] text-ink-muted">
                      EMBEDDED SHA-256 FINGERPRINT
                    </div>
                    <div className="mt-0.5 break-all text-ink">
                      {result.expectedHash}
                    </div>
                  </div>
                  <div className="px-4 py-2.5">
                    <div className="text-[10px] text-ink-muted">
                      RECOMPUTED WEB CRYPTO SHA-256
                    </div>
                    <div
                      className={`mt-0.5 break-all font-semibold ${
                        result.valid ? "text-verified" : "text-danger"
                      }`}
                    >
                      {result.computedHash}
                    </div>
                  </div>
                </div>

                {/* Structured Audit Summary */}
                {payload && (
                  <div className="divide-y divide-rule border-t border-rule text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-paper/45 px-4 py-2.5">
                      <div>
                        <div className="font-semibold text-ink">
                          {payload.project.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-ink-muted">
                          {payload.project.sourceType} · branch{" "}
                          {payload.project.defaultBranch} ·{" "}
                          {payload.project.license ?? "No license"}
                        </div>
                      </div>
                      <span className="rounded border border-rule bg-sheet px-2 py-0.5 font-mono text-[10px] text-ink-muted">
                        {payload.schemaVersion}
                      </span>
                    </div>

                    <dl className="divide-y divide-rule text-xs">
                      <div className="flex justify-between gap-3 px-4 py-2">
                        <dt className="text-ink-muted">Build Window</dt>
                        <dd className="text-right font-mono text-[11px] text-ink tabular-nums">
                          {payload.hackathonWindow.startLocal} →{" "}
                          {payload.hackathonWindow.endLocal} (
                          {payload.hackathonWindow.timezone})
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-4 py-2">
                        <dt className="text-ink-muted">Commit Provenance</dt>
                        <dd className="text-right font-mono text-[11px] text-ink tabular-nums">
                          {payload.timelineSummary.inWindowCount}/
                          {payload.timelineSummary.totalCommitsAnalyzed} in-window (
                          {payload.timelineSummary.inWindowPercent}%) ·{" "}
                          {payload.timelineSummary.preExistingCount} pre ·{" "}
                          {payload.timelineSummary.postWindowCount} post
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-4 py-2">
                        <dt className="text-ink-muted">Credited Dependencies</dt>
                        <dd className="text-right font-mono text-[11px] text-ink tabular-nums">
                          {payload.dependencies.length} package
                          {payload.dependencies.length === 1 ? "" : "s"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-4 py-2">
                        <dt className="text-ink-muted">Secret Hygiene Audit</dt>
                        <dd className="text-right font-mono text-[11px] font-semibold uppercase">
                          <span
                            className={
                              payload.securityAudit.overallStatus === "pass"
                                ? "text-verified"
                                : payload.securityAudit.overallStatus === "critical"
                                ? "text-danger"
                                : "text-caution"
                            }
                          >
                            {payload.securityAudit.overallStatus} (
                            {payload.securityAudit.criticalCount} critical,{" "}
                            {payload.securityAudit.warningCount} warning)
                          </span>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 px-4 py-2">
                        <dt className="text-ink-muted">AI Disclosure</dt>
                        <dd className="text-right text-[11px] text-ink">
                          <span className="font-mono tabular-nums">
                            {payload.aiDisclosure.aiContributionPercent}% AI
                          </span>
                          {aiTools.length > 0 && (
                            <span className="text-ink-muted">
                              {" "}
                              · {aiTools.join(", ")}
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
