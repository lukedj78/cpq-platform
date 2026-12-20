/**
 * A session's browser and system in a few words ("Chrome · macOS"), from its User-Agent, for the console's list of
 * sessions (board P17). Not a fingerprint: only the families an operator recognises; the rest read as "Browser".
 */
export interface Device {
  browser: string;
  system: string;
  /** A phone or a tablet: the list draws a phone instead of a screen. */
  mobile: boolean;
}

const browsers: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const systems: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

export function device(userAgent: string | null | undefined): Device {
  const ua = userAgent ?? "";
  const browser = browsers.find(([re]) => re.test(ua))?.[1] ?? "Browser";
  const system = systems.find(([re]) => re.test(ua))?.[1] ?? "";
  return { browser, system, mobile: /iPhone|iPad|Android|Mobile/.test(ua) };
}

export const deviceName = (d: Device) => (d.system ? `${d.browser} · ${d.system}` : d.browser);
