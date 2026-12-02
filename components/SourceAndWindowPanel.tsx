"use client";

import React, { useRef, useState } from "react";
import { DEMO_PRESETS, type DemoPreset } from "@/lib/demo-presets";
import { parseGitLogText } from "@/lib/parsers";
import {
  HACKATHON_WINDOW_PRESETS,
  SUPPORTED_TIMEZONES,
  type HackathonWindowPreset,
  utcMsToZonedLocalInput,
  zonedLocalToUtcMs,
} from "@/lib/timeline";
import type { CommitRecord, HackathonWindow } from "@/lib/types";
import {
  CheckIcon,
  ClockIcon,
  CopyIcon,
  GitBranchIcon,
  LockIcon,
  UploadIcon,
} from "./Icons";

export type SourceTab = "github" | "local" | "demo";

interface SourceAndWindowPanelProps {
  repoUrl: string;
  activeSourceType: "github" | "local" | "demo";
  onRepoUrlChange: (url: string) => void;
  onInspectGitHub: (url: string, token?: string) => Promise<void>;
  isInspecting: boolean;
  inspectError: string | null;
  onLoadLocalWorkspace: (params: {
    projectName: string;
    filePaths: string[];
    fileContents: Record<string, string>;
    commits: CommitRecord[];
  }) => void;
  onLoadDemoPreset: (preset: DemoPreset) => void;
  activePresetId: string | null;
  windowConfig: HackathonWindow;
  onWindowChange: (next: HackathonWindow) => void;
  latestCommitUtc?: string;
}

const GIT_LOG_COMMAND = 'git log -n 100 --pretty=format:"%H|%an|%aI|%s"';

export function findMatchingSamplePreset(rawInput: string): DemoPreset | undefined {
  const normalized = rawInput.trim().toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "");
  if (!normalized) return undefined;
  return DEMO_PRESETS.find(
    (preset) =>
      preset.repoUrl.toLowerCase() === normalized ||
      preset.repoMeta.fullName.toLowerCase() === normalized
  );
}

export function SourceAndWindowPanel({
  repoUrl,
  activeSourceType,
  onRepoUrlChange,
  onInspectGitHub,
  isInspecting,
  inspectError,
  onLoadLocalWorkspace,
  onLoadDemoPreset,
  activePresetId,
  windowConfig,
  onWindowChange,
  latestCommitUtc,
}: SourceAndWindowPanelProps) {
  const [sourceTab, setSourceTab] = useState<SourceTab>("github");
  const [patInput, setPatInput] = useState("");
  const [showPatField, setShowPatField] = useState(false);

  const [localProjectName, setLocalProjectName] = useState("local-project");
  const [gitLogInput, setGitLogInput] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [localStatusNote, setLocalStatusNote] = useState<string | null>(null);
  const [copiedGitCmd, setCopiedGitCmd] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startUtcMs = zonedLocalToUtcMs(
    windowConfig.startLocal,
    windowConfig.timezone
  );
  const endUtcMs = zonedLocalToUtcMs(
    windowConfig.endLocal,
    windowConfig.timezone
  );

  const handleSubmitGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedPreset = findMatchingSamplePreset(repoUrl);
    if (matchedPreset) {
      onLoadDemoPreset(matchedPreset);
      return;
    }
    await onInspectGitHub(repoUrl, patInput.trim() || undefined);
  };

  const processLocalFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const filePaths: string[] = [];
    const fileContents: Record<string, string> = {};
    let inferredName = localProjectName;

    for (const file of files) {
      const relPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name;
      const cleanPath = relPath.replace(/^\/+/, "");
      filePaths.push(cleanPath);

      if (
        cleanPath.includes("/node_modules/") ||
        cleanPath.startsWith("node_modules/") ||
        cleanPath.includes("/.git/")
      ) {
        continue;
      }

      const lower = cleanPath.toLowerCase();
      const isTextCandidate =
        lower.endsWith("package.json") ||
        lower.endsWith("requirements.txt") ||
        lower.endsWith("requirements-dev.txt") ||
        lower.endsWith("pyproject.toml") ||
        lower.endsWith("cargo.toml") ||
        lower.endsWith("go.mod") ||
        lower.endsWith(".gitignore") ||
        lower.includes(".env");

      if (isTextCandidate && file.size <= 300_000) {
        const text = await file.text();
        fileContents[cleanPath] = text;

        if (lower.endsWith("package.json")) {
          try {
            const parsed = JSON.parse(text) as { name?: string };
            if (parsed.name) inferredName = parsed.name;
          } catch {
            // ignore
          }
        }
      }
    }

    const parsedCommits = parseGitLogText(gitLogInput);
    setLocalProjectName(inferredName);
    setLocalStatusNote(
      `Loaded ${filePaths.length} local file${filePaths.length === 1 ? "" : "s"} (${Object.keys(fileContents).length} manifests/configs parsed${parsedCommits.length > 0 ? `, ${parsedCommits.length} git commits` : ""}).`
    );

    onLoadLocalWorkspace({
      projectName: inferredName,
      filePaths,
      fileContents,
      commits: parsedCommits,
    });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files?.length) {
      await processLocalFiles(e.dataTransfer.files);
    }
  };

  const applyWindowPreset = (
    preset: HackathonWindowPreset,
    fallbackNowMs: number
  ) => {
    if (preset.fixedWindow) {
      onWindowChange({ ...preset.fixedWindow });
      return;
    }
    const hours = preset.hours ?? 36;
    const anchorMs =
      latestCommitUtc && !Number.isNaN(Date.parse(latestCommitUtc))
        ? Date.parse(latestCommitUtc)
        : fallbackNowMs;
    const startMs = anchorMs - hours * 60 * 60 * 1000;
    onWindowChange({
      ...windowConfig,
      presetName: preset.label,
      startLocal: utcMsToZonedLocalInput(startMs, windowConfig.timezone),
      endLocal: utcMsToZonedLocalInput(anchorMs, windowConfig.timezone),
    });
  };

  const handleCopyGitCmd = async () => {
    try {
      await navigator.clipboard.writeText(GIT_LOG_COMMAND);
      setCopiedGitCmd(true);
      setTimeout(() => setCopiedGitCmd(false), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <section
      aria-label="Repository source and build window"
      className="surface-panel overflow-hidden rounded-lg"
    >
      <div className="grid grid-cols-1 divide-y divide-rule lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Source Picker Column */}
        <div className="min-w-0 p-4 sm:p-5 lg:col-span-7 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
                Repository Source &amp; Build Window
              </h1>
              <p className="mt-0.5 text-xs text-ink-muted">
                Inspect a public GitHub repository in 3 cached API calls, load local project files offline, or explore a sample workspace.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Input source mode"
              className="grid w-full grid-cols-3 items-center rounded-md border border-rule bg-sheet-muted p-0.5 sm:flex sm:w-auto"
            >
              {(
                [
                  { id: "github", label: "GitHub URL" },
                  { id: "local", label: "Local Files" },
                  { id: "demo", label: "Sample Workspaces" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={sourceTab === tab.id}
                  onClick={() => setSourceTab(tab.id)}
                  className={`rounded px-2 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors duration-150 sm:px-2.5 sm:py-1 sm:text-xs ${
                    sourceTab === tab.id
                      ? "bg-sheet text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {sourceTab === "github" && (
            <form onSubmit={handleSubmitGitHub} className="mt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="github-repo-url" className="sr-only">
                  GitHub repository URL or owner/repo
                </label>
                <div className="relative flex-1">
                  <GitBranchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <input
                    id="github-repo-url"
                    type="text"
                    value={repoUrl}
                    onChange={(e) => onRepoUrlChange(e.target.value)}
                    placeholder="https://github.com/owner/repo or owner/repo"
                    className="w-full rounded-md border border-rule-strong bg-sheet py-2 pl-9 pr-3 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-blueprint focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isInspecting || !repoUrl.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-blueprint px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blueprint/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isInspecting ? "Inspecting (3 calls)..." : "Inspect Repository"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-ink-muted">Try live repo:</span>
                  {["vercel/ai-chatbot", "honojs/hono", "tiangolo/fastapi"].map(
                    (slug) => (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => {
                          const url = `https://github.com/${slug}`;
                          onRepoUrlChange(url);
                          void onInspectGitHub(url, patInput.trim() || undefined);
                        }}
                        className="rounded border border-rule bg-paper px-2 py-0.5 font-mono text-[11px] text-ink transition-colors duration-150 hover:border-blueprint hover:text-blueprint"
                      >
                        {slug}
                      </button>
                    )
                  )}
                  {activeSourceType === "demo" && !repoUrl.trim() && (
                    <span className="text-[11px] text-ink-muted">
                      · Viewing sample workspace below
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowPatField((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  <LockIcon className="h-3 w-3" />
                  {showPatField ? "Hide GitHub PAT" : "Optional GitHub PAT"}
                </button>
              </div>

              {showPatField && (
                <div className="border-t border-rule pt-3">
                  <label
                    htmlFor="github-pat-input"
                    className="block text-[11px] font-medium text-ink"
                  >
                    Read-only GitHub Personal Access Token (memory-only, never stored)
                  </label>
                  <input
                    id="github-pat-input"
                    type="password"
                    value={patInput}
                    onChange={(e) => setPatInput(e.target.value)}
                    placeholder="github_pat_... (lifts limit from 60 to 5,000 req/hr)"
                    className="mt-1 w-full rounded-md border border-rule bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
              )}

              {inspectError && (
                <div
                  role="alert"
                  className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-xs text-danger"
                >
                  <p className="font-medium">{inspectError}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSourceTab("local")}
                      className="rounded border border-danger/40 bg-sheet px-2.5 py-1 text-[11px] font-medium text-danger hover:bg-paper"
                    >
                      Switch to Local Files
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceTab("demo");
                        onLoadDemoPreset(DEMO_PRESETS[0]);
                      }}
                      className="rounded border border-danger/40 bg-sheet px-2.5 py-1 text-[11px] font-medium text-danger hover:bg-paper"
                    >
                      Load Sample Workspace
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {sourceTab === "local" && (
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="local-project-name"
                    className="block text-xs font-medium text-ink"
                  >
                    Project Name
                  </label>
                  <input
                    id="local-project-name"
                    type="text"
                    value={localProjectName}
                    onChange={(e) => setLocalProjectName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-rule bg-sheet px-2.5 py-1.5 font-mono text-xs text-ink"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="local-git-log"
                      className="text-xs font-medium text-ink"
                    >
                      Optional Git Log Paste
                    </label>
                    <button
                      type="button"
                      onClick={handleCopyGitCmd}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blueprint hover:underline"
                    >
                      {copiedGitCmd ? (
                        <>
                          <CheckIcon className="h-3 w-3" />
                          Copied command
                        </>
                      ) : (
                        <>
                          <CopyIcon className="h-3 w-3" />
                          Copy git log cmd
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    id="local-git-log"
                    rows={2}
                    value={gitLogInput}
                    onChange={(e) => setGitLogInput(e.target.value)}
                    placeholder='Paste output of: git log -n 100 --pretty=format:"%H|%an|%aI|%s"'
                    className="mt-1 w-full rounded-md border border-rule bg-sheet px-2.5 py-1.5 font-mono text-[11px] text-ink placeholder:text-ink-muted"
                  />
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-4 text-center transition-colors duration-150 ${
                  isDragOver
                    ? "border-blueprint bg-blueprint-soft"
                    : "border-rule-strong bg-paper/70 hover:border-blueprint/60"
                }`}
              >
                <UploadIcon className="h-5 w-5 text-blueprint" />
                <p className="mt-1.5 text-xs font-medium text-ink">
                  Drop local project files offline (runs 100% in your browser)
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Supports package.json, requirements.txt, pyproject.toml, Cargo.toml, go.mod, .gitignore, and .env checks
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      void processLocalFiles(e.target.files);
                    }
                  }}
                />
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-md border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-sheet-muted"
                  >
                    Select Project Files
                  </button>
                  {gitLogInput.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const commits = parseGitLogText(gitLogInput);
                        onLoadLocalWorkspace({
                          projectName: localProjectName || "local-project",
                          filePaths: [],
                          fileContents: {},
                          commits,
                        });
                        setLocalStatusNote(
                          `Parsed ${commits.length} local git commit${commits.length === 1 ? "" : "s"}.`
                        );
                      }}
                      className="rounded-md bg-blueprint px-3 py-1.5 text-xs font-medium text-white hover:bg-blueprint/90"
                    >
                      Apply Pasted Git Log
                    </button>
                  )}
                </div>
                {localStatusNote && (
                  <p className="mt-2 font-mono text-[11px] text-verified">
                    {localStatusNote}
                  </p>
                )}
              </div>
            </div>
          )}

          {sourceTab === "demo" && (
            <div className="mt-4 divide-y divide-rule rounded-md border border-rule bg-paper/40">
              {DEMO_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                const isCritical = preset.badge.includes("CRITICAL");
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onLoadDemoPreset(preset)}
                    className={`flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 ${
                      isSelected
                        ? "bg-blueprint-soft/70"
                        : "hover:bg-sheet-muted/70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {preset.label}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isCritical
                              ? "bg-danger-soft text-danger"
                              : "bg-verified-soft text-verified"
                          }`}
                        >
                          {preset.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                        {preset.summary}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-medium text-blueprint">
                      {isSelected ? "Active" : "Load"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Build Window Configurator Column */}
        <div className="bg-paper/45 p-4 sm:p-5 lg:col-span-5 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ClockIcon className="h-4 w-4 text-blueprint" />
              <h2 className="text-xs font-semibold text-ink">
                Build Window &amp; Timezone
              </h2>
            </div>
            <span className="rounded border border-rule bg-sheet px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
              {windowConfig.presetName}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="window-start"
                className="block text-[11px] font-medium text-ink-muted"
              >
                Window Start (Local)
              </label>
              <input
                id="window-start"
                type="datetime-local"
                value={windowConfig.startLocal}
                onChange={(e) =>
                  onWindowChange({
                    ...windowConfig,
                    presetName: "Custom Window",
                    startLocal: e.target.value,
                  })
                }
                className="mt-1 w-full rounded border border-rule bg-sheet px-2 py-1.5 font-mono text-[11px] text-ink tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="window-end"
                className="block text-[11px] font-medium text-ink-muted"
              >
                Window End (Local)
              </label>
              <input
                id="window-end"
                type="datetime-local"
                value={windowConfig.endLocal}
                onChange={(e) =>
                  onWindowChange({
                    ...windowConfig,
                    presetName: "Custom Window",
                    endLocal: e.target.value,
                  })
                }
                className="mt-1 w-full rounded border border-rule bg-sheet px-2 py-1.5 font-mono text-[11px] text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="mt-2.5">
            <label
              htmlFor="window-timezone"
              className="block text-[11px] font-medium text-ink-muted"
            >
              Event Timezone
            </label>
            <select
              id="window-timezone"
              value={windowConfig.timezone}
              onChange={(e) =>
                onWindowChange({
                  ...windowConfig,
                  timezone: e.target.value,
                })
              }
              className="mt-1 w-full rounded border border-rule bg-sheet px-2 py-1.5 text-xs text-ink"
            >
              {SUPPORTED_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {HACKATHON_WINDOW_PRESETS.map((p) => {
              const isSelected =
                windowConfig.presetName === (p.fixedWindow?.presetName ?? p.label);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyWindowPreset(p, Date.now())}
                  className={`rounded border px-2 py-0.5 text-[11px] transition-colors duration-150 ${
                    isSelected
                      ? "border-blueprint bg-blueprint-soft/70 font-medium text-blueprint"
                      : "border-rule bg-sheet text-ink-muted hover:border-blueprint hover:text-blueprint"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-rule pt-2.5 font-mono text-[10px] text-ink-muted tabular-nums">
            UTC bounds: {new Date(Math.min(startUtcMs, endUtcMs)).toISOString().slice(0, 16)}Z →{" "}
            {new Date(Math.max(startUtcMs, endUtcMs)).toISOString().slice(0, 16)}Z
          </div>
        </div>
      </div>
    </section>
  );
}
