'use strict';

const { domainToASCII } = require('url');

/**
 * Catalog of ready-made presets for "Через Zapret" (Windows / Flowseal).
 *
 * Zapret (winws2 + WinDivert) works with packets, not process names. Presets therefore map an
 * application or a site to the domains that winws2 can match with --hostlist. The selected
 * domains are written into lists/list-general-user.txt (which every Flowseal strategy includes),
 * so they extend normal Zapret work instead of replacing it.
 */

const APP_PRESETS = [
  {
    id: 'rockstar-games-launcher',
    label: 'Rockstar Games Launcher',
    exeNames: ['rockstarlauncher.exe', 'socialclubhelper.exe'],
    pathKeywords: ['rockstar games', 'rockstar launcher'],
    domains: [
      'rockstargames.com',
      'rockstargames.net',
      'rockstarwarehouse.com',
      'rockstarsocialclub.com',
      'rockstargames-com.akamaized.net',
      'rsg.sc',
    ],
  },
  {
    id: 'spotify',
    label: 'Spotify',
    exeNames: ['spotify.exe', 'spotifylauncher.exe'],
    pathKeywords: ['spotify'],
    domains: [
      'spotify.com',
      'scdn.co',
      'spotifycdn.com',
      'spoti.fi',
      'spotify.link',
      'byspotify.com',
      'audio-ak-spotify-com.akamaized.net',
      'audio-akp-spotify-com.akamaized.net',
    ],
  },
  {
    id: 'ea-app',
    label: 'EA App / Origin',
    exeNames: ['eaapp.exe', 'eadesktop.exe', 'origin.exe'],
    pathKeywords: ['ea app', 'electronic arts', 'origin games', 'ea desktop'],
    domains: ['ea.com', 'origin.com', 'eaplay.com', 'easports.com', 'eaassets-a.akamaihd.net'],
  },
  {
    id: 'battlenet',
    label: 'Battle.net',
    exeNames: ['battle.net.exe', 'battle.net launcher.exe'],
    pathKeywords: ['battle.net', 'blizzard'],
    domains: ['battle.net', 'blizzard.com', 'blizzard.net', 'blzddist1-a.akamaihd.net'],
  },
  {
    id: 'ubisoft-connect',
    label: 'Ubisoft Connect',
    exeNames: ['ubisoftconnect.exe', 'upc.exe', 'uplay.exe'],
    pathKeywords: ['ubisoft', 'uplay'],
    domains: ['ubisoft.com', 'ubisoft.net', 'ubisoftconnect.com', 'ubi.com', 'uplay.com'],
  },
];

const SITE_PRESETS = [
  {
    id: 'site-spotify',
    label: 'Spotify',
    domains: [
      'spotify.com',
      'scdn.co',
      'spotifycdn.com',
      'spoti.fi',
      'spotify.link',
      'byspotify.com',
      'audio-ak-spotify-com.akamaized.net',
      'audio-akp-spotify-com.akamaized.net',
    ],
  },
  {
    id: 'site-soundcloud',
    label: 'SoundCloud',
    domains: ['soundcloud.com', 'sndcdn.com', 'soundcloud.org', 'soundcloud.cloud'],
  },
  {
    id: 'site-rockstar-games',
    label: 'Rockstar Games',
    domains: [
      'rockstargames.com',
      'rockstargames.net',
      'rockstarwarehouse.com',
      'rockstarsocialclub.com',
      'rockstargames-com.akamaized.net',
      'rsg.sc',
    ],
  },
];

const TRAFFIC_BLOCK_START = '# >>> Zapret Control: selected apps and sites >>>';
const TRAFFIC_BLOCK_END = '# <<< Zapret Control <<<';
const EMPTY_USER_LIST = '# Never leave this file empty\r\ndomain.example.abc\r\n';

function catalogPresets(kind) {
  if (kind === 'app') return APP_PRESETS;
  if (kind === 'site') return SITE_PRESETS;
  return [...APP_PRESETS, ...SITE_PRESETS];
}

function findPreset(id) {
  const key = String(id || '');
  return (
    APP_PRESETS.find((preset) => preset.id === key) ||
    SITE_PRESETS.find((preset) => preset.id === key) ||
    null
  );
}

function publicCatalog() {
  const map = (preset, kind) => ({
    id: preset.id,
    kind,
    label: preset.label,
    domains: [...preset.domains],
  });
  return {
    apps: APP_PRESETS.map((preset) => map(preset, 'app')),
    sites: SITE_PRESETS.map((preset) => map(preset, 'site')),
  };
}

/** Normalize a user-supplied domain (URLs, www., IDN are accepted). Returns null if invalid. */
function normalizeDomain(raw) {
  if (typeof raw !== 'string') return null;
  let value = raw.trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  value = value.replace(/^\/\//, '');
  value = value.split(/[/?#]/)[0];
  value = value.replace(/^[^@]*@/, '');
  value = value.replace(/:\d+$/, '');
  value = value.replace(/^\.+|\.+$/g, '');
  if (!value || value.length > 253 || /[\s*:]/.test(value)) return null;
  const ascii = domainToASCII(value);
  if (!ascii || ascii.length > 253) return null;
  const normalized = ascii.replace(/^www\./, '');
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(normalized)) {
    return null;
  }
  if (/^[0-9.]+$/.test(normalized)) return null;
  return normalized;
}

function parseDomainList(input) {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(/[\s,;]+/);
  const domains = [];
  const invalid = [];
  for (const item of raw) {
    const token = String(item ?? '').trim();
    if (!token || token.startsWith('#')) continue;
    const domain = normalizeDomain(token);
    if (!domain) {
      invalid.push(token);
      continue;
    }
    if (!domains.includes(domain)) domains.push(domain);
  }
  return { domains, invalid };
}

function activeDomainsFromTraffic(traffic) {
  const domains = [];
  const add = (list) => {
    for (const domain of list || []) {
      const normalized = normalizeDomain(domain);
      if (normalized && !domains.includes(normalized)) domains.push(normalized);
    }
  };
  for (const id of traffic?.apps || []) {
    const preset = findPreset(id);
    if (preset && APP_PRESETS.includes(preset)) add(preset.domains);
  }
  for (const id of traffic?.sites || []) {
    const preset = findPreset(id);
    if (preset && SITE_PRESETS.includes(preset)) add(preset.domains);
  }
  for (const item of traffic?.custom || []) add(item.domains);
  return domains;
}

function matchExe(fileName, filePath = '') {
  const name = String(fileName || '')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .trim()
    .toLowerCase();
  const fullPath = String(filePath || '').replace(/\\/g, '/').toLowerCase();
  for (const preset of APP_PRESETS) {
    if (preset.exeNames.includes(name)) return preset;
  }
  for (const preset of APP_PRESETS) {
    if (preset.pathKeywords.some((keyword) => fullPath.includes(keyword))) return preset;
  }
  return null;
}

/**
 * Merge the managed block into an existing list-general-user.txt text, keeping every other
 * line (the user's own domains and Flowseal's placeholder lines) intact.
 */
function mergeManagedBlock(existingText, domains) {
  const text = String(existingText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const kept = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === TRAFFIC_BLOCK_START) {
      let end = -1;
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j].trim();
        if (next === TRAFFIC_BLOCK_END) {
          end = j;
          break;
        }
        if (next === TRAFFIC_BLOCK_START) break;
      }
      if (end >= 0) {
        i = end;
        continue;
      }
      // Unclosed marker (broken manual edit): drop only the marker line so user domains survive.
      continue;
    }
    if (trimmed === TRAFFIC_BLOCK_END) continue;
    kept.push(lines[i].replace(/[ \t]+$/, ''));
  }
  while (kept.length > 0 && kept[kept.length - 1] === '') kept.pop();

  const clean = [];
  for (const raw of domains || []) {
    const domain = normalizeDomain(raw);
    if (domain && !clean.includes(domain)) clean.push(domain);
  }
  if (clean.length) {
    kept.push(TRAFFIC_BLOCK_START, ...clean, TRAFFIC_BLOCK_END);
  }
  if (kept.length === 0) return EMPTY_USER_LIST;
  return `${kept.join('\r\n')}\r\n`;
}

function normalizeTrafficConfig(raw) {
  const result = { apps: [], sites: [], custom: [] };
  if (!raw || typeof raw !== 'object') return result;
  const appIds = new Set(APP_PRESETS.map((preset) => preset.id));
  const siteIds = new Set(SITE_PRESETS.map((preset) => preset.id));
  if (Array.isArray(raw.apps)) {
    for (const id of raw.apps) {
      if (typeof id === 'string' && appIds.has(id) && !result.apps.includes(id)) result.apps.push(id);
    }
  }
  if (Array.isArray(raw.sites)) {
    for (const id of raw.sites) {
      if (typeof id === 'string' && siteIds.has(id) && !result.sites.includes(id)) result.sites.push(id);
    }
  }
  const usedIds = new Set();
  if (Array.isArray(raw.custom)) {
    for (const item of raw.custom) {
      if (!item || typeof item !== 'object') continue;
      const kind = item.kind === 'app' || item.kind === 'site' ? item.kind : null;
      if (!kind) continue;
      const parsed = parseDomainList(item.domains);
      const exeName = typeof item.exeName === 'string' ? item.exeName.trim().slice(0, 160) : '';
      const exePath = typeof item.exePath === 'string' ? item.exePath.trim().slice(0, 1000) : '';
      if (kind === 'site' && parsed.domains.length === 0) continue;
      if (kind === 'app' && !exeName && parsed.domains.length === 0) continue;
      let id =
        typeof item.id === 'string' && /^[a-z0-9][a-z0-9_-]{1,79}$/i.test(item.id) ? item.id : '';
      if (!id || usedIds.has(id)) {
        let index = result.custom.length + 1;
        while (usedIds.has(`${kind}-${index}`)) index += 1;
        id = `${kind}-${index}`;
      }
      usedIds.add(id);
      let label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 80)
          : exeName || parsed.domains[0] || kind;
      const entry = { id, kind, label, domains: parsed.domains };
      if (exeName) entry.exeName = exeName;
      if (exePath) entry.exePath = exePath;
      result.custom.push(entry);
    }
  }
  return result;
}

module.exports = {
  APP_PRESETS,
  SITE_PRESETS,
  TRAFFIC_BLOCK_START,
  TRAFFIC_BLOCK_END,
  EMPTY_USER_LIST,
  catalogPresets,
  publicCatalog,
  findPreset,
  normalizeDomain,
  parseDomainList,
  activeDomainsFromTraffic,
  matchExe,
  mergeManagedBlock,
  normalizeTrafficConfig,
};
