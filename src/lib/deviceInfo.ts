/**
 * Device detection — turns the browser's user-agent (plus User-Agent Client
 * Hints when the browser offers them) into a friendly label such as
 * "Chrome on Windows" or "Chrome on Android".
 *
 * Everything here is local and passive: no location tracking and no
 * fingerprinting beyond what the browser already sends to every website.
 */

export type DeviceType = "desktop" | "mobile" | "tablet";

export interface DetectedDevice {
  /** Friendly label shown in the Devices list, e.g. "Chrome on Windows". */
  label: string;
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  deviceType: DeviceType;
  /** Phone/tablet model when the browser exposes it (Android Client Hints). */
  model: string;
  screen: string;
  timezone: string;
  userAgent: string;
}

/** Extra hints the browser can provide (User-Agent Client Hints + DOM). */
export interface DeviceHints {
  platformVersion?: string;
  model?: string;
  mobile?: boolean;
  maxTouchPoints?: number;
  screen?: string;
  timezone?: string;
}

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

function major(version: string): string {
  return version.split(".")[0] ?? "";
}

const IN_APP_BROWSERS: Array<[RegExp, string]> = [
  [/WhatsApp\/([\d.]+)/i, "WhatsApp"],
  [/Instagram[ /]([\d.]+)/i, "Instagram"],
  [/FBAN\/[^;]+;\s*FBAV\/([\d.]+)/i, "Facebook"],
  [/MessengerForiOS|Orca-Android/i, "Messenger"],
  [/\bLine\/([\d.]+)/i, "LINE"],
  [/musical_ly|TikTok|BytedanceWebview/i, "TikTok"],
  [/\bGSA\/([\d.]+)/, "Google"],
];

const KNOWN_BROWSERS: Array<[RegExp, string]> = [
  [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Microsoft Edge"],
  [/OPR\/([\d.]+)/, "Opera"],
  [/OPiOS\/([\d.]+)/, "Opera"],
  [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"],
  [/FxiOS\/([\d.]+)/, "Firefox"],
  [/Firefox\/([\d.]+)/, "Firefox"],
  [/CriOS\/([\d.]+)/, "Chrome"],
  [/Chromium\/([\d.]+)/, "Chromium"],
  [/Chrome\/([\d.]+)/, "Chrome"],
  [/Version\/([\d.]+).*Safari\//, "Safari"],
];

function detectBrowser(userAgent: string, android: boolean): { name: string; version: string } {
  for (const [re, name] of IN_APP_BROWSERS) {
    const m = userAgent.match(re);
    if (m) return { name, version: major(m[1] ?? "") };
  }
  // Android WebView (apps that embed a browser) is flagged with "; wv)"
  if (android && /;\s*wv\)/.test(userAgent)) {
    return { name: "WebView", version: major(userAgent.match(/Chrome\/([\d.]+)/)?.[1] ?? "") };
  }
  for (const [re, name] of KNOWN_BROWSERS) {
    const m = userAgent.match(re);
    if (m) return { name, version: major(m[1] ?? "") };
  }
  return { name: "Browser", version: "" };
}

function detectOS(userAgent: string, platformVersion?: string): { os: string; osVersion: string } {
  let m: RegExpMatchArray | null;

  // Windows — "Windows NT 10.0" is both Windows 10 and 11; Client Hints tell them apart
  if ((m = userAgent.match(/Windows NT ([\d.]+)/))) {
    if (platformVersion) {
      const v = parseInt(platformVersion, 10);
      if (!Number.isNaN(v)) {
        if (v >= 13) return { os: "Windows", osVersion: "11" };
        if (v >= 1) return { os: "Windows", osVersion: "10" };
      }
    }
    const legacy: Record<string, string> = { "6.1": "7", "6.2": "8", "6.3": "8.1" };
    return { os: "Windows", osVersion: legacy[m[1]] ?? "" };
  }

  // Android — the UA version is frozen ("10"), Client Hints carry the real one
  if ((m = userAgent.match(/Android ([\d.]+)/))) {
    const real = platformVersion ? major(platformVersion) : "";
    return { os: "Android", osVersion: real || m[1] };
  }

  if (/iPad/.test(userAgent)) {
    const v = userAgent.match(/OS ([\d_]+)/);
    return { os: "iPadOS", osVersion: v ? v[1].replace(/_/g, ".") : "" };
  }
  if (/iPhone|iPod/.test(userAgent)) {
    const v = userAgent.match(/OS ([\d_]+)/);
    return { os: "iOS", osVersion: v ? v[1].replace(/_/g, ".") : "" };
  }

  if (/CrOS/.test(userAgent)) return { os: "ChromeOS", osVersion: "" };

  if (/Mac OS X/.test(userAgent)) {
    // Modern macOS freezes the UA at "10_15_7"; only Client Hints know the real version
    return { os: "macOS", osVersion: platformVersion ? major(platformVersion) : "" };
  }

  if (/Linux/.test(userAgent)) return { os: "Linux", osVersion: "" };

  return { os: "Unknown", osVersion: "" };
}

function detectDeviceType(userAgent: string, os: string, hints: DeviceHints): DeviceType {
  if (os === "iPadOS") return "tablet";
  if (os === "Android") {
    if (hints.mobile === true) return "mobile";
    if (hints.mobile === false) return "tablet";
    return /Mobile/.test(userAgent) ? "mobile" : "tablet";
  }
  if (os === "iOS") return "mobile";
  if (/Mobile|Windows Phone/.test(userAgent)) return "mobile";
  return "desktop";
}

function detectModel(userAgent: string, hints: DeviceHints): string {
  if (hints.model) return hints.model;
  const m = userAgent.match(/Android [\d.]+;\s*([^;)]+?)(?:\s+Build\/[^;)]*)?\)/);
  if (!m) return "";
  const model = m[1].trim();
  // Ignore the reduced/placeholder UA values browsers send for privacy
  if (!model || ["K", "wv", "Mobile", "Linux", "U"].includes(model)) return "";
  if (/^[a-z]{2}(-[a-z]{2})?$/i.test(model)) return ""; // just a language tag
  return model;
}

/* ------------------------------------------------------------------ */
/*  Public API                                                         */
/* ------------------------------------------------------------------ */

/** Pure builder — takes the UA string (+ optional hints) and returns the device info. */
export function buildDeviceInfo(userAgent: string, hints: DeviceHints = {}): DetectedDevice {
  let { os, osVersion } = detectOS(userAgent, hints.platformVersion);

  // iPadOS 13+ Safari sends a desktop "Macintosh" user-agent; touch support gives it away
  if (os === "macOS" && (hints.maxTouchPoints ?? 0) > 1) {
    os = "iPadOS";
    osVersion = "";
  }

  const browser = detectBrowser(userAgent, os === "Android");
  const deviceType: DeviceType = os === "iPadOS" ? "tablet" : detectDeviceType(userAgent, os, hints);

  return {
    label: `${browser.name} on ${os}`,
    browser: browser.name,
    browserVersion: browser.version,
    os,
    osVersion,
    deviceType,
    model: detectModel(userAgent, hints),
    screen: hints.screen ?? "",
    timezone: hints.timezone ?? "",
    userAgent,
  };
}

/** One-line technical details under the label, e.g. "Android 14 · SM-S918B · Phone · 412×915 · Asia/Bangkok". */
export function deviceDetails(
  d: Pick<DetectedDevice, "os" | "osVersion" | "model" | "deviceType" | "screen" | "timezone">,
): string {
  const parts: string[] = [];
  if (d.os) parts.push(d.osVersion ? `${d.os} ${d.osVersion}` : d.os);
  if (d.model) parts.push(d.model);
  parts.push(d.deviceType === "mobile" ? "Phone" : d.deviceType === "tablet" ? "Tablet" : "Desktop");
  if (d.screen) parts.push(d.screen);
  if (d.timezone) parts.push(d.timezone);
  return parts.join(" · ");
}

interface UADataLike {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (
    hints: string[],
  ) => Promise<{ platform?: string; platformVersion?: string; model?: string }>;
}

function getUAData(): UADataLike | null {
  if (typeof navigator === "undefined") return null;
  const data = (navigator as Navigator & { userAgentData?: UADataLike }).userAgentData;
  return data ?? null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

function currentTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

let cached: DetectedDevice | null = null;

/** Detect the device this browser is running on (cached after the first call). */
export async function detectDevice(): Promise<DetectedDevice> {
  if (cached) return cached;

  const hints: DeviceHints = {
    screen: typeof window !== "undefined" ? `${window.screen.width}×${window.screen.height}` : "",
    timezone: currentTimezone(),
    maxTouchPoints: typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0,
  };

  const uaData = getUAData();
  if (uaData) {
    if (typeof uaData.mobile === "boolean") hints.mobile = uaData.mobile;
    try {
      const high = await withTimeout(
        uaData.getHighEntropyValues?.(["platformVersion", "model"]) ?? Promise.resolve(null),
        1500,
      );
      if (high) {
        if (high.platformVersion) hints.platformVersion = high.platformVersion;
        if (high.model) hints.model = high.model;
      }
    } catch {
      /* Client Hints are optional — fall back to the user-agent alone */
    }
  }

  cached = buildDeviceInfo(typeof navigator !== "undefined" ? navigator.userAgent : "", hints);
  return cached;
}
