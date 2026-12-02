import type {
  ClassifiedCommit,
  CommitClassification,
  CommitRecord,
  HackathonWindow,
} from "./types";

export const SUPPORTED_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Chicago", label: "America/Chicago (CT)" },
  { value: "America/Denver", label: "America/Denver (MT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
  { value: "America/Toronto", label: "America/Toronto (ET)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (CET/CEST)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST/AEDT)" },
];

export interface HackathonWindowPreset {
  id: string;
  label: string;
  hours?: number;
  fixedWindow?: HackathonWindow;
}

export const HACKATHON_WINDOW_PRESETS: HackathonWindowPreset[] = [
  {
    id: "launchpad-hacks-2026",
    label: "LaunchPad Hacks 2026",
    fixedWindow: {
      presetName: "LaunchPad Hacks 2026",
      startLocal: "2026-10-16T00:00",
      endLocal: "2026-12-04T17:00",
      timezone: "America/New_York",
    },
  },
  { id: "sprint-36h", label: "36h Build Sprint", hours: 36 },
  { id: "weekend-48h", label: "48h Weekend Sprint", hours: 48 },
  { id: "overnight-24h", label: "24h Sprint", hours: 24 },
  { id: "week-7d", label: "7-Day Release Cycle", hours: 168 },
];

function getTimeZoneWallClockAsUtcMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(utcMs));
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  let hour = Number(map.hour);
  if (hour === 24) hour = 0;
  const minute = Number(map.minute);
  const second = Number(map.second);

  return Date.UTC(year, month - 1, day, hour, minute, second, 0);
}

/**
 * Converts a local wall-clock string ("YYYY-MM-DDTHH:mm") in the given IANA timezone
 * into a UTC epoch timestamp in milliseconds, handling DST offsets via two-pass resolution.
 */
export function zonedLocalToUtcMs(localDateTimeStr: string, timeZone: string): number {
  const match = localDateTimeStr
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);

  if (!match) {
    const fallback = Date.parse(localDateTimeStr);
    return Number.isNaN(fallback) ? Date.now() : fallback;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? "0");

  const targetWallMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);

  if (timeZone === "UTC") {
    return targetWallMs;
  }

  try {
    // Pass 1
    const wallAtGuess1 = getTimeZoneWallClockAsUtcMs(targetWallMs, timeZone);
    const utcPass1 = targetWallMs - (wallAtGuess1 - targetWallMs);

    // Pass 2 (refines across DST boundaries)
    const wallAtGuess2 = getTimeZoneWallClockAsUtcMs(utcPass1, timeZone);
    return utcPass1 - (wallAtGuess2 - targetWallMs);
  } catch {
    return targetWallMs;
  }
}

export function utcMsToZonedLocalInput(utcMs: number, timeZone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date(utcMs));
    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value;
    }
    const hour = map.hour === "24" ? "00" : map.hour;
    return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
  } catch {
    return new Date(utcMs).toISOString().slice(0, 16);
  }
}

export function formatUtcInTimezone(utcIso: string, timeZone: string): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return utcIso;

  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

export interface TimelineBucket {
  index: number;
  label: string;
  inWindow: number;
  preExisting: number;
  postWindow: number;
  total: number;
}

export interface TimelineAnalysis {
  startUtcMs: number;
  endUtcMs: number;
  startUtcIso: string;
  endUtcIso: string;
  classifiedCommits: ClassifiedCommit[];
  inWindowCount: number;
  preExistingCount: number;
  postWindowCount: number;
  totalCommits: number;
  inWindowPercent: number;
  preExistingPercent: number;
  postWindowPercent: number;
  contributors: string[];
  earliestInWindowCommit: ClassifiedCommit | null;
  latestInWindowCommit: ClassifiedCommit | null;
  buckets: TimelineBucket[];
}

export function classifyCommits(
  commits: CommitRecord[],
  window: HackathonWindow
): TimelineAnalysis {
  const startUtcMs = zonedLocalToUtcMs(window.startLocal, window.timezone);
  const endUtcMs = zonedLocalToUtcMs(window.endLocal, window.timezone);

  const normalizedStart = Math.min(startUtcMs, endUtcMs);
  const normalizedEnd = Math.max(startUtcMs, endUtcMs);

  let inWindowCount = 0;
  let preExistingCount = 0;
  let postWindowCount = 0;
  const contributorSet = new Set<string>();

  const classifiedCommits: ClassifiedCommit[] = commits
    .map((commit) => {
      const ts = Date.parse(commit.timestampUtc);
      const validMs = Number.isNaN(ts) ? 0 : ts;

      let classification: CommitClassification;
      if (validMs < normalizedStart) {
        classification = "pre-existing";
        preExistingCount += 1;
      } else if (validMs > normalizedEnd) {
        classification = "post-window";
        postWindowCount += 1;
      } else {
        classification = "in-window";
        inWindowCount += 1;
      }

      if (commit.authorName) {
        contributorSet.add(
          commit.authorLogin
            ? `${commit.authorName} (@${commit.authorLogin})`
            : commit.authorName
        );
      }

      return {
        ...commit,
        timestampMs: validMs,
        classification,
        localFormattedTime: formatUtcInTimezone(commit.timestampUtc, window.timezone),
      };
    })
    .sort((a, b) => b.timestampMs - a.timestampMs);

  const inWindowOnly = classifiedCommits
    .filter((c) => c.classification === "in-window")
    .sort((a, b) => a.timestampMs - b.timestampMs);

  const totalCommits = classifiedCommits.length;
  const pct = (count: number) =>
    totalCommits === 0 ? 0 : Math.round((count / totalCommits) * 100);

  // Build 12-bucket activity chart spanning the hackathon window (with pre/post overflow)
  const bucketCount = 12;
  const spanMs = Math.max(normalizedEnd - normalizedStart, 60 * 60 * 1000);
  const stepMs = spanMs / bucketCount;

  const buckets: TimelineBucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const bucketStart = normalizedStart + i * stepMs;
    const d = new Date(bucketStart);
    let label = "";
    try {
      label = new Intl.DateTimeFormat("en-US", {
        timeZone: window.timezone,
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        hour12: false,
      }).format(d);
    } catch {
      label = d.toISOString().slice(5, 13);
    }
    return {
      index: i,
      label,
      inWindow: 0,
      preExisting: 0,
      postWindow: 0,
      total: 0,
    };
  });

  for (const commit of classifiedCommits) {
    if (commit.classification === "pre-existing") {
      buckets[0].preExisting += 1;
      buckets[0].total += 1;
    } else if (commit.classification === "post-window") {
      buckets[bucketCount - 1].postWindow += 1;
      buckets[bucketCount - 1].total += 1;
    } else {
      const idx = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor((commit.timestampMs - normalizedStart) / stepMs))
      );
      buckets[idx].inWindow += 1;
      buckets[idx].total += 1;
    }
  }

  return {
    startUtcMs: normalizedStart,
    endUtcMs: normalizedEnd,
    startUtcIso: new Date(normalizedStart).toISOString(),
    endUtcIso: new Date(normalizedEnd).toISOString(),
    classifiedCommits,
    inWindowCount,
    preExistingCount,
    postWindowCount,
    totalCommits,
    inWindowPercent: pct(inWindowCount),
    preExistingPercent: pct(preExistingCount),
    postWindowPercent: pct(postWindowCount),
    contributors: Array.from(contributorSet),
    earliestInWindowCommit: inWindowOnly[0] ?? null,
    latestInWindowCommit: inWindowOnly[inWindowOnly.length - 1] ?? null,
    buckets,
  };
}
