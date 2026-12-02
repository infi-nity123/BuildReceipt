"use client";

import React, { useState } from "react";
import type { AiDisclosure } from "@/lib/types";
import { CheckIcon, SparklesIcon } from "./Icons";

interface AiDisclosureCardProps {
  disclosure: AiDisclosure;
  detectedAiTools: string[];
  onChange: (next: AiDisclosure) => void;
}

const AI_TOOL_OPTIONS = [
  "Claude Code",
  "Claude 3.7 Sonnet",
  "Cursor",
  "GitHub Copilot",
  "ChatGPT",
  "Google Gemini",
  "Windsurf",
  "v0 by Vercel",
  "Ollama Local",
];

const AI_SCOPE_OPTIONS = [
  "UI component scaffolding",
  "Boilerplate & API wiring",
  "Algorithm / core logic",
  "Unit test generation",
  "Debugging & refactoring",
  "Documentation & technical writing",
];

const QUICK_AI_PERCENTAGES = [0, 25, 50, 75, 100];

export function AiDisclosureCard({
  disclosure,
  detectedAiTools,
  onChange,
}: AiDisclosureCardProps) {
  const [syncedNotice, setSyncedNotice] = useState(false);

  const toggleTool = (tool: string) => {
    const exists = disclosure.toolsUsed.includes(tool);
    const next = exists
      ? disclosure.toolsUsed.filter((t) => t !== tool)
      : [...disclosure.toolsUsed, tool];
    onChange({ ...disclosure, toolsUsed: next });
  };

  const toggleScope = (scope: string) => {
    const exists = disclosure.scopes.includes(scope);
    const next = exists
      ? disclosure.scopes.filter((s) => s !== scope)
      : [...disclosure.scopes, scope];
    onChange({ ...disclosure, scopes: next });
  };

  const handleSyncDetectedSdks = () => {
    const existingCustom = disclosure.customTools
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedCustom = Array.from(
      new Set([...existingCustom, ...detectedAiTools])
    ).join(", ");

    onChange({
      ...disclosure,
      runtimeAiApisUsed: true,
      customTools: mergedCustom,
    });
    setSyncedNotice(true);
    setTimeout(() => setSyncedNotice(false), 1800);
  };

  const humanPercent = 100 - disclosure.aiContributionPercent;

  return (
    <section
      aria-labelledby="ai-disclosure-heading"
      className="surface-panel overflow-hidden rounded-lg"
    >
      {/* Header Band */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <SparklesIcon className="h-4 w-4 text-blueprint" />
          <h2
            id="ai-disclosure-heading"
            className="text-sm font-semibold text-ink"
          >
            AI-Assistance &amp; Authorship Disclosure
          </h2>
        </div>

        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {disclosure.aiContributionPercent}% AI · {humanPercent}% Human
        </span>
      </div>

      {detectedAiTools.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule bg-blueprint-soft/65 px-4 py-2.5 text-xs text-ink sm:px-5">
          <div>
            <span className="font-semibold text-blueprint">
              Detected runtime AI SDKs:
            </span>{" "}
            <span>{detectedAiTools.join(", ")}</span>
          </div>
          <button
            type="button"
            onClick={handleSyncDetectedSdks}
            className="inline-flex items-center gap-1 rounded border border-blueprint/40 bg-sheet px-2.5 py-1 text-[11px] font-semibold text-blueprint hover:bg-blueprint-soft"
          >
            {syncedNotice ? (
              <>
                <CheckIcon className="h-3 w-3" />
                Synced SDKs
              </>
            ) : (
              "Sync Detected SDKs"
            )}
          </button>
        </div>
      )}

      {/* Flush Sections */}
      <div className="divide-y divide-rule border-t border-rule">
        <div className="px-4 py-3.5 sm:px-5">
          <span className="block text-xs font-medium text-ink">
            Coding Assistants &amp; Foundation Models Used
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {AI_TOOL_OPTIONS.map((tool) => {
              const active = disclosure.toolsUsed.includes(tool);
              return (
                <button
                  key={tool}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTool(tool)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-blueprint bg-blueprint text-white"
                      : "border-rule bg-paper text-ink hover:border-rule-strong"
                  }`}
                >
                  {tool}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="custom-ai-tools"
                className="block text-xs font-medium text-ink"
              >
                Other AI Tools / Runtime Models
              </label>
              <input
                id="custom-ai-tools"
                type="text"
                value={disclosure.customTools}
                onChange={(e) =>
                  onChange({ ...disclosure, customTools: e.target.value })
                }
                placeholder="e.g. Whisper v3, ElevenLabs, local Llama 3.3"
                className="mt-1 w-full rounded-md border border-rule bg-sheet px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 rounded-md border border-rule bg-paper px-3 py-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={disclosure.runtimeAiApisUsed}
                  onChange={(e) =>
                    onChange({
                      ...disclosure,
                      runtimeAiApisUsed: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 rounded accent-blueprint"
                />
                <span>Project calls AI/LLM inference APIs at runtime</span>
              </label>
            </div>
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-5">
          <span className="block text-xs font-medium text-ink">
            Where AI Assistance Was Applied
          </span>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {AI_SCOPE_OPTIONS.map((scope) => {
              const checked = disclosure.scopes.includes(scope);
              return (
                <label
                  key={scope}
                  className={`flex items-center gap-2 rounded px-2.5 py-1.5 text-xs transition-colors duration-150 ${
                    checked
                      ? "bg-blueprint-soft/75 font-medium text-ink"
                      : "bg-paper/60 text-ink-muted hover:bg-paper"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleScope(scope)}
                    className="h-3.5 w-3.5 rounded accent-blueprint"
                  />
                  <span>{scope}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label
              htmlFor="ai-contribution-slider"
              className="font-medium text-ink"
            >
              Estimated AI-Assisted vs. Manual Code Share
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_AI_PERCENTAGES.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() =>
                    onChange({ ...disclosure, aiContributionPercent: pct })
                  }
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                    disclosure.aiContributionPercent === pct
                      ? "bg-blueprint text-white"
                      : "border border-rule bg-paper text-ink-muted hover:text-ink"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <div
            aria-label={`AI-assisted ${disclosure.aiContributionPercent}%, Human-authored ${humanPercent}%`}
            className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-sheet-muted"
          >
            {disclosure.aiContributionPercent > 0 && (
              <div
                style={{ width: `${disclosure.aiContributionPercent}%` }}
                className="bg-blueprint transition-all duration-150"
              />
            )}
            {humanPercent > 0 && (
              <div
                style={{ width: `${humanPercent}%` }}
                className="bg-verified transition-all duration-150"
              />
            )}
          </div>

          <input
            id="ai-contribution-slider"
            type="range"
            min={0}
            max={100}
            step={5}
            value={disclosure.aiContributionPercent}
            onChange={(e) =>
              onChange({
                ...disclosure,
                aiContributionPercent: Number(e.target.value),
              })
            }
            className="mt-2 w-full accent-blueprint"
          />
          <div className="flex justify-between font-mono text-[10px] text-ink-muted tabular-nums">
            <span>AI-Assisted: {disclosure.aiContributionPercent}%</span>
            <span>Human-Authored: {humanPercent}%</span>
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-5">
          <label
            htmlFor="human-verification-notes"
            className="block text-xs font-medium text-ink"
          >
            Human Review &amp; Verification Notes (included in exported manifest)
          </label>
          <textarea
            id="human-verification-notes"
            rows={2}
            value={disclosure.humanVerificationNotes}
            onChange={(e) =>
              onChange({
                ...disclosure,
                humanVerificationNotes: e.target.value,
              })
            }
            placeholder="Describe what your team manually designed, reviewed, or tested..."
            className="mt-1.5 w-full rounded-md border border-rule bg-sheet px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted"
          />
        </div>
      </div>
    </section>
  );
}
