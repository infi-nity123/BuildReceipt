"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ApiBudgetTelemetry, DraftRecord } from "@/lib/types";
import {
  DatabaseIcon,
  ReceiptIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  TrashIcon,
  XIcon,
} from "./Icons";

export type ActiveView = "studio" | "verify";

interface HeaderBarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  telemetry: ApiBudgetTelemetry;
  sourceType: "github" | "local" | "demo";
  drafts: DraftRecord[];
  activeDraftId: string;
  lastSavedAt: string | null;
  onSelectDraft: (draft: DraftRecord) => void;
  onDeleteDraft: (id: string) => void;
  onResetToSample?: () => void;
}

export function HeaderBar({
  activeView,
  onChangeView,
  telemetry,
  sourceType,
  drafts,
  activeDraftId,
  lastSavedAt,
  onSelectDraft,
  onDeleteDraft,
  onResetToSample,
}: HeaderBarProps) {
  const [draftMenuOpen, setDraftMenuOpen] = useState(false);
  const draftMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!draftMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        draftMenuRef.current &&
        !draftMenuRef.current.contains(event.target as Node)
      ) {
        setDraftMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDraftMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [draftMenuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-sheet/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-initial sm:gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ink bg-ink text-sheet sm:h-9 sm:w-9">
            <ReceiptIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-base font-bold tracking-tight text-ink">
                BuildReceipt
              </span>
              <span className="shrink-0 rounded border border-rule bg-sheet-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-muted">
                v1.0
              </span>
            </div>
            <p className="hidden truncate text-xs text-ink-muted sm:block">
              Software provenance, dependency attribution &amp; cryptographic build manifests
            </p>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="order-3 grid w-full grid-cols-2 items-center rounded-md border border-rule bg-sheet-muted p-0.5 sm:order-none sm:flex sm:w-auto"
        >
          {(
            [
              { id: "studio", label: "Receipt Studio" },
              { id: "verify", label: "Verify Receipt" },
            ] as const
          ).map((item) => {
            const selected = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => onChangeView(item.id)}
                className={`rounded px-3 py-1.5 text-center text-xs font-medium transition-colors duration-150 ${
                  selected
                    ? "bg-sheet text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2 py-1 text-xs sm:gap-2 sm:px-2.5 sm:py-1.5"
            title="GitHub REST API budget telemetry"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                sourceType === "local"
                  ? "bg-verified"
                  : telemetry.cacheHit
                  ? "bg-blueprint"
                  : "bg-verified"
              }`}
            />
            <span className="font-mono text-[11px] text-ink tabular-nums">
              {sourceType === "local"
                ? "Offline Local"
                : sourceType === "demo"
                ? "Sample Data"
                : `${telemetry.apiCallsMade}/${telemetry.maxBudgetCalls} API calls`}
            </span>
            {sourceType === "github" && telemetry.cacheHit && (
              <span className="hidden rounded bg-blueprint-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blueprint sm:inline">
                ETag 304
              </span>
            )}
            {sourceType === "github" && telemetry.rawFilesOffloaded > 0 && (
              <span className="hidden font-mono text-[11px] text-ink-muted tabular-nums sm:inline">
                +{telemetry.rawFilesOffloaded} raw
              </span>
            )}
            {sourceType === "github" && telemetry.rateLimitRemaining !== null && (
              <span className="hidden border-l border-rule pl-2 font-mono text-[11px] text-ink-muted tabular-nums md:inline">
                {telemetry.rateLimitRemaining}/{telemetry.rateLimitLimit ?? 60} left
              </span>
            )}
          </div>

          <div className="relative" ref={draftMenuRef}>
            <button
              type="button"
              onClick={() => setDraftMenuOpen((prev) => !prev)}
              aria-expanded={draftMenuOpen}
              aria-haspopup="dialog"
              className="flex items-center gap-1.5 rounded-md border border-rule bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-sheet-muted"
            >
              <DatabaseIcon className="h-3.5 w-3.5 text-blueprint" />
              <span>Drafts ({drafts.length})</span>
              {lastSavedAt && (
                <span className="hidden text-[11px] text-verified md:inline">
                  · Saved
                </span>
              )}
            </button>

            {draftMenuOpen && (
              <div
                role="dialog"
                aria-label="Saved workspace drafts"
                className="fixed inset-x-4 top-16 z-40 rounded-md border border-rule-strong bg-sheet p-2 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1.5 sm:w-80"
              >
                <div className="flex items-center justify-between border-b border-rule px-2 pb-2">
                  <span className="text-xs font-semibold text-ink">
                    Local Browser Drafts
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onResetToSample && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetToSample();
                          setDraftMenuOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-rule bg-paper px-2 py-0.5 text-[11px] font-medium text-ink hover:bg-sheet-muted"
                      >
                        <RotateCcwIcon className="h-3 w-3" />
                        Reset to Sample
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Close drafts menu"
                      onClick={() => setDraftMenuOpen(false)}
                      className="rounded p-1 text-ink-muted hover:bg-sheet-muted hover:text-ink"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {drafts.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-ink-muted">
                    No saved drafts yet. Any repository inspection auto-saves locally to IndexedDB.
                  </p>
                ) : (
                  <ul className="mt-1.5 max-h-64 space-y-1 overflow-y-auto">
                    {drafts.map((d) => {
                      const isCurrent = d.id === activeDraftId;
                      return (
                        <li
                          key={d.id}
                          className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs ${
                            isCurrent ? "bg-blueprint-soft" : "hover:bg-sheet-muted"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDraft(d);
                              setDraftMenuOpen(false);
                            }}
                            className="flex min-w-0 flex-1 flex-col text-left"
                          >
                            <span className="truncate font-medium text-ink">
                              {d.title}
                            </span>
                            <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                              {d.repoMeta.sourceType} ·{" "}
                              {new Date(d.updatedAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete draft ${d.title}`}
                            onClick={() => onDeleteDraft(d.id)}
                            className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-2 flex items-center gap-1.5 border-t border-rule px-2 pt-2 text-[11px] text-ink-muted">
                  <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-verified" />
                  <span>Stored locally in browser IndexedDB for offline resilience.</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
