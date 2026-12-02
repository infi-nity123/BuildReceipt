"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildCanonicalPayload,
  canonicalStringify,
  computeSha256Hex,
  generateDevpostMarkdown,
} from "@/lib/crypto-receipt";
import { DEMO_PRESETS, type DemoPreset } from "@/lib/demo-presets";
import {
  deleteDraft,
  getAllDrafts,
  saveDraft,
} from "@/lib/indexed-db";
import { parseAllManifests } from "@/lib/parsers";
import {
  scanRepositorySecurity,
  summarizeSecurityFindings,
} from "@/lib/security-scanner";
import { classifyCommits } from "@/lib/timeline";
import type {
  AiDisclosure,
  ApiBudgetTelemetry,
  CommitRecord,
  DependencyItem,
  DraftRecord,
  GitHubInspectResponse,
  HackathonWindow,
  RepoMetadata,
  SecurityFinding,
} from "@/lib/types";
import { AiDisclosureCard } from "./AiDisclosureCard";
import { DependencyCreditsCard } from "./DependencyCreditsCard";
import { HeaderBar, type ActiveView } from "./HeaderBar";
import { GitBranchIcon, ShieldAlertIcon, ShieldCheckIcon } from "./Icons";
import { LiveReceiptPreview } from "./LiveReceiptPreview";
import { ReceiptVerifierView } from "./ReceiptVerifierView";
import { SecurityHygieneCard } from "./SecurityHygieneCard";
import {
  findMatchingSamplePreset,
  SourceAndWindowPanel,
} from "./SourceAndWindowPanel";
import { TimelineProvenanceCard } from "./TimelineProvenanceCard";

const INITIAL_PRESET = DEMO_PRESETS[0];

type WorkspaceModuleFilter =
  | "all"
  | "timeline"
  | "dependencies"
  | "security"
  | "ai";

export function BuildReceiptWorkspace() {
  const [activeView, setActiveView] = useState<ActiveView>("studio");
  const [activeModule, setActiveModule] =
    useState<WorkspaceModuleFilter>("all");
  const [activeDraftId, setActiveDraftId] = useState<string>(
    `demo:${INITIAL_PRESET.id}`
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    INITIAL_PRESET.id
  );

  const [repoUrl, setRepoUrl] = useState<string>("");
  const [repoMeta, setRepoMeta] = useState<RepoMetadata>(
    INITIAL_PRESET.repoMeta
  );
  const [windowConfig, setWindowConfig] = useState<HackathonWindow>(
    INITIAL_PRESET.window
  );
  const [commits, setCommits] = useState<CommitRecord[]>(INITIAL_PRESET.commits);
  const [dependencies, setDependencies] = useState<DependencyItem[]>(
    INITIAL_PRESET.dependencies
  );
  const [securityFindings, setSecurityFindings] = useState<SecurityFinding[]>(
    INITIAL_PRESET.securityFindings
  );
  const [aiDisclosure, setAiDisclosure] = useState<AiDisclosure>(
    INITIAL_PRESET.aiDisclosure
  );
  const [telemetry, setTelemetry] = useState<ApiBudgetTelemetry>(
    INITIAL_PRESET.telemetry
  );
  const [generatedAtUtc, setGeneratedAtUtc] = useState<string>(
    INITIAL_PRESET.repoMeta.pushedAt
  );

  const [sha256, setSha256] = useState<string>("");
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [verifierInitialJson, setVerifierInitialJson] = useState<string>("");

  const hasHydratedDraftsRef = useRef(false);

  const applyDraftRecord = useCallback((draft: DraftRecord) => {
    setActiveDraftId(draft.id);
    setActivePresetId(
      draft.repoMeta.sourceType === "demo"
        ? draft.id.replace(/^demo:/, "")
        : null
    );
    setRepoUrl(draft.repoMeta.sourceType === "github" ? draft.repoUrl : "");
    setRepoMeta(draft.repoMeta);
    setWindowConfig(draft.window);
    setCommits(draft.commits);
    setDependencies(draft.dependencies);
    setSecurityFindings(draft.securityFindings);
    setAiDisclosure(draft.aiDisclosure);
    setTelemetry(draft.telemetry);
    setGeneratedAtUtc(draft.updatedAt);
    setInspectError(null);
  }, []);

  // Load existing IndexedDB drafts on client mount
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const stored = await getAllDrafts();
      if (!mounted) return;
      setDrafts(stored);
      if (stored.length > 0) {
        applyDraftRecord(stored[0]);
        setLastSavedAt(stored[0].updatedAt);
      }
      hasHydratedDraftsRef.current = true;
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [applyDraftRecord]);

  const timeline = useMemo(
    () => classifyCommits(commits, windowConfig),
    [commits, windowConfig]
  );

  const securitySummary = useMemo(
    () => summarizeSecurityFindings(securityFindings),
    [securityFindings]
  );

  const canonicalPayload = useMemo(
    () =>
      buildCanonicalPayload({
        generatedAtUtc,
        repoMeta,
        window: windowConfig,
        timeline,
        dependencies,
        aiDisclosure,
        securityFindings,
      }),
    [
      generatedAtUtc,
      repoMeta,
      windowConfig,
      timeline,
      dependencies,
      aiDisclosure,
      securityFindings,
    ]
  );

  // Recompute Web Crypto SHA-256 digest deterministically on payload changes
  useEffect(() => {
    let cancelled = false;
    const compute = async () => {
      try {
        const canonical = canonicalStringify(canonicalPayload);
        const digest = await computeSha256Hex(canonical);
        if (!cancelled) {
          setSha256(digest);
        }
      } catch {
        if (!cancelled) {
          setSha256("web-crypto-unavailable");
        }
      }
    };
    void compute();
    return () => {
      cancelled = true;
    };
  }, [canonicalPayload]);

  const devpostMarkdown = useMemo(
    () => generateDevpostMarkdown(canonicalPayload, sha256 || "pending"),
    [canonicalPayload, sha256]
  );

  const activeReceiptJson = useMemo(
    () =>
      JSON.stringify(
        {
          sha256Fingerprint: sha256,
          payload: canonicalPayload,
        },
        null,
        2
      ),
    [sha256, canonicalPayload]
  );

  // Debounced auto-save to IndexedDB for offline resilience
  useEffect(() => {
    if (!hasHydratedDraftsRef.current) return;

    const timer = setTimeout(() => {
      const nowIso = new Date().toISOString();
      const draft: DraftRecord = {
        id: activeDraftId,
        title: repoMeta.fullName,
        updatedAt: nowIso,
        repoUrl: repoUrl || repoMeta.htmlUrl,
        window: windowConfig,
        repoMeta,
        commits,
        dependencies,
        securityFindings,
        aiDisclosure,
        telemetry,
      };
      void saveDraft(draft).then(async () => {
        const updated = await getAllDrafts();
        setDrafts(updated);
        setLastSavedAt(nowIso);
      });
    }, 550);

    return () => clearTimeout(timer);
  }, [
    activeDraftId,
    repoUrl,
    repoMeta,
    windowConfig,
    commits,
    dependencies,
    securityFindings,
    aiDisclosure,
    telemetry,
  ]);

  const handleLoadDemoPreset = useCallback((preset: DemoPreset) => {
    setActiveDraftId(`demo:${preset.id}`);
    setActivePresetId(preset.id);
    setRepoUrl("");
    setRepoMeta(preset.repoMeta);
    setWindowConfig(preset.window);
    setCommits(preset.commits);
    setDependencies(preset.dependencies);
    setSecurityFindings(preset.securityFindings);
    setAiDisclosure(preset.aiDisclosure);
    setTelemetry(preset.telemetry);
    setGeneratedAtUtc(preset.repoMeta.pushedAt);
    setInspectError(null);
  }, []);

  const handleInspectGitHub = async (targetUrl: string, token?: string) => {
    const matchedPreset = findMatchingSamplePreset(targetUrl);
    if (matchedPreset) {
      handleLoadDemoPreset(matchedPreset);
      setGeneratedAtUtc(new Date().toISOString());
      return;
    }

    setIsInspecting(true);
    setInspectError(null);
    try {
      const res = await fetch("/api/github/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: targetUrl, token }),
      });

      const data = (await res.json()) as GitHubInspectResponse & {
        error?: string;
      };

      if (!res.ok || data.error) {
        setInspectError(data.error ?? "Failed to inspect GitHub repository.");
        return;
      }

      const parsedDeps = parseAllManifests(data.rawFiles);
      const findings = scanRepositorySecurity(data.treePaths, data.rawFiles);
      const detectedAiSdkNames = Array.from(
        new Set(
          parsedDeps
            .filter((d) => Boolean(d.detectedAiTool))
            .map((d) => d.detectedAiTool as string)
        )
      );

      setActiveDraftId(`github:${data.repoMeta.fullName.toLowerCase()}`);
      setActivePresetId(null);
      setRepoUrl(data.repoMeta.htmlUrl);
      setRepoMeta(data.repoMeta);
      setCommits(data.commits);
      setDependencies(parsedDeps);
      setSecurityFindings(findings);
      setTelemetry(data.telemetry);
      setAiDisclosure((prev) => ({
        ...prev,
        runtimeAiApisUsed: detectedAiSdkNames.length > 0,
      }));
      setGeneratedAtUtc(new Date().toISOString());
    } catch {
      setInspectError(
        "Network error reaching GitHub proxy. Switch to Local Files or Sample Workspaces."
      );
    } finally {
      setIsInspecting(false);
    }
  };

  const handleLoadLocalWorkspace = (params: {
    projectName: string;
    filePaths: string[];
    fileContents: Record<string, string>;
    commits: CommitRecord[];
  }) => {
    const parsedDeps = parseAllManifests(params.fileContents);
    const allPaths =
      params.filePaths.length > 0
        ? params.filePaths
        : Object.keys(params.fileContents);
    const findings = scanRepositorySecurity(allPaths, params.fileContents);
    const detectedAiSdkNames = Array.from(
      new Set(
        parsedDeps
          .filter((d) => Boolean(d.detectedAiTool))
          .map((d) => d.detectedAiTool as string)
      )
    );

    const nowIso = new Date().toISOString();
    const safeName = params.projectName.trim() || "local-workspace";

    setActiveDraftId(`local:${safeName.toLowerCase()}`);
    setActivePresetId(null);
    setRepoUrl("");
    setRepoMeta({
      sourceType: "local",
      owner: "local",
      name: safeName,
      fullName: safeName,
      htmlUrl: `local://${safeName}`,
      defaultBranch: "local-working-tree",
      description: "Offline local workspace inspection",
      license: null,
      pushedAt: nowIso,
      totalFilesScanned: allPaths.length,
    });
    setCommits(params.commits);
    setDependencies(parsedDeps);
    setSecurityFindings(findings);
    setTelemetry({
      apiCallsMade: 0,
      maxBudgetCalls: 3,
      cacheHit: false,
      rawFilesOffloaded: 0,
      rateLimitRemaining: null,
      rateLimitLimit: null,
      rateLimitResetUtc: null,
    });
    setAiDisclosure((prev) => ({
      ...prev,
      runtimeAiApisUsed: detectedAiSdkNames.length > 0,
    }));
    setGeneratedAtUtc(nowIso);
    setInspectError(null);
  };

  const handleToggleDependency = (id: string) => {
    setDependencies((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, includeInReceipt: !d.includeInReceipt } : d
      )
    );
  };

  const handleSetDevIncluded = (included: boolean) => {
    setDependencies((prev) =>
      prev.map((d) => (d.isDev ? { ...d, includeInReceipt: included } : d))
    );
  };

  const handleAddCustomDependency = (
    name: string,
    version: string,
    sourceFile: string
  ) => {
    const newItem: DependencyItem = {
      id: `custom:${Date.now()}:${name}`,
      name,
      version,
      ecosystem: "custom",
      sourceFile,
      isDev: false,
      category: "library",
      includeInReceipt: true,
    };
    setDependencies((prev) => [newItem, ...prev]);
  };

  const handleDeleteDraft = async (id: string) => {
    await deleteDraft(id);
    const updated = await getAllDrafts();
    setDrafts(updated);
  };

  const detectedAiTools = useMemo(
    () =>
      Array.from(
        new Set(
          dependencies
            .filter((d) => Boolean(d.detectedAiTool))
            .map((d) => d.detectedAiTool as string)
        )
      ),
    [dependencies]
  );

  const includedDepsCount = dependencies.filter(
    (d) => d.includeInReceipt
  ).length;
  const issueCount =
    securitySummary.criticalCount + securitySummary.warningCount;

  const sourceBadge =
    repoMeta.sourceType === "github"
      ? { label: "GitHub Repository", style: "bg-blueprint-soft text-blueprint" }
      : repoMeta.sourceType === "local"
      ? { label: "Local Workspace", style: "bg-verified-soft text-verified" }
      : { label: "Sample Preset", style: "bg-sheet-muted text-ink-muted" };

  return (
    <div className="paper-ledger-bg flex min-h-screen flex-col">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        telemetry={telemetry}
        sourceType={repoMeta.sourceType}
        drafts={drafts}
        activeDraftId={activeDraftId}
        lastSavedAt={lastSavedAt}
        onSelectDraft={applyDraftRecord}
        onDeleteDraft={handleDeleteDraft}
        onResetToSample={() => handleLoadDemoPreset(INITIAL_PRESET)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {activeView === "studio" && (
          <div className="space-y-5">
            <SourceAndWindowPanel
              repoUrl={repoUrl}
              activeSourceType={repoMeta.sourceType}
              onRepoUrlChange={setRepoUrl}
              onInspectGitHub={handleInspectGitHub}
              isInspecting={isInspecting}
              inspectError={inspectError}
              onLoadLocalWorkspace={handleLoadLocalWorkspace}
              onLoadDemoPreset={handleLoadDemoPreset}
              activePresetId={activePresetId}
              windowConfig={windowConfig}
              onWindowChange={setWindowConfig}
              latestCommitUtc={commits[0]?.timestampUtc}
            />

            {/* Active Project Context Bar & Module Switcher Strip */}
            <div className="surface-panel overflow-hidden rounded-lg">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${sourceBadge.style}`}
                  >
                    {sourceBadge.label}
                  </span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <GitBranchIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    <span className="truncate font-mono text-xs font-semibold text-ink">
                      {repoMeta.fullName}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    branch {repoMeta.defaultBranch} ·{" "}
                    {repoMeta.license ?? "Unspecified license"} ·{" "}
                    {repoMeta.totalFilesScanned} path
                    {repoMeta.totalFilesScanned === 1 ? "" : "s"} scanned
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  {securitySummary.overallStatus === "pass" ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-verified">
                      <ShieldCheckIcon className="h-3.5 w-3.5" />
                      Security Pass
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        securitySummary.overallStatus === "critical"
                          ? "text-danger"
                          : "text-caution"
                      }`}
                    >
                      <ShieldAlertIcon className="h-3.5 w-3.5" />
                      {issueCount} Security Alert{issueCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Workspace module view"
                className="flex flex-wrap items-center gap-1.5 border-t border-rule bg-paper/55 px-4 py-2 sm:px-5"
              >
                {(
                  [
                    { id: "all", label: "All Sections", metric: null },
                    {
                      id: "timeline",
                      label: "Timeline",
                      metric: `${timeline.inWindowCount}/${timeline.totalCommits}`,
                    },
                    {
                      id: "dependencies",
                      label: "Dependencies",
                      metric: `${includedDepsCount}`,
                    },
                    {
                      id: "security",
                      label: "Security Audit",
                      metric:
                        issueCount > 0
                          ? `${issueCount} alert${issueCount === 1 ? "" : "s"}`
                          : "PASS",
                    },
                    {
                      id: "ai",
                      label: "AI Disclosure",
                      metric: `${aiDisclosure.aiContributionPercent}%`,
                    },
                  ] as const
                ).map((tab) => {
                  const selected = activeModule === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => setActiveModule(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? "bg-ink text-sheet shadow-xs"
                          : "border border-rule bg-sheet text-ink-muted hover:text-ink"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.metric !== null && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                            selected
                              ? "bg-white/15 text-sheet"
                              : "bg-sheet-muted text-ink-muted"
                          }`}
                        >
                          {tab.metric}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="min-w-0 space-y-5 lg:col-span-7 xl:col-span-8">
                {(activeModule === "all" || activeModule === "timeline") && (
                  <TimelineProvenanceCard
                    timeline={timeline}
                    repoFullName={repoMeta.fullName}
                  />
                )}
                {(activeModule === "all" || activeModule === "dependencies") && (
                  <DependencyCreditsCard
                    dependencies={dependencies}
                    onToggleItem={handleToggleDependency}
                    onSetDevIncluded={handleSetDevIncluded}
                    onAddCustomDependency={handleAddCustomDependency}
                  />
                )}
                {(activeModule === "all" || activeModule === "security") && (
                  <SecurityHygieneCard
                    findings={securityFindings}
                    totalFilesScanned={repoMeta.totalFilesScanned}
                  />
                )}
                {(activeModule === "all" || activeModule === "ai") && (
                  <AiDisclosureCard
                    disclosure={aiDisclosure}
                    detectedAiTools={detectedAiTools}
                    onChange={setAiDisclosure}
                  />
                )}
              </div>

              <div className="min-w-0 lg:col-span-5 xl:col-span-4">
                <LiveReceiptPreview
                  payload={canonicalPayload}
                  sha256={sha256}
                  markdown={devpostMarkdown}
                  onRefreshTimestamp={() =>
                    setGeneratedAtUtc(new Date().toISOString())
                  }
                  onOpenVerifierWithCurrent={(signedJson) => {
                    setVerifierInitialJson(signedJson);
                    setActiveView("verify");
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === "verify" && (
          <ReceiptVerifierView
            initialJsonText={verifierInitialJson}
            activeReceiptJson={activeReceiptJson}
          />
        )}
      </main>

      <footer className="border-t border-rule bg-sheet py-4 text-xs text-ink-muted">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            <strong className="text-ink">BuildReceipt</strong> · Deterministic software provenance, dependency attribution &amp; AI disclosure manifests
          </span>
          <span className="text-[11px]">
            Git commit metadata reflects recorded repository history and supports transparent engineering review.
          </span>
        </div>
      </footer>
    </div>
  );
}
