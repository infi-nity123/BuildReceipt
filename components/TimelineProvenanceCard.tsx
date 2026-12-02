"use client";

import React, { useMemo, useState } from "react";
import type { TimelineAnalysis } from "@/lib/timeline";
import type { CommitClassification } from "@/lib/types";
import { ClockIcon, GitBranchIcon, SearchIcon, XIcon } from "./Icons";

interface TimelineProvenanceCardProps {
  timeline: TimelineAnalysis;
  repoFullName: string;
}

type FilterOption = "all" | CommitClassification;

export function TimelineProvenanceCard({
  timeline,
  repoFullName,
}: TimelineProvenanceCardProps) {
  const [filter, setFilter] = useState<FilterOption>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredBucketIndex, setHoveredBucketIndex] = useState<number | null>(
    null
  );

  const filteredCommits = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return timeline.classifiedCommits.filter((commit) => {
      if (filter !== "all" && commit.classification !== filter) {
        return false;
      }
      if (!query) return true;
      return (
        commit.message.toLowerCase().includes(query) ||
        commit.shortSha.toLowerCase().includes(query) ||
        commit.sha.toLowerCase().includes(query) ||
        commit.authorName.toLowerCase().includes(query) ||
        (commit.authorLogin?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [timeline.classifiedCommits, filter, searchQuery]);

  const maxBucketTotal = Math.max(
    1,
    ...timeline.buckets.map((b) => b.total)
  );

  const activeBucket =
    hoveredBucketIndex !== null
      ? timeline.buckets[hoveredBucketIndex] ?? null
      : null;

  const statusBadge = (classification: CommitClassification) => {
    if (classification === "in-window") {
      return (
        <span className="inline-flex items-center rounded bg-verified-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-verified">
          IN WINDOW
        </span>
      );
    }
    if (classification === "pre-existing") {
      return (
        <span className="inline-flex items-center rounded bg-caution-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-caution">
          PRE-EXISTING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded bg-danger-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-danger">
        POST-WINDOW
      </span>
    );
  };

  return (
    <section
      aria-labelledby="timeline-provenance-heading"
      className="surface-panel overflow-hidden rounded-lg"
    >
      {/* Header Band */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <GitBranchIcon className="h-4 w-4 text-blueprint" />
          <h2
            id="timeline-provenance-heading"
            className="text-sm font-semibold text-ink"
          >
            Commit Timeline &amp; Window Provenance
          </h2>
        </div>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {timeline.totalCommits} commit{timeline.totalCommits === 1 ? "" : "s"} ·{" "}
          {timeline.contributors.length} contributor
          {timeline.contributors.length === 1 ? "" : "s"}
        </span>
      </div>

      {timeline.totalCommits === 0 ? (
        <div
          role="status"
          className="border-t border-rule bg-paper/50 px-4 py-8 text-center sm:px-5"
        >
          <ClockIcon className="mx-auto h-5 w-5 text-ink-muted" />
          <p className="mt-2 text-xs font-medium text-ink">
            No commit history loaded for {repoFullName}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[11px] text-ink-muted">
            Inspect a public GitHub repository or paste local{" "}
            <code className="rounded bg-sheet-muted px-1 py-0.5">git log</code>{" "}
            output in the Local Files tab to classify pre-existing vs. in-window commits.
          </p>
        </div>
      ) : (
        <>
          {/* Flush Summary Metrics Strip */}
          <div className="grid grid-cols-1 divide-y divide-rule border-y border-rule bg-paper/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex items-center justify-between gap-2 px-4 py-2 sm:block sm:px-5 sm:py-2.5">
              <div className="text-[11px] font-medium text-ink-muted">
                In-Window Build
              </div>
              <div className="flex items-baseline gap-1.5 tabular-nums sm:mt-0.5">
                <span className="font-mono text-base font-bold text-verified sm:text-lg">
                  {timeline.inWindowCount}
                </span>
                <span className="font-mono text-xs text-verified">
                  ({timeline.inWindowPercent}%)
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-2 sm:block sm:px-5 sm:py-2.5">
              <div className="text-[11px] font-medium text-ink-muted">
                Pre-Existing
              </div>
              <div className="flex items-baseline gap-1.5 tabular-nums sm:mt-0.5">
                <span className="font-mono text-base font-bold text-caution sm:text-lg">
                  {timeline.preExistingCount}
                </span>
                <span className="font-mono text-xs text-caution">
                  ({timeline.preExistingPercent}%)
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-2 sm:block sm:px-5 sm:py-2.5">
              <div className="text-[11px] font-medium text-ink-muted">
                Post-Window
              </div>
              <div className="flex items-baseline gap-1.5 tabular-nums sm:mt-0.5">
                <span className="font-mono text-base font-bold text-danger sm:text-lg">
                  {timeline.postWindowCount}
                </span>
                <span className="font-mono text-xs text-danger">
                  ({timeline.postWindowPercent}%)
                </span>
              </div>
            </div>
          </div>

          {/* Segmented Ratio Bar + Interactive 12-Bucket Activity Histogram */}
          <div className="border-b border-rule px-4 py-3.5 sm:px-5">
            <div
              aria-label="Commit classification proportion bar"
              className="flex h-2 w-full overflow-hidden rounded-full bg-sheet-muted"
            >
              {timeline.inWindowPercent > 0 && (
                <div
                  style={{ width: `${timeline.inWindowPercent}%` }}
                  className="bg-verified"
                  title={`In-window: ${timeline.inWindowPercent}%`}
                />
              )}
              {timeline.preExistingPercent > 0 && (
                <div
                  style={{ width: `${timeline.preExistingPercent}%` }}
                  className="bg-caution"
                  title={`Pre-existing: ${timeline.preExistingPercent}%`}
                />
              )}
              {timeline.postWindowPercent > 0 && (
                <div
                  style={{ width: `${timeline.postWindowPercent}%` }}
                  className="bg-danger"
                  title={`Post-window: ${timeline.postWindowPercent}%`}
                />
              )}
            </div>

            <div className="mt-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-ink-muted">
                  Commit Activity Across Window
                </span>
                <span className="font-mono text-ink-muted tabular-nums">
                  {activeBucket ? (
                    <span className="text-ink">
                      {activeBucket.label}:{" "}
                      <strong className="text-verified">
                        {activeBucket.inWindow} in-window
                      </strong>
                      {activeBucket.preExisting > 0 && (
                        <>
                          ,{" "}
                          <strong className="text-caution">
                            {activeBucket.preExisting} pre-existing
                          </strong>
                        </>
                      )}
                      {activeBucket.postWindow > 0 && (
                        <>
                          ,{" "}
                          <strong className="text-danger">
                            {activeBucket.postWindow} post-window
                          </strong>
                        </>
                      )}
                    </span>
                  ) : (
                    "Tap, hover, or focus a bucket to inspect breakdown (12 intervals)"
                  )}
                </span>
              </div>

              <div
                className="flex h-16 items-end gap-1"
                onMouseLeave={() => setHoveredBucketIndex(null)}
              >
                {timeline.buckets.map((bucket) => {
                  const heightPct = Math.round(
                    (bucket.total / maxBucketTotal) * 100
                  );
                  const dominantColor =
                    bucket.postWindow > 0 && bucket.inWindow === 0
                      ? "bg-danger"
                      : bucket.preExisting > 0 && bucket.inWindow === 0
                      ? "bg-caution"
                      : "bg-verified";
                  const isFocused = hoveredBucketIndex === bucket.index;

                  return (
                    <button
                      key={bucket.index}
                      type="button"
                      onClick={() =>
                        setHoveredBucketIndex((prev) =>
                          prev === bucket.index ? null : bucket.index
                        )
                      }
                      onMouseEnter={() => setHoveredBucketIndex(bucket.index)}
                      onFocus={() => setHoveredBucketIndex(bucket.index)}
                      onBlur={() => setHoveredBucketIndex(null)}
                      aria-label={`${bucket.label}: ${bucket.inWindow} in-window, ${bucket.preExisting} pre-existing, ${bucket.postWindow} post-window commits`}
                      className={`flex h-full flex-1 flex-col items-center justify-end rounded-xs px-0.5 transition-colors duration-150 ${
                        isFocused ? "bg-blueprint-soft" : "hover:bg-sheet-muted/60"
                      }`}
                    >
                      <span
                        style={{
                          height:
                            bucket.total > 0
                              ? `${Math.max(12, heightPct)}%`
                              : "3px",
                        }}
                        className={`block w-full rounded-t-xs transition-all duration-150 ${
                          bucket.total > 0 ? dominantColor : "bg-rule"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[10px] text-ink-muted tabular-nums">
                <span>{timeline.buckets[0]?.label}</span>
                <span>{timeline.buckets[5]?.label}</span>
                <span>{timeline.buckets[11]?.label}</span>
              </div>
            </div>
          </div>

          {/* Flush Boundary Commits Bar */}
          <div className="grid grid-cols-1 divide-y divide-rule border-b border-rule bg-paper/40 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="min-w-0 px-4 py-2.5 text-xs sm:px-5">
              <div className="text-[11px] font-medium text-ink-muted">
                First In-Window Commit
              </div>
              {timeline.earliestInWindowCommit ? (
                <div className="mt-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <code className="shrink-0 rounded bg-sheet-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      {timeline.earliestInWindowCommit.shortSha}
                    </code>
                    <span className="truncate font-medium text-ink">
                      {timeline.earliestInWindowCommit.message}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-ink-muted tabular-nums">
                    {timeline.earliestInWindowCommit.localFormattedTime}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-ink-muted">
                  No commits within selected window.
                </p>
              )}
            </div>

            <div className="min-w-0 px-4 py-2.5 text-xs sm:px-5">
              <div className="text-[11px] font-medium text-ink-muted">
                Latest In-Window Commit
              </div>
              {timeline.latestInWindowCommit ? (
                <div className="mt-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <code className="shrink-0 rounded bg-sheet-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      {timeline.latestInWindowCommit.shortSha}
                    </code>
                    <span className="truncate font-medium text-ink">
                      {timeline.latestInWindowCommit.message}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-ink-muted tabular-nums">
                    {timeline.latestInWindowCommit.localFormattedTime}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-ink-muted">
                  No commits within selected window.
                </p>
              )}
            </div>
          </div>

          {/* Search, Classification Filter & Commit Ledger Table */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: "all", label: `All (${timeline.totalCommits})` },
                    {
                      id: "in-window",
                      label: `In-Window (${timeline.inWindowCount})`,
                    },
                    {
                      id: "pre-existing",
                      label: `Pre-Existing (${timeline.preExistingCount})`,
                    },
                    {
                      id: "post-window",
                      label: `Post-Window (${timeline.postWindowCount})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                      filter === item.id
                        ? "bg-ink text-sheet"
                        : "border border-rule bg-paper text-ink-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <label htmlFor="commit-search-input" className="sr-only">
                  Filter commits by message, SHA, or author
                </label>
                <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  id="commit-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SHA, message, author..."
                  className="w-full rounded-md border border-rule bg-sheet py-1 pl-8 pr-7 text-xs text-ink placeholder:text-ink-muted focus:border-blueprint focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear commit search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {filteredCommits.length === 0 ? (
              <div
                role="status"
                className="bg-paper/40 px-4 py-6 text-center text-xs text-ink-muted"
              >
                No commits match the current filter criteria.
              </div>
            ) : (
              <div className="max-h-64 overflow-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 border-b border-rule bg-sheet-muted text-[11px] text-ink-muted">
                    <tr>
                      <th className="px-4 py-2 font-medium sm:px-5">SHA</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Message</th>
                      <th className="hidden px-3 py-2 font-medium sm:table-cell">
                        Author
                      </th>
                      <th className="px-4 py-2 font-medium sm:px-5">
                        Event Time
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule bg-sheet">
                    {filteredCommits.map((c) => (
                      <tr key={c.sha} className="hover:bg-paper/70">
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-ink tabular-nums sm:px-5">
                          {c.url ? (
                            <a
                              href={c.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blueprint hover:underline"
                            >
                              {c.shortSha}
                            </a>
                          ) : (
                            c.shortSha
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {statusBadge(c.classification)}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2 text-ink sm:max-w-[240px]">
                          {c.message}
                        </td>
                        <td className="hidden px-3 py-2 text-ink-muted sm:table-cell">
                          {c.authorName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-ink-muted tabular-nums sm:px-5">
                          {c.localFormattedTime}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
