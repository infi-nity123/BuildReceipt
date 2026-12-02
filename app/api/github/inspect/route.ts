import { NextRequest, NextResponse } from "next/server";
import { isSupportedManifestPath } from "@/lib/parsers";
import type {
  ApiBudgetTelemetry,
  CommitRecord,
  GitHubInspectResponse,
  RepoMetadata,
} from "@/lib/types";

interface CachedEntry {
  etag: string;
  data: unknown;
  cachedAt: number;
}

const etagCache = new Map<string, CachedEntry>();
const MAX_CACHE_ENTRIES = 200;

function setCacheEntry(key: string, entry: CachedEntry): void {
  if (etagCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = etagCache.keys().next().value;
    if (firstKey) etagCache.delete(firstKey);
  }
  etagCache.set(key, entry);
}

function quickHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function parseGitHubRepoInput(
  rawInput: string
): { owner: string; repo: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Handle shorthand "owner/repo"
  if (!trimmed.includes("://") && !trimmed.startsWith("github.com")) {
    const clean = trimmed.replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
    const parts = clean.split("/");
    if (parts.length === 2 && parts[0] && parts[1]) {
      return { owner: parts[0], repo: parts[1] };
    }
  }

  try {
    const normalizedUrl = trimmed.startsWith("github.com")
      ? `https://${trimmed}`
      : trimmed;
    const url = new URL(normalizedUrl);
    if (
      url.hostname !== "github.com" &&
      url.hostname !== "www.github.com"
    ) {
      return null;
    }
    const segments = url.pathname
      .replace(/^\/+|\/+$/g, "")
      .split("/")
      .filter(Boolean);
    if (segments.length < 2) return null;
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/i, "");
    if (!owner || !repo) return null;
    return { owner, repo };
  } catch {
    return null;
  }
}

interface GitHubFetchResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  cacheHit: boolean;
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  rateLimitResetUtc: string | null;
  errorMessage?: string;
}

async function fetchGitHubWithETag<T>(
  url: string,
  token?: string
): Promise<GitHubFetchResult<T>> {
  const scope = token ? `auth:${quickHash(token)}` : "public";
  const cacheKey = `${scope}:${url}`;
  const cached = etagCache.get(cacheKey);

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "BuildReceipt-Hackathon-Provenance/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (cached?.etag) {
    headers["If-None-Match"] = cached.etag;
  }

  const res = await fetch(url, { headers, cache: "no-store" });

  const remainingHeader = res.headers.get("x-ratelimit-remaining");
  const limitHeader = res.headers.get("x-ratelimit-limit");
  const resetHeader = res.headers.get("x-ratelimit-reset");

  const rateLimitRemaining =
    remainingHeader !== null ? Number(remainingHeader) : null;
  const rateLimitLimit = limitHeader !== null ? Number(limitHeader) : null;
  const rateLimitResetUtc =
    resetHeader !== null && !Number.isNaN(Number(resetHeader))
      ? new Date(Number(resetHeader) * 1000).toISOString()
      : null;

  if (res.status === 304 && cached) {
    return {
      ok: true,
      status: 304,
      data: cached.data as T,
      cacheHit: true,
      rateLimitRemaining,
      rateLimitLimit,
      rateLimitResetUtc,
    };
  }

  if (!res.ok) {
    let errorMessage = `GitHub API returned HTTP ${res.status}.`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) {
        errorMessage = errBody.message;
      }
    } catch {
      // ignore json parse failure
    }

    return {
      ok: false,
      status: res.status,
      cacheHit: false,
      rateLimitRemaining,
      rateLimitLimit,
      rateLimitResetUtc,
      errorMessage,
    };
  }

  const data = (await res.json()) as T;
  const etag = res.headers.get("etag");
  if (etag) {
    setCacheEntry(cacheKey, {
      etag,
      data,
      cachedAt: Date.now(),
    });
  }

  return {
    ok: true,
    status: res.status,
    data,
    cacheHit: false,
    rateLimitRemaining,
    rateLimitLimit,
    rateLimitResetUtc,
  };
}

interface GitHubRepoApi {
  name: string;
  full_name: string;
  html_url: string;
  default_branch: string;
  description: string | null;
  pushed_at: string;
  license: { spdx_id?: string | null; name?: string | null } | null;
  owner: { login: string };
}

interface GitHubCommitApi {
  sha: string;
  html_url?: string;
  commit: {
    message: string;
    author: { name?: string; date?: string } | null;
    committer: { name?: string; date?: string } | null;
  };
  author: { login?: string } | null;
}

interface GitHubTreeApi {
  tree?: Array<{
    path?: string;
    type?: string;
    size?: number;
  }>;
  truncated?: boolean;
}

export async function POST(req: NextRequest) {
  let body: { repoUrl?: string; token?: string };
  try {
    body = (await req.json()) as { repoUrl?: string; token?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = parseGitHubRepoInput(body.repoUrl ?? "");
  if (!parsed) {
    return NextResponse.json(
      {
        error:
          'Enter a valid GitHub repository URL or "owner/repo" slug (for example: https://github.com/vercel/next.js).',
      },
      { status: 400 }
    );
  }

  const token = body.token?.trim() || undefined;
  const { owner, repo } = parsed;

  try {
    // Call 1: Repository metadata & default branch
    const repoRes = await fetchGitHubWithETag<GitHubRepoApi>(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      token
    );

    if (!repoRes.ok || !repoRes.data) {
      const isRateLimit =
        repoRes.status === 403 || repoRes.status === 429;
      return NextResponse.json(
        {
          error: isRateLimit
            ? "GitHub unauthenticated API rate limit reached (60 req/hr). Add an optional GitHub PAT, use Local Offline Dropzone, or load a Demo Preset."
            : repoRes.status === 404
            ? `Repository "${owner}/${repo}" was not found or is private.`
            : repoRes.errorMessage ?? "Unable to inspect repository.",
          rateLimitResetUtc: repoRes.rateLimitResetUtc,
        },
        { status: repoRes.status }
      );
    }

    const defaultBranch = repoRes.data.default_branch || "main";

    // Call 2 & Call 3 in parallel: latest 100 commits + recursive git tree
    const [commitsRes, treeRes] = await Promise.all([
      fetchGitHubWithETag<GitHubCommitApi[]>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=100`,
        token
      ),
      fetchGitHubWithETag<GitHubTreeApi>(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
        token
      ),
    ]);

    if (!commitsRes.ok && (commitsRes.status === 403 || commitsRes.status === 429)) {
      return NextResponse.json(
        {
          error:
            "GitHub API rate limit exceeded while fetching commits. Add an optional read-only PAT or switch to Local Dropzone.",
          rateLimitResetUtc: commitsRes.rateLimitResetUtc,
        },
        { status: 429 }
      );
    }

    const rawCommits = Array.isArray(commitsRes.data) ? commitsRes.data : [];
    const commits: CommitRecord[] = rawCommits
      .map((c) => {
        const timestampUtc =
          c.commit?.author?.date ||
          c.commit?.committer?.date ||
          new Date().toISOString();
        const firstLine = (c.commit?.message || "").split("\n")[0]?.trim() || "(no message)";
        return {
          sha: c.sha,
          shortSha: c.sha.slice(0, 7),
          message: firstLine,
          authorName: c.commit?.author?.name || c.author?.login || "Unknown",
          authorLogin: c.author?.login,
          timestampUtc,
          url: c.html_url,
        };
      })
      .filter((c) => Boolean(c.sha));

    const treeItems = Array.isArray(treeRes.data?.tree) ? treeRes.data.tree : [];
    const treePaths = treeItems
      .filter((item) => item.type === "blob" && typeof item.path === "string")
      .map((item) => item.path as string);

    // Offload manifest + .gitignore fetching to raw.githubusercontent.com (0 REST API quota!)
    const candidateManifests = treePaths
      .filter((p) => isSupportedManifestPath(p))
      .sort((a, b) => {
        const depthA = a.split("/").length;
        const depthB = b.split("/").length;
        if (depthA !== depthB) return depthA - depthB;
        return a.localeCompare(b);
      })
      .slice(0, 8);

    const rawFiles: Record<string, string> = {};
    await Promise.all(
      candidateManifests.map(async (filePath) => {
        const encodedPath = filePath
          .split("/")
          .map((seg) => encodeURIComponent(seg))
          .join("/");
        const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(defaultBranch)}/${encodedPath}`;
        try {
          const rawHeaders: Record<string, string> = {
            "User-Agent": "BuildReceipt-Hackathon-Provenance/1.0",
          };
          if (token) rawHeaders.Authorization = `Bearer ${token}`;
          const rawRes = await fetch(rawUrl, {
            headers: rawHeaders,
            cache: "no-store",
          });
          if (rawRes.ok) {
            const text = await rawRes.text();
            if (text.length <= 250_000) {
              rawFiles[filePath] = text;
            }
          }
        } catch {
          // Skip transient raw fetch errors cleanly
        }
      })
    );

    const allCacheHits =
      repoRes.cacheHit &&
      (commitsRes.ok ? commitsRes.cacheHit : true) &&
      (treeRes.ok ? treeRes.cacheHit : true);

    const apiCallsMade =
      (repoRes.cacheHit ? 0 : 1) +
      (commitsRes.cacheHit ? 0 : 1) +
      (treeRes.cacheHit ? 0 : 1);

    const latestRateLimit = treeRes.rateLimitRemaining ?? commitsRes.rateLimitRemaining ?? repoRes.rateLimitRemaining;
    const latestLimitTotal = treeRes.rateLimitLimit ?? commitsRes.rateLimitLimit ?? repoRes.rateLimitLimit;
    const latestReset = treeRes.rateLimitResetUtc ?? commitsRes.rateLimitResetUtc ?? repoRes.rateLimitResetUtc;

    const repoMeta: RepoMetadata = {
      sourceType: "github",
      owner: repoRes.data.owner?.login ?? owner,
      name: repoRes.data.name ?? repo,
      fullName: repoRes.data.full_name ?? `${owner}/${repo}`,
      htmlUrl: repoRes.data.html_url ?? `https://github.com/${owner}/${repo}`,
      defaultBranch,
      description: repoRes.data.description ?? "",
      license:
        repoRes.data.license?.spdx_id && repoRes.data.license.spdx_id !== "NOASSERTION"
          ? repoRes.data.license.spdx_id
          : repoRes.data.license?.name ?? null,
      pushedAt: repoRes.data.pushed_at ?? new Date().toISOString(),
      totalFilesScanned: treePaths.length,
    };

    const telemetry: ApiBudgetTelemetry = {
      apiCallsMade,
      maxBudgetCalls: 3,
      cacheHit: allCacheHits,
      rawFilesOffloaded: Object.keys(rawFiles).length,
      rateLimitRemaining: latestRateLimit,
      rateLimitLimit: latestLimitTotal,
      rateLimitResetUtc: latestReset,
    };

    const payload: GitHubInspectResponse = {
      repoMeta,
      commits,
      treePaths,
      rawFiles,
      telemetry,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error inspecting repository.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
