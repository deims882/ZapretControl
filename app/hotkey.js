'use strict';

/**
 * Shared hotkey helpers (main process + unit tests).
 *
 * An accelerator is stored in Electron's format, e.g. "CommandOrControl+Alt+Z".
 * Only combinations with the primary modifier (Ctrl on Windows/Linux, Cmd on macOS)
 * are accepted, because global shortcuts without a modifier steal normal typing keys.
 */

const DEFAULT_HOTKEY = 'CommandOrControl+Alt+Z';

const KEY_ALIASES = new Map();

for (let i = 0; i < 26; i += 1) {
  const letter = String.fromCharCode(65 + i);
  KEY_ALIASES.set(letter, letter);
}
for (let i = 0; i <= 9; i += 1) {
  KEY_ALIASES.set(String(i), String(i));
}
for (let i = 1; i <= 24; i += 1) {
  KEY_ALIASES.set(`F${i}`, `F${i}`);
}
for (const key of [
  'Space',
  'Tab',
  'Up',
  'Down',
  'Left',
  'Right',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'Delete',
]) {
  KEY_ALIASES.set(key.toUpperCase(), key);
}

function normalizeKey(token) {
  if (typeof token !== 'string') return null;
  return KEY_ALIASES.get(token.trim().toUpperCase()) || null;
}

function normalizeAccelerator(input) {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!raw || raw.length > 80) return null;
  const parts = raw.split('+').map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 4) return null;

  const key = normalizeKey(parts[parts.length - 1]);
  if (!key) return null;

  let primary = false;
  let alt = false;
  let shift = false;
  for (const modifier of parts.slice(0, -1)) {
    const lower = modifier.toLowerCase();
    if (['commandorcontrol', 'cmdorctrl', 'command', 'cmd', 'control', 'ctrl'].includes(lower)) {
      if (primary) return null;
      primary = true;
    } else if (lower === 'alt' || lower === 'option') {
      if (alt) return null;
      alt = true;
    } else if (lower === 'shift') {
      if (shift) return null;
      shift = true;
    } else {
      return null;
    }
  }
  if (!primary) return null;

  const tokens = ['CommandOrControl'];
  if (alt) tokens.push('Alt');
  if (shift) tokens.push('Shift');
  tokens.push(key);
  return tokens.join('+');
}

function tokenizeAccelerator(accelerator) {
  const normalized = normalizeAccelerator(accelerator);
  return normalized ? normalized.split('+') : [];
}

function keyLabel(key) {
  if (key === 'Up') return '↑';
  if (key === 'Down') return '↓';
  if (key === 'Left') return '←';
  if (key === 'Right') return '→';
  if (key === 'PageUp') return 'PgUp';
  if (key === 'PageDown') return 'PgDn';
  return key;
}

function acceleratorTokens(accelerator, platform = process.platform) {
  const tokens = tokenizeAccelerator(accelerator);
  if (!tokens.length) return [];
  const key = tokens.pop();
  const modifiers = tokens.map((token) => {
    if (token === 'CommandOrControl') return platform === 'darwin' ? 'Cmd' : 'Ctrl';
    return token;
  });
  return [...modifiers, keyLabel(key)];
}

function acceleratorLabel(accelerator, platform = process.platform) {
  return acceleratorTokens(accelerator, platform).join(' + ');
}

// Hotkeys are opt-in: only an explicit boolean true in config enables them.
function isHotkeyEnabled(value) {
  return value === true;
}

module.exports = {
  DEFAULT_HOTKEY,
  normalizeAccelerator,
  tokenizeAccelerator,
  acceleratorTokens,
  acceleratorLabel,
  isHotkeyEnabled,
};
