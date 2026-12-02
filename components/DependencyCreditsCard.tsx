"use client";

import React, { useMemo, useState } from "react";
import type {
  DependencyCategory,
  DependencyEcosystem,
  DependencyItem,
} from "@/lib/types";
import { PackageIcon, PlusIcon, SearchIcon, XIcon } from "./Icons";

interface DependencyCreditsCardProps {
  dependencies: DependencyItem[];
  onToggleItem: (id: string) => void;
  onSetDevIncluded: (included: boolean) => void;
  onAddCustomDependency: (name: string, version: string, sourceFile: string) => void;
}

const CATEGORY_LABELS: Record<DependencyCategory, string> = {
  "ai-sdk": "AI SDK",
  framework: "Framework",
  library: "Library",
  tooling: "Tooling",
};

const CATEGORY_STYLES: Record<DependencyCategory, string> = {
  "ai-sdk": "bg-blueprint-soft text-blueprint",
  framework: "bg-verified-soft text-verified",
  library: "bg-sheet-muted text-ink",
  tooling: "bg-paper text-ink-muted border border-rule",
};

export function DependencyCreditsCard({
  dependencies,
  onToggleItem,
  onSetDevIncluded,
  onAddCustomDependency,
}: DependencyCreditsCardProps) {
  const [ecosystemFilter, setEcosystemFilter] = useState<
    "all" | DependencyEcosystem
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | DependencyCategory
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customVersion, setCustomVersion] = useState("external-api");

  const ecosystemsPresent = Array.from(
    new Set(dependencies.map((d) => d.ecosystem))
  );

  const visibleDependencies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return dependencies.filter((dep) => {
      if (ecosystemFilter !== "all" && dep.ecosystem !== ecosystemFilter) {
        return false;
      }
      if (categoryFilter !== "all" && dep.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return (
        dep.name.toLowerCase().includes(query) ||
        dep.ecosystem.toLowerCase().includes(query) ||
        dep.sourceFile.toLowerCase().includes(query) ||
        (dep.detectedAiTool?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [dependencies, ecosystemFilter, categoryFilter, searchQuery]);

  const includedCount = dependencies.filter((d) => d.includeInReceipt).length;
  const aiSdkCount = dependencies.filter((d) => d.category === "ai-sdk").length;
  const hasDevDeps = dependencies.some((d) => d.isDev);
  const allDevIncluded =
    hasDevDeps &&
    dependencies.filter((d) => d.isDev).every((d) => d.includeInReceipt);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomDependency(
      customName.trim(),
      customVersion.trim() || "*",
      "manual-credit"
    );
    setCustomName("");
    setCustomVersion("external-api");
    setShowCustomForm(false);
  };

  return (
    <section
      aria-labelledby="dependency-credits-heading"
      className="surface-panel overflow-hidden rounded-lg"
    >
      {/* Header Band */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <PackageIcon className="h-4 w-4 text-blueprint" />
          <h2
            id="dependency-credits-heading"
            className="text-sm font-semibold text-ink"
          >
            Dependency &amp; Package Attributions
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiSdkCount > 0 && (
            <span className="rounded bg-blueprint-soft px-2 py-0.5 font-mono text-[11px] font-medium text-blueprint">
              {aiSdkCount} AI SDK{aiSdkCount === 1 ? "" : "s"} detected
            </span>
          )}
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {includedCount}/{dependencies.length} credited
          </span>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="space-y-2.5 border-t border-rule bg-paper/45 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setEcosystemFilter("all")}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 ${
                ecosystemFilter === "all"
                  ? "bg-ink text-sheet"
                  : "border border-rule bg-sheet text-ink-muted hover:text-ink"
              }`}
            >
              All ({dependencies.length})
            </button>
            {ecosystemsPresent.map((eco) => {
              const count = dependencies.filter(
                (d) => d.ecosystem === eco
              ).length;
              return (
                <button
                  key={eco}
                  type="button"
                  onClick={() => setEcosystemFilter(eco)}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-150 ${
                    ecosystemFilter === eco
                      ? "bg-ink text-sheet"
                      : "border border-rule bg-sheet text-ink-muted hover:text-ink"
                  }`}
                >
                  {eco} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasDevDeps && (
              <button
                type="button"
                onClick={() => onSetDevIncluded(!allDevIncluded)}
                className="rounded border border-rule bg-sheet px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:text-ink"
              >
                {allDevIncluded ? "Exclude devDeps" : "Include all devDeps"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded border border-blueprint/40 bg-blueprint-soft px-2.5 py-1 text-[11px] font-semibold text-blueprint hover:bg-blueprint/15"
            >
              <PlusIcon className="h-3 w-3" />
              Add Credit
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[11px] font-medium text-ink-muted">
              Category:
            </span>
            {(
              [
                { id: "all", label: "All" },
                { id: "ai-sdk", label: "AI SDK" },
                { id: "framework", label: "Framework" },
                { id: "library", label: "Library" },
                { id: "tooling", label: "Tooling" },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                  categoryFilter === cat.id
                    ? "bg-blueprint text-white"
                    : "border border-rule bg-sheet text-ink-muted hover:text-ink"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <label htmlFor="dep-search-input" className="sr-only">
              Search packages by name, ecosystem, or manifest path
            </label>
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              id="dep-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter package or manifest..."
              className="w-full rounded-md border border-rule bg-sheet py-1 pl-8 pr-7 text-xs text-ink placeholder:text-ink-muted focus:border-blueprint focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear dependency search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Add Custom Credit Form */}
      {showCustomForm && (
        <form
          onSubmit={handleAddCustom}
          className="grid gap-2 border-t border-rule bg-blueprint-soft/35 px-4 py-3 sm:grid-cols-4 sm:px-5"
        >
          <div className="sm:col-span-2">
            <label
              htmlFor="custom-dep-name"
              className="block text-[11px] font-medium text-ink-muted"
            >
              Library, API, or Dataset Name
            </label>
            <input
              id="custom-dep-name"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g. OpenStreetMap Nominatim API"
              className="mt-0.5 w-full rounded border border-rule bg-sheet px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="custom-dep-version"
              className="block text-[11px] font-medium text-ink-muted"
            >
              Version / Tier
            </label>
            <input
              id="custom-dep-version"
              type="text"
              value={customVersion}
              onChange={(e) => setCustomVersion(e.target.value)}
              className="mt-0.5 w-full rounded border border-rule bg-sheet px-2.5 py-1.5 font-mono text-xs text-ink"
            />
          </div>
          <div className="flex items-end gap-1.5">
            <button
              type="submit"
              className="w-full rounded bg-blueprint px-3 py-1.5 text-xs font-semibold text-white hover:bg-blueprint/90"
            >
              Add Credit
            </button>
          </div>
        </form>
      )}

      {/* High-Density Interactive Dependency Ledger */}
      {dependencies.length === 0 ? (
        <div
          role="status"
          className="border-t border-rule bg-paper/40 px-4 py-6 text-center text-xs text-ink-muted sm:px-5"
        >
          No manifest dependencies parsed yet. Inspect a repository with{" "}
          <code>package.json</code>, <code>requirements.txt</code>,{" "}
          <code>pyproject.toml</code>, <code>Cargo.toml</code>, or{" "}
          <code>go.mod</code>, or add a custom credit above.
        </div>
      ) : visibleDependencies.length === 0 ? (
        <div
          role="status"
          className="border-t border-rule bg-paper/40 px-4 py-6 text-center text-xs text-ink-muted sm:px-5"
        >
          No packages match the current filter.
        </div>
      ) : (
        <ul className="max-h-72 divide-y divide-rule overflow-y-auto border-t border-rule">
          {visibleDependencies.map((dep) => (
            <li
              key={dep.id}
              className={`transition-colors duration-150 ${
                dep.includeInReceipt
                  ? "bg-sheet hover:bg-paper/60"
                  : "bg-paper/40 opacity-60 hover:opacity-85"
              }`}
            >
              <label
                htmlFor={`dep-check-${dep.id}`}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <input
                    id={`dep-check-${dep.id}`}
                    type="checkbox"
                    checked={dep.includeInReceipt}
                    onChange={() => onToggleItem(dep.id)}
                    className="h-3.5 w-3.5 shrink-0 rounded border-rule-strong accent-blueprint"
                  />
                  <span className="truncate font-mono text-xs font-semibold text-ink">
                    {dep.name}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {dep.version}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {dep.detectedAiTool && (
                    <span className="rounded bg-blueprint-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blueprint">
                      {dep.detectedAiTool}
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      CATEGORY_STYLES[dep.category]
                    }`}
                  >
                    {CATEGORY_LABELS[dep.category]}
                  </span>
                  {dep.isDev && (
                    <span className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                      dev
                    </span>
                  )}
                  <span className="rounded bg-sheet-muted px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                    {dep.ecosystem} · {dep.sourceFile}
                  </span>
                </div>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
