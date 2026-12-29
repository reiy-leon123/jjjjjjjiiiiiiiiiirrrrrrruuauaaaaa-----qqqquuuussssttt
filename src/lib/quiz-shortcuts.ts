export const OPTION_SHORTCUT_KEYS = ["Q", "W", "E", "R", "T", "Y"] as const;

export interface ShortcutKeyEvent {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  target?:
    | EventTarget
    | null
    | { tagName?: string; isContentEditable?: boolean };
}

const KEY_TO_INDEX: Readonly<Record<string, number>> = {
  q: 0,
  w: 1,
  e: 2,
  r: 3,
  t: 4,
  y: 5,
  "1": 0,
  "2": 1,
  "3": 2,
  "4": 3,
  "5": 4,
  "6": 5,
};

const CODE_TO_INDEX: Readonly<Record<string, number>> = {
  KeyQ: 0,
  KeyW: 1,
  KeyE: 2,
  KeyR: 3,
  KeyT: 4,
  KeyY: 5,
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Numpad1: 0,
  Numpad2: 1,
  Numpad3: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
};

const RATING_KEY_MAP: Readonly<Record<string, 1 | 2 | 3 | 4>> = {
  "1": 1,
  "2": 2,
  "3": 3,
  "4": 4,
};

const RATING_CODE_MAP: Readonly<Record<string, 1 | 2 | 3 | 4>> = {
  Digit1: 1,
  Digit2: 2,
  Digit3: 3,
  Digit4: 4,
  Numpad1: 1,
  Numpad2: 2,
  Numpad3: 3,
  Numpad4: 4,
};

export function isEditableShortcutTarget(
  target: ShortcutKeyEvent["target"],
): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function shouldIgnoreShortcut(event: ShortcutKeyEvent): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
    return true;
  }
  return isEditableShortcutTarget(event.target);
}

export function resolveOptionShortcutIndex(
  event: ShortcutKeyEvent,
  optionCount: number,
): number {
  if (optionCount <= 0 || shouldIgnoreShortcut(event)) return -1;

  const lowerKey = event.key.toLowerCase();
  const byKey = KEY_TO_INDEX[lowerKey];
  if (byKey !== undefined && byKey >= 0 && byKey < optionCount) {
    return byKey;
  }

  if (event.code) {
    const byCode = CODE_TO_INDEX[event.code];
    if (byCode !== undefined && byCode >= 0 && byCode < optionCount) {
      return byCode;
    }
  }

  return -1;
}

export function resolveFsrsRatingShortcut(
  event: ShortcutKeyEvent,
): 1 | 2 | 3 | 4 | null {
  if (shouldIgnoreShortcut(event)) return null;

  const byKey = RATING_KEY_MAP[event.key];
  if (byKey !== undefined) return byKey;

  if (event.code) {
    const byCode = RATING_CODE_MAP[event.code];
    if (byCode !== undefined) return byCode;
  }

  return null;
}

export function isContinueShortcut(event: ShortcutKeyEvent): boolean {
  if (shouldIgnoreShortcut(event)) return false;
  return event.key === "Enter" || event.key === " " || event.code === "Space";
}
