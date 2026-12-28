'use strict';

const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { BaseBackend } = require('./base');
const {
  pathExists,
  runCommand,
  compareVersions,
  cleanVersion,
  nowIso,
  makeTempDir,
  removeDirSafe,
  latestRelease,
  downloadFile,
  friendlyNetworkError,
} = require('./util');
const {
  publicCatalog,
  findPreset,
  APP_PRESETS,
  SITE_PRESETS,
  normalizeDomain,
  parseDomainList,
  activeDomainsFromTraffic,
  mergeManagedBlock,
  normalizeTrafficConfig,
} = require('../traffic');
const { validateZipEntries } = require('./windows');

const REPO = 'Flowseal/zapret-mac-discord-youtube';
const RELEASE_ASSET = 'ZapretMac-macOS-universal.zip';
const USER_LIST_NAME = 'list-general-user.txt';
const DEFAULT_STRATEGY = 'general-fake-tls-auto-alt3';
const FALLBACK_VERSION = '1.1.2';
const SYSTEM_DATA_ROOT = '/Library/Application Support/ZapretMac';
const DAEMON_LABEL = 'io.github.flowseal.zapretmac';
const CTL_PATH = '/Library/PrivilegedHelperTools/zapret-control-ctl';
const SUDOERS_PATH = '/etc/sudoers.d/zapret-control';

function strategyLabelFromTsv(id, name) {
  if (id === 'general') return 'Базовая';
  let raw = String(name || id || '')
    .replace(/^general\s*/i, '')
    .trim();
  if (raw.startsWith('(') && raw.endsWith(')')) raw = raw.slice(1, -1).trim();
  raw = raw.replace(/^ALT\s*(\d+)$/i, 'ALT $1');
  if (/^alt$/i.test(raw)) return 'ALT';
  if (/^exp$/i.test(raw)) return 'EXP';
  return raw || String(id);
}

function parseStrategiesTsv(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const tab = line.indexOf('\t');
    const id = (tab >= 0 ? line.slice(0, tab) : line).trim();
    const name = (tab >= 0 ? line.slice(tab + 1) : id).trim();
    if (!/^general(?:-[a-z0-9]+)*$/.test(id)) continue;
    if (out.some((item) => item.file === id)) continue;
    out.push({
      file: id,
      label: strategyLabelFromTsv(id, name),
      description: `${id}.conf`,
    });
  }
  return out;
}

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function appleScriptQuote(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function isAuthCancelled(text) {
  const raw = String(text || '');
  return /\(-128\)|-128:|\bUser canceled\b|\bUser cancelled\b|Пользователь отменил|отменено пользователем/i.test(
    raw,
  );
}

function resolveBundledPayloadDir(app) {
  const candidates = [
    process.env.ZAPRET_MAC_PAYLOAD,
    app && app.isPackaged ? path.join(process.resourcesPath, 'payload') : '',
    path.join(__dirname, '..', '..', 'mac-payload'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (pathExists(path.join(dir, 'bin', 'utunws')) && pathExists(path.join(dir, 'strategies.tsv'))) {
      return dir;
    }
  }
  return candidates[candidates.length - 1];
}

class MacBackend extends BaseBackend {
  constructor(app) {
    super(app, {
      platform: 'darwin',
      platformLabel: 'macOS',
      engineLabel: 'utunws',
      strategyLocked: false,
    });

    this.dataRoot =
      process.env.ZAPRET_MAC_DATA_ROOT ||
      path.join(os.homedir(), 'Library', 'Application Support', 'ZapretMac');
    this.payloadDir = path.join(this.userData, 'payload');
    this.bundledPayloadDir = resolveBundledPayloadDir(app);
    this.metaPath = path.join(this.userData, 'install-meta.json');
    this.systemDataRoot = SYSTEM_DATA_ROOT;

    this.state.strategy = DEFAULT_STRATEGY;
    this.state.installPath = this.dataRoot;
    this._releaseCache = null;
    this._traffic = { apps: [], sites: [], custom: [] };
    this._trafficNeedsRestart = false;
    this._customSeq = 0;
    this._refreshTrafficState();
  }

  // ------------------------------------------------------------------- payload

  _readVersionFile(dir) {
    try {
      const value = fs.readFileSync(path.join(dir, 'VERSION'), 'utf8').trim();
      return /^\d+(\.\d+)+/.test(value) ? value : null;
    } catch {
      return null;
    }
  }

  _payloadValid(dir) {
    return (
      pathExists(path.join(dir, 'bin', 'utunws')) &&
      pathExists(path.join(dir, 'install.sh')) &&
      pathExists(path.join(dir, 'run.sh')) &&
      pathExists(path.join(dir, 'strategies.tsv'))
    );
  }

  async _readMeta() {
    try {
      const raw = await fsp.readFile(this.metaPath, 'utf8');
      const data = JSON.parse(raw);
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  }

  async _writeMeta(meta) {
    try {
      await fsp.mkdir(path.dirname(this.metaPath), { recursive: true });
      await fsp.writeFile(this.metaPath, JSON.stringify(meta, null, 2), 'utf8');
    } catch (error) {
      this._log(`Не удалось сохранить метаданные установки: ${error.message}`, 'warn');
    }
  }

  async _chmodPayload(dir) {
    const executables = [
      'bin/utunws',
      'install.sh',
      'run.sh',
      'restart.sh',
      'stop.sh',
      'watchdog.sh',
      'test-strategies.sh',
      'update-app.sh',
      'install-ctl.sh',
      'install-dns.sh',
      'zapret-control-ctl',
    ];
    for (const rel of executables) {
      try {
        await fsp.chmod(path.join(dir, rel), 0o755);
      } catch {
        /* file may not exist in older payloads */
      }
    }
  }

  async _copyPayload(source, dest) {
    await fsp.rm(dest, { recursive: true, force: true });
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.cp(source, dest, { recursive: true });
    await this._chmodPayload(dest);
  }

  async _initPayload() {
    const meta = await this._readMeta();
    const bundledVersion = this._readVersionFile(this.bundledPayloadDir) || FALLBACK_VERSION;
    const hasLocal = this._payloadValid(this.payloadDir);

    if (!hasLocal) {
      if (!this._payloadValid(this.bundledPayloadDir)) {
        throw new Error(`Встроенный macOS-движок Zapret не найден: ${this.bundledPayloadDir}`);
      }
      await this._copyPayload(this.bundledPayloadDir, this.payloadDir);
      meta.version = bundledVersion;
      meta.installedAt = meta.installedAt || nowIso();
      await this._writeMeta(meta);
      return;
    }

    // A newer app build may ship a newer bundled engine: refresh the local copy automatically.
    if (
      this._payloadValid(this.bundledPayloadDir) &&
      bundledVersion &&
      (!meta.version || compareVersions(bundledVersion, meta.version) > 0)
    ) {
      await this._copyPayload(this.bundledPayloadDir, this.payloadDir);
      meta.version = bundledVersion;
      meta.installedAt = nowIso();
      await this._writeMeta(meta);
      return;
    }

    await this._chmodPayload(this.payloadDir);
    if (!meta.version) {
      meta.version = this._readVersionFile(this.payloadDir) || bundledVersion;
      await this._writeMeta(meta);
    }
  }

  _loadPayloadStrategies() {
    try {
      const text = fs.readFileSync(path.join(this.payloadDir, 'strategies.tsv'), 'utf8');
      return parseStrategiesTsv(text);
    } catch {
      return [];
    }
  }

  async _refreshInstalled() {
    const installed = this._payloadValid(this.payloadDir);
    const meta = await this._readMeta();
    const version = installed
      ? cleanVersion(meta.version || this._readVersionFile(this.payloadDir) || FALLBACK_VERSION)
      : null;
    const strategies = installed ? this._loadPayloadStrategies() : [];
    let strategy = this.state.strategy;
    if (strategies.length && !strategies.some((s) => s.file === strategy)) {
      strategy =
        strategies.find((s) => s.file === DEFAULT_STRATEGY)?.file ||
        strategies.find((s) => s.file === 'general')?.file ||
        strategies[0].file;
    }
    const latest = this.state.latestVersion;
    const updateAvailable = Boolean(
      installed && version && latest && compareVersions(latest, version) > 0,
    );
    this._setState({
      installed,
      version,
      strategies,
      strategy,
      updateAvailable,
      installPath: this.dataRoot,
    });
  }

  _normalizeStrategy(id) {
    if (typeof id !== 'string') return null;
    return this.state.strategies.some((s) => s.file === id) ? id : null;
  }

  _strategyLabel(id) {
    const found = this.state.strategies.find((s) => s.file === id);
    return found ? found.label : id;
  }

  // --------------------------------------------------------------- user data

  async _ensureDataRoot() {
    const listsDir = path.join(this.dataRoot, 'lists');
    await fsp.mkdir(listsDir, { recursive: true });

    const defaultsDir = path.join(this.payloadDir, 'default-lists');
    try {
      const names = await fsp.readdir(defaultsDir);
      for (const name of names) {
        const target = path.join(listsDir, name);
        if (!pathExists(target)) {
          await fsp.copyFile(path.join(defaultsDir, name), target);
        }
      }
    } catch {
      /* default lists are optional if payload layout changes */
    }

    const selectedPath = path.join(this.dataRoot, 'selected-strategy');
    let selected = this._normalizeStrategy(this.state.strategy);
    if (!selected) {
      try {
        selected = this._normalizeStrategy(fs.readFileSync(selectedPath, 'utf8').trim());
      } catch {
        selected = null;
      }
    }
    if (!selected) selected = this._normalizeStrategy(DEFAULT_STRATEGY) || 'general-fake-tls-auto-alt3';
    await this._writeStateFile(selectedPath, selected);
    this._setState({ strategy: selected });
    this.config.strategy = selected;

    const ipsetPath = path.join(this.dataRoot, 'ipset-mode');
    if (!pathExists(ipsetPath)) await this._writeStateFile(ipsetPath, 'none');
  }

  async _writeStateFile(target, value) {
    try {
      await fsp.mkdir(path.dirname(target), { recursive: true });
      const next = `${value}\n`;
      let current = null;
      try {
        current = await fsp.readFile(target, 'utf8');
      } catch {
        current = null;
      }
      if (current !== next) await fsp.writeFile(target, next, 'utf8');
    } catch (error) {
      throw new Error(`Не удалось сохранить файл ${target}: ${error.message}`);
    }
  }

  async init() {
    await this.loadConfig();
    this._loadTrafficConfig();
    await this._initPayload();
    await this._refreshInstalled();

    // Prefer a strategy chosen in config.json, otherwise the one written by ZapretMac.
    const configStrategy = this._normalizeStrategy(this.config.strategy);
    let fileStrategy = null;
    try {
      fileStrategy = this._normalizeStrategy(
        fs.readFileSync(path.join(this.dataRoot, 'selected-strategy'), 'utf8').trim(),
      );
    } catch {
      fileStrategy = null;
    }
    this.state.strategy =
      configStrategy || fileStrategy || this._normalizeStrategy(DEFAULT_STRATEGY) || 'general';

    await this._ensureDataRoot();
    await this.saveConfig();

    let running = false;
    try {
      running = await this.detectRunning();
    } catch {
      /* ignore */
    }

    this._trafficNeedsRestart = Boolean(running && this.config.trafficNeedsRestart);
    if (!running && this.config.trafficNeedsRestart) {
      this.config.trafficNeedsRestart = false;
      await this.saveConfig();
    }
    this._refreshTrafficState();
    this._setState({ running });

    this._log('Zapret Control запущен.', 'info');
    if (this.state.installed) {
      this._log(
        `Движок Zapret macOS${this.state.version ? ` ${this.state.version}` : ''} готов (utunws + pf).`,
        'info',
      );
      const synced = await this._syncTrafficLists({ silent: true });
      if (synced.ok && this._trafficSelectedCount() > 0) {
        this._log(
          `Через Zapret: ${this._trafficSummary()} (${this._trafficActiveDomains().length} доменов).`,
          'info',
        );
      }
    } else {
      this._log(`Встроенный macOS-движок Zapret не найден: ${this.payloadDir}`, 'error');
    }
  }

  // ---------------------------------------------------------- "Через Zapret"

  _trafficDir() {
    return path.join(this.dataRoot, 'lists');
  }

  _trafficListPath() {
    return path.join(this._trafficDir(), USER_LIST_NAME);
  }

  _loadTrafficConfig() {
    this._traffic = normalizeTrafficConfig(this.config && this.config.traffic);
    this.config.traffic = this._traffic;
    this._refreshTrafficState();
  }

  _trafficActiveDomains() {
    return activeDomainsFromTraffic(this._traffic);
  }

  _trafficSelectedCount() {
    return this._traffic.apps.length + this._traffic.sites.length + this._traffic.custom.length;
  }

  _trafficSummary() {
    const apps =
      this._traffic.apps.length + this._traffic.custom.filter((c) => c.kind === 'app').length;
    const sites =
      this._traffic.sites.length + this._traffic.custom.filter((c) => c.kind === 'site').length;
    const parts = [];
    if (apps) parts.push(`${apps} ${apps === 1 ? 'приложение' : apps < 5 ? 'приложения' : 'приложений'}`);
    if (sites) parts.push(`${sites} ${sites === 1 ? 'сайт' : sites < 5 ? 'сайта' : 'сайтов'}`);
    return parts.length ? parts.join(', ') : 'ничего не выбрано';
  }

  _refreshTrafficState() {
    const custom = this._traffic.custom.map((item) => ({
      id: item.id,
      kind: item.kind,
      label: item.label,
      domains: [...item.domains],
      ...(item.exeName ? { exeName: item.exeName } : {}),
    }));
    this.state.traffic = {
      supported: true,
      catalog: publicCatalog(),
      selectedApps: [...this._traffic.apps],
      selectedSites: [...this._traffic.sites],
      custom,
      activeDomains: this._trafficActiveDomains(),
      listsPath: this._trafficListPath(),
      needsRestart: Boolean(this._trafficNeedsRestart),
      updatedAt: this.state.traffic?.updatedAt || null,
    };
  }

  _nextCustomId(prefix) {
    this._customSeq += 1;
    const used = new Set(this._traffic.custom.map((item) => item.id));
    let id = `${prefix}-${Date.now().toString(36)}-${this._customSeq.toString(36)}`;
    while (used.has(id)) {
      this._customSeq += 1;
      id = `${prefix}-${Date.now().toString(36)}-${this._customSeq.toString(36)}`;
    }
    return id;
  }

  async _syncTrafficLists({ silent = false } = {}) {
    const domains = this._trafficActiveDomains();
    const listPath = this._trafficListPath();
    const listsDir = this._trafficDir();
    const exists = pathExists(listPath);
    if (!exists && domains.length === 0) {
      return { ok: true, path: listPath, count: 0, changed: false };
    }
    try {
      const existing = exists ? await fsp.readFile(listPath, 'utf8') : '';
      const next = mergeManagedBlock(existing, domains);
      const changed = !exists || next !== existing;
      if (changed) {
        await fsp.mkdir(listsDir, { recursive: true });
        await fsp.writeFile(listPath, next, 'utf8');
      }
      return { ok: true, path: listPath, count: domains.length, changed };
    } catch (error) {
      if (!silent) {
        this._log(`Не удалось обновить пользовательский список Zapret: ${error.message}`, 'warn');
      }
      return { ok: false, error: error.message, path: listPath, count: domains.length, changed: false };
    }
  }

  async _setTrafficNeedsRestart(value) {
    const next = Boolean(value);
    this._trafficNeedsRestart = next;
    if (this.config.trafficNeedsRestart !== next) {
      this.config.trafficNeedsRestart = next;
      await this.saveConfig();
    }
  }

  async _saveTrafficChange() {
    this.config.traffic = this._traffic;
    const result = await this._syncTrafficLists();
    this.state.traffic.updatedAt = nowIso();
    if (this.state.running && result.ok && result.changed) {
      this._trafficNeedsRestart = true;
    }
    this.config.trafficNeedsRestart = this._trafficNeedsRestart;
    await this.saveConfig();
    this._refreshTrafficState();
    return result;
  }

  _trafficSignature() {
    return `${this._trafficActiveDomains().join('|')}#${this._trafficSelectedCount()}`;
  }

  async _trafficChanged(beforeSignature, logText) {
    const after = this._trafficSignature();
    if (after !== beforeSignature) {
      const result = await this._saveTrafficChange(beforeSignature);
      if (logText) {
        if (!result.ok) {
          this._log(`${logText} (список не записан: ${result.error})`, 'warn');
        } else if (this.state.running) {
          this._log(`${logText}. Перезапустите Zapret, чтобы применить изменения.`, 'info');
        } else {
          this._log(`${logText}. Список Zapret обновлён.`, 'info');
        }
      }
    }
    this._refreshTrafficState();
    return { ok: true, error: null, state: this.getState() };
  }

  _trafficError(message) {
    this._refreshTrafficState();
    return { ok: false, error: message, state: this.getState() };
  }

  async toggleTraffic(presetId, selected) {
    if (typeof presetId !== 'string' || typeof selected !== 'boolean') {
      return this._trafficError('Некорректный запрос.');
    }
    const preset = findPreset(presetId);
    if (!preset) return this._trafficError('Пункт не найден в каталоге.');
    const isApp = APP_PRESETS.includes(preset);
    const list = isApp ? this._traffic.apps : this._traffic.sites;
    const current = list.includes(presetId);
    if (current === selected) {
      return { ok: true, error: null, state: this.getState() };
    }
    const before = this._trafficSignature();
    if (selected) list.push(presetId);
    else list.splice(list.indexOf(presetId), 1);
    const text = selected
      ? `Через Zapret: добавлено «${preset.label}»`
      : `Через Zapret: убрано «${preset.label}»`;
    return this._trafficChanged(before, text);
  }

  async addCustomSite(rawDomain) {
    if (typeof rawDomain !== 'string' || rawDomain.length > 1000) {
      return this._trafficError('Введите домен, например soundcloud.com.');
    }
    const domain = normalizeDomain(rawDomain);
    if (!domain) {
      return this._trafficError(
        'Некорректный домен. Укажите адрес сайта, например soundcloud.com (IP-адреса не подходят).',
      );
    }
    const active = this._trafficActiveDomains();
    if (active.includes(domain)) {
      const owner = this._findTrafficOwner(domain);
      return this._trafficError(owner ? `Домен ${domain} уже добавлен (${owner}).` : `Домен ${domain} уже добавлен.`);
    }
    for (const preset of SITE_PRESETS) {
      if (preset.domains.includes(domain)) {
        if (!this._traffic.sites.includes(preset.id)) {
          const before = this._trafficSignature();
          this._traffic.sites.push(preset.id);
          return this._trafficChanged(before, `Через Zapret: ${domain} относится к «${preset.label}» — пресет добавлен`);
        }
        return this._trafficError(`Домен ${domain} уже добавлен (${preset.label}).`);
      }
    }
    const before = this._trafficSignature();
    this._traffic.custom.push({
      id: this._nextCustomId('site'),
      kind: 'site',
      label: domain,
      domains: [domain],
    });
    return this._trafficChanged(before, `Через Zapret: добавлен сайт ${domain}`);
  }

  _findTrafficOwner(domain) {
    const matches = (list, isApp) =>
      list.find((id) => {
        const preset = findPreset(id);
        return (
          preset &&
          (isApp ? APP_PRESETS.includes(preset) : SITE_PRESETS.includes(preset)) &&
          preset.domains.includes(domain)
        );
      });
    const appId = matches(this._traffic.apps, true);
    if (appId) return findPreset(appId).label;
    const siteId = matches(this._traffic.sites, false);
    if (siteId) return findPreset(siteId).label;
    const custom = this._traffic.custom.find((item) => item.domains.includes(domain));
    if (custom) return custom.label;
    return '';
  }

  async setCustomDomains(id, rawText) {
    if (typeof id !== 'string' || typeof rawText !== 'string' || rawText.length > 4000) {
      return this._trafficError('Укажите домены через запятую или с новой строки.');
    }
    const entry = this._traffic.custom.find((item) => item.id === id);
    if (!entry) return this._trafficError('Запись не найдена.');
    const parsed = parseDomainList(rawText);
    if (parsed.invalid.length > 0) {
      return this._trafficError(`Некорректный домен: ${parsed.invalid[0]}`);
    }
    if (parsed.domains.length === 0) {
      return this._trafficError('Укажите хотя бы один домен.');
    }
    const before = this._trafficSignature();
    entry.domains = parsed.domains;
    return this._trafficChanged(before, `Через Zapret: домены для «${entry.label}» сохранены (${parsed.domains.length})`);
  }

  async removeCustom(id) {
    if (typeof id !== 'string') return this._trafficError('Запись не найдена.');
    const index = this._traffic.custom.findIndex((item) => item.id === id);
    if (index < 0) return this._trafficError('Запись не найдена.');
    const before = this._trafficSignature();
    const [removed] = this._traffic.custom.splice(index, 1);
    return this._trafficChanged(before, `Через Zapret: убрано «${removed.label}»`);
  }

  async addExeApp() {
    return this._trafficError('Выбор .exe доступен только в Windows-версии Zapret Control.');
  }

  // ---------------------------------------------------------------- detection

  async detectRunning() {
    const result = await runCommand('/usr/bin/pgrep', ['-x', 'utunws'], { timeout: 5000 });
    return result.code === 0 && result.stdout.trim().length > 0;
  }

  async _defaultRouteInfo() {
    try {
      const result = await runCommand('/sbin/route', ['-n', 'get', 'default'], { timeout: 5000 });
      if (result.code !== 0) return { iface: '', gateway: '' };
      const iface = (String(result.stdout || '').match(/^\s*interface:\s*(\S+)/m) || [])[1] || '';
      const gateway = (String(result.stdout || '').match(/^\s*gateway:\s*(\S+)/m) || [])[1] || '';
      return { iface, gateway };
    } catch {
      return { iface: '', gateway: '' };
    }
  }

  async _connectedVpns() {
    try {
      const result = await runCommand('/usr/sbin/scutil', ['--nc', 'list'], { timeout: 5000 });
      if (result.code !== 0) return [];
      const names = [];
      for (const line of String(result.stdout || '').split(/\r?\n/)) {
        if (!line.includes('(Connected)')) continue;
        const match = line.match(/"([^"]+)"/);
        if (match && match[1] && !names.includes(match[1])) names.push(match[1]);
      }
      return names;
    } catch {
      return [];
    }
  }

  /**
   * utunws needs the physical default interface and its gateway MAC to send desynced
   * packets. A tunneling VPN replaces the default route with utunX (no gateway), so the
   * engine cannot start. Detect that early and explain what to do instead of failing
   * later with a cryptic "utunws did not stay running".
   */
  async _tunnelConflictMessage() {
    const route = await this._defaultRouteInfo();
    const tunnelIface = /^(utun|ipsec|ppp|tun|tap)/i.test(route.iface || '');
    if (!tunnelIface && route.gateway) return null;
    const vpns = await this._connectedVpns();
    if (vpns.length) {
      return `Сейчас подключён VPN ${vpns.map((name) => `«${name}»`).join(', ')}. Zapret не может работать одновременно с VPN, использующим туннель: отключите VPN в меню macOS и нажмите «Подключить» снова.`;
    }
    if (tunnelIface) {
      return `Интернет идёт через туннель ${route.iface} без обычного шлюза. Отключите VPN или туннельное приложение и нажмите «Подключить» снова.`;
    }
    return 'Не удалось определить сетевой шлюз по умолчанию. Проверьте подключение к интернету и нажмите «Подключить» снова.';
  }

  // ------------------------------------------------------------- privileges

  _serviceDiagnostics(maxChars = 500) {
    for (const name of ['engine.log', 'zapret.log']) {
      try {
        const raw = fs.readFileSync(path.join(this.systemDataRoot, name), 'utf8');
        const lines = raw
          .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(-12);
        if (lines.length) {
          let text = lines.join(' · ');
          if (text.length > maxChars) text = `…${text.slice(-(maxChars - 1))}`;
          return text;
        }
      } catch {
        /* try next log file */
      }
    }
    return '';
  }

  _systemPayloadVersion() {
    try {
      return cleanVersion(fs.readFileSync(path.join(this.systemDataRoot, 'VERSION'), 'utf8'));
    } catch {
      return null;
    }
  }

  _systemPayloadOutdated() {
    const local = cleanVersion(this._readVersionFile(this.payloadDir) || this.state.version || '');
    const system = this._systemPayloadVersion();
    if (!system) return true;
    if (!local) return false;
    return compareVersions(local, system) > 0;
  }

  _ctlReady() {
    return pathExists(CTL_PATH) && pathExists(SUDOERS_PATH);
  }

  /**
   * Runs start/stop/restart through the root-owned helper script that install.sh adds to
   * sudoers for the owner of the user data folder. This is what makes connecting and
   * disconnecting work without asking for the macOS administrator password every time.
   */
  async _runCtl(action, { timeout = 120000 } = {}) {
    const result = await runCommand('/usr/bin/sudo', ['-n', CTL_PATH, action], { timeout });
    const raw = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
    if (result.code === 0) return raw;
    const error = new Error(raw || `Не удалось выполнить действие «${action}» без пароля.`);
    error.code = 'CTL_FAILED';
    throw error;
  }

  /**
   * Prefers the passwordless helper. Falls back to a single administrator prompt when the
   * helper is not installed yet or the bundled payload is newer than the system copy.
   */
  async _privilegedAction(action, { timeout = 240000 } = {}) {
    if (!this._payloadValid(this.payloadDir)) {
      throw new Error('Встроенный macOS-движок Zapret не найден. Переустановите приложение.');
    }
    const needsCtlInstall = !this._ctlReady();
    const needsPayloadInstall = this._systemPayloadOutdated();
    let ctlFailed = false;
    // Stopping works with the helper even when an updated payload has not been installed yet.
    if (!needsCtlInstall && (action === 'stop' || !needsPayloadInstall)) {
      try {
        return await this._runCtl(action, { timeout });
      } catch (error) {
        if (error && error.code === 'MAC_AUTH_CANCELLED') throw error;
        // Helper rule was removed (for example after an OS update) — repair it below.
        ctlFailed = true;
      }
    }

    // One-time administrator authorization also installs the passwordless helper.
    if (action === 'stop') {
      if (ctlFailed) {
        await this._runPrivilegedScript('install-ctl.sh', [], { timeout });
        return this._runCtl('stop', { timeout });
      }
      // The helper is not installed yet (or the payload is pending an update next start):
      // stop via the legacy script with a single administrator prompt.
      return this._runPrivilegedScript('stop.sh', [], { timeout });
    }

    // start / restart: a full install refreshes the payload, the helper and starts the engine.
    return this._runPrivilegedScript('install.sh', [], { timeout });
  }

  async _runPrivilegedScript(script, args = [], { timeout = 240000 } = {}) {
    if (!this._payloadValid(this.payloadDir)) {
      throw new Error('Встроенный macOS-движок Zapret не найден. Переустановите приложение.');
    }
    const staging = await makeTempDir('zapret-mac-');
    try {
      const stagedPayload = path.join(staging, 'Payload');
      await fsp.cp(this.payloadDir, stagedPayload, { recursive: true });
      await this._chmodPayload(stagedPayload);
      const scriptArgs =
        script === 'install.sh' || script === 'install-ctl.sh' || script === 'test-strategies.sh'
          ? [stagedPayload, this.dataRoot]
          : args;
      const command =
        ['/bin/sh', path.join(stagedPayload, script), ...scriptArgs]
          .map(shellQuote)
          .join(' ') +
        ' 2>&1; printf "\\n__ZAPRET_EXIT__%s\\n" $?';
      const appleScript = `do shell script ${appleScriptQuote(command)} with administrator privileges`;
      const result = await runCommand('/usr/bin/osascript', ['-e', appleScript], { timeout });
      const raw = `${result.stdout || ''}\n${result.stderr || ''}`;
      if (isAuthCancelled(raw)) {
        const cancelled = new Error('MAC_AUTH_CANCELLED');
        cancelled.code = 'MAC_AUTH_CANCELLED';
        throw cancelled;
      }
      let status = result.code;
      let output = raw;
      const marker = raw.match(/__ZAPRET_EXIT__(\d+)\s*$/);
      if (marker) {
        status = Number(marker[1]);
        output = raw.slice(0, marker.index).trim();
      } else {
        output = raw.replace(/^execution error:.*$/gim, '').trim();
      }
      if (result.code !== 0 && !marker) {
        throw new Error(output || 'Не удалось запросить права администратора macOS.');
      }
      if (status !== 0) {
        const diagnostics = this._serviceDiagnostics();
        const message = output.split(/\r?\n/).filter(Boolean).slice(-6).join(' · ');
        throw new Error(
          [message || `Скрипт ${script} завершился с кодом ${status}.`, diagnostics]
            .filter(Boolean)
            .join(' · '),
        );
      }
      return output;
    } finally {
      await removeDirSafe(staging);
    }
  }

  _friendlyError(error, fallback) {
    if (error && error.code === 'MAC_AUTH_CANCELLED') return fallback;
    return error?.message || fallback;
  }

  // ------------------------------------------------------------------ actions

  async toggle() {
    if (this.isBusy()) return this.getState();
    if (this.state.running) return this._disconnect();
    return this._connect();
  }

  async _connect() {
    if (!this.state.installed) {
      this._notify('error', 'Встроенный macOS-движок Zapret не найден. Переустановите приложение.');
      return this.getState();
    }
    this._setState({ notice: null, progress: null });
    this._setPhase('connecting');
    try {
      await this._syncTrafficLists({ silent: true });
      const strategy = this._normalizeStrategy(this.state.strategy) || DEFAULT_STRATEGY;
      this._setState({ strategy });
      try {
        await this._writeStateFile(path.join(this.dataRoot, 'selected-strategy'), strategy);
      } catch {
        /* best effort: the strategy file is normally written on init/selection */
      }
      const tunnelIssue = await this._tunnelConflictMessage();
      if (tunnelIssue) throw new Error(tunnelIssue);
      this._log(`Запускаем стратегию «${this._strategyLabel(strategy)}» (${strategy})…`, 'info');
      await this._privilegedAction('start');
      const started = await this.waitFor(async () => await this.detectRunning(), {
        timeoutMs: 15000,
        intervalMs: 400,
      });
      if (!started) {
        const diagnostics = this._serviceDiagnostics();
        throw new Error(
          [
            'Zapret не запустился. Попробуйте выбрать другую стратегию.',
            diagnostics ? `Вывод движка: ${diagnostics}` : '',
          ]
            .filter(Boolean)
            .join(' '),
        );
      }
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: true, progress: null, notice: null });
      this._log(`Обход включён. Активная стратегия: «${this._strategyLabel(strategy)}».`, 'info');
    } catch (error) {
      const running = await this.detectRunning().catch(() => false);
      this._setState({ phase: 'idle', running, progress: null });
      const message = this._friendlyError(
        error,
        running
          ? 'Обход уже был запущен ранее и продолжает работать.'
          : 'Запуск отменён. Чтобы включить обход, подтвердите запрос пароля администратора macOS.',
      );
      this._log(`Не удалось подключиться: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  async _disconnect() {
    this._setState({ notice: null, progress: null });
    this._setPhase('disconnecting');
    try {
      this._log('Останавливаем Zapret…', 'info');
      await this._privilegedAction('stop');
      const stopped = await this.waitFor(async () => !(await this.detectRunning()), {
        timeoutMs: 10000,
        intervalMs: 400,
      });
      if (!stopped) throw new Error('Процесс utunws всё ещё работает. Попробуйте ещё раз.');
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: false, progress: null, notice: null });
      this._log('Обход выключен.', 'info');
    } catch (error) {
      const running = await this.detectRunning().catch(() => true);
      this._setState({ phase: 'idle', running, progress: null });
      const message = this._friendlyError(
        error,
        'Отключение отменено. Подтвердите запрос пароля администратора macOS, чтобы остановить Zapret.',
      );
      this._log(`Не удалось отключиться: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  async selectStrategy(file) {
    if (this.state.strategyLocked || this.isBusy()) return this.getState();
    if (!this._normalizeStrategy(file)) return this.getState();
    if (file === this.state.strategy) return this.getState();

    const wasRunning = this.state.running;
    this.config.strategy = file;
    await this.saveConfig();
    try {
      await this._writeStateFile(path.join(this.dataRoot, 'selected-strategy'), file);
    } catch (error) {
      this._log(`Не удалось сохранить стратегию: ${error.message}`, 'warn');
    }

    if (!wasRunning) {
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ strategy: file, notice: null });
      this._log(`Выбрана стратегия «${this._strategyLabel(file)}» (${file}).`, 'info');
      return this.getState();
    }

    this._setState({ strategy: file, notice: null, progress: null });
    this._setPhase('connecting');
    try {
      this._log(`Переключаем стратегию на «${this._strategyLabel(file)}»…`, 'info');
      await this._syncTrafficLists({ silent: true });
      await this._privilegedAction('restart');
      const started = await this.waitFor(async () => await this.detectRunning(), {
        timeoutMs: 15000,
        intervalMs: 400,
      });
      if (!started) {
        const diagnostics = this._serviceDiagnostics();
        throw new Error(
          [
            'Zapret не запустился с выбранной стратегией.',
            diagnostics ? `Вывод движка: ${diagnostics}` : '',
          ]
            .filter(Boolean)
            .join(' '),
        );
      }
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: true, progress: null });
      this._log(`Стратегия изменена на «${this._strategyLabel(file)}». Обход активен.`, 'info');
      this._notify('info', `Стратегия «${this._strategyLabel(file)}» применена.`);
    } catch (error) {
      const running = await this.detectRunning().catch(() => false);
      this._setState({ phase: 'idle', running, progress: null });
      const message = this._friendlyError(
        error,
        'Смена стратегии отменена: подтвердите запрос пароля администратора macOS.',
      );
      this._log(`Ошибка смены стратегии: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  // ----------------------------------------------------------------- releases

  async _fetchLatestRelease(force = false) {
    if (!force && this._releaseCache && Date.now() - this._releaseCache.at < 60_000) {
      return this._releaseCache.value;
    }
    const release = await latestRelease(REPO);
    release.tag = cleanVersion(release.tag);
    if (!/^\d+(\.\d+)+/.test(release.tag)) {
      throw new Error('GitHub вернул некорректный номер версии.');
    }
    this._releaseCache = { at: Date.now(), value: release };
    return release;
  }

  _assetUrl(release) {
    const assets = release.assets || [];
    const exact = assets.find((a) => a.name === RELEASE_ASSET);
    const zip = assets.find((a) => /universal\.zip$/i.test(a.name || '')) || assets.find((a) => /\.zip$/i.test(a.name || ''));
    const asset = exact || zip;
    if (asset && asset.browser_download_url) return asset.browser_download_url;
    return `https://github.com/${REPO}/releases/download/${encodeURIComponent(release.tag)}/${RELEASE_ASSET}`;
  }

  async _downloadPayload(release, tmpDir) {
    const zipPath = path.join(tmpDir, 'ZapretMac.zip');
    const url = this._assetUrl(release);
    this._setState({
      progress: { stage: 'download', received: 0, total: 0, percent: 0 },
    });
    await downloadFile(url, zipPath, (p) => {
      this._setState({
        progress: {
          stage: 'download',
          received: p.received || 0,
          total: p.total || 0,
          percent: p.percent || 0,
        },
      });
    });
    this._setState({
      progress: { stage: 'extract', received: 0, total: 0, percent: 100 },
    });

    const zip = new AdmZip(zipPath);
    validateZipEntries(zip);
    const dest = path.join(tmpDir, 'payload');
    await fsp.mkdir(dest, { recursive: true });
    const marker = 'Payload/';
    for (const entry of zip.getEntries()) {
      const name = String(entry.entryName || '').replace(/\\/g, '/');
      const index = name.indexOf(marker);
      if (index < 0) continue;
      const rel = name.slice(index + marker.length);
      if (!rel || rel.split('/').some((part) => part === '..')) continue;
      const target = path.join(dest, rel);
      if (!path.resolve(target).startsWith(`${path.resolve(dest)}${path.sep}`)) continue;
      if (entry.isDirectory || name.endsWith('/')) {
        await fsp.mkdir(target, { recursive: true });
      } else {
        await fsp.mkdir(path.dirname(target), { recursive: true });
        await fsp.writeFile(target, entry.getData());
      }
    }
    await this._chmodPayload(dest);
    await fsp.writeFile(path.join(dest, 'VERSION'), `${release.tag}\n`, 'utf8');
    if (!this._payloadValid(dest)) {
      throw new Error('Архив обновления не содержит macOS-движок Zapret.');
    }
    return dest;
  }

  async update() {
    if (this.isBusy()) return this.getState();
    const wasRunning = this.state.running;
    this._setState({ notice: null, progress: null });
    this._setPhase('updating');

    const tmpDir = await makeTempDir('zapret-mac-update-');
    let backupDir = null;
    let swapped = false;
    try {
      const release = await this._fetchLatestRelease(true);
      const tag = release.tag;
      const current = this.state.version;
      if (current && compareVersions(tag, current) <= 0) {
        this._setState({
          phase: 'idle',
          latestVersion: tag,
          updateAvailable: false,
          lastChecked: nowIso(),
          progress: null,
        });
        this._log(`Обновление не требуется: установлена последняя версия ${current}.`, 'info');
        this._notify('info', `Установлена последняя версия Zapret — ${current}.`);
        return this.getState();
      }

      this._log(`Скачиваем Zapret macOS ${tag} с GitHub…`, 'info');
      const newPayload = await this._downloadPayload(release, tmpDir);
      this._setState({
        progress: { stage: 'install', received: 0, total: 0, percent: 100 },
      });

      backupDir = `${this.payloadDir}.bak`;
      await fsp.rm(backupDir, { recursive: true, force: true });
      await fsp.rename(this.payloadDir, backupDir);
      await fsp.rename(newPayload, this.payloadDir);
      swapped = true;
      await this._chmodPayload(this.payloadDir);
      await fsp.writeFile(path.join(this.payloadDir, 'VERSION'), `${tag}\n`, 'utf8');

      const meta = await this._readMeta();
      await this._writeMeta({
        ...meta,
        version: tag,
        installedAt: nowIso(),
        previousVersion: current || meta.previousVersion || null,
      });

      this.state.version = tag;
      this.state.latestVersion = tag;
      this.state.updateAvailable = false;
      this.state.lastChecked = nowIso();
      this.state.strategies = this._loadPayloadStrategies();
      if (!this._normalizeStrategy(this.state.strategy)) {
        this.state.strategy =
          this.state.strategies.find((s) => s.file === DEFAULT_STRATEGY)?.file ||
          this.state.strategies[0]?.file ||
          DEFAULT_STRATEGY;
      }
      this.config.strategy = this.state.strategy;
      try {
        await this._writeStateFile(path.join(this.dataRoot, 'selected-strategy'), this.state.strategy);
      } catch {
        /* best effort */
      }

      if (wasRunning) {
        this._log(`Перезапускаем Zapret ${tag}…`, 'info');
        await this._syncTrafficLists({ silent: true });
        await this._privilegedAction('start');
        const started = await this.waitFor(async () => await this.detectRunning(), {
          timeoutMs: 15000,
          intervalMs: 400,
        });
        if (!started) throw new Error('Zapret не запустился после обновления.');
      }

      await this._setTrafficNeedsRestart(false);
      await this.saveConfig();
      await this._refreshTrafficState();
      this._setState({
        installed: true,
        phase: 'idle',
        running: wasRunning ? true : this.state.running,
        latestVersion: tag,
        updateAvailable: false,
        progress: null,
      });
      const message = `Zapret macOS обновлён до версии ${tag}.`;
      this._log(message, 'info');
      this._notify('info', message);
      await fsp.rm(backupDir, { recursive: true, force: true }).catch(() => {});
      backupDir = null;
    } catch (error) {
      if (swapped && backupDir) {
        try {
          await fsp.rm(this.payloadDir, { recursive: true, force: true });
          await fsp.rename(backupDir, this.payloadDir);
          backupDir = null;
        } catch {
          /* keep backup for manual recovery */
        }
        await this._refreshInstalled().catch(() => {});
      }
      const running = await this.detectRunning().catch(() => false);
      this._setState({ phase: 'idle', running, progress: null });
      let message;
      if (error && error.code === 'MAC_AUTH_CANCELLED') {
        message = 'Обновление отменено: подтвердите запрос пароля администратора macOS.';
      } else {
        const raw = error?.message || '';
        message = /HTTP |timeout|network|fetch failed|ENOTFOUND|EAI_AGAIN|aborted/i.test(raw)
          ? friendlyNetworkError(error)
          : raw || 'Не удалось обновить Zapret.';
      }
      this._log(`Ошибка обновления: ${message}`, 'error');
      this._notify('error', message);
    } finally {
      await removeDirSafe(tmpDir);
    }
    return this.getState();
  }

  async checkForUpdates({ silent = false } = {}) {
    if (this.state.checking || this.isBusy()) return this.getState();
    this._setState({ checking: true });
    if (!silent) this._log('Проверяем обновления Zapret…', 'info');
    try {
      const release = await this._fetchLatestRelease(!silent);
      const latest = cleanVersion(release.tag);
      const installed = this.state.installed;
      const updateAvailable = Boolean(
        installed && this.state.version && compareVersions(latest, this.state.version) > 0,
      );
      this._setState({
        checking: false,
        latestVersion: latest,
        updateAvailable,
        lastChecked: nowIso(),
      });
      if (silent) {
        this._log(
          installed
            ? updateAvailable
              ? `Доступно обновление Zapret: ${this.state.version} → ${latest}.`
              : `Zapret ${this.state.version || ''}: обновлений нет (последняя — ${latest}).`
            : `Последняя версия Zapret на GitHub — ${latest}.`,
          'info',
        );
      } else if (updateAvailable) {
        this._log(`Доступно обновление ${this.state.version} → ${latest}.`, 'info');
        this._notify('info', `Доступно обновление Zapret: ${this.state.version} → ${latest}.`);
      } else {
        this._log(`Установлена последняя версия ${this.state.version}.`, 'info');
        this._notify('info', `Установлена последняя версия Zapret — ${this.state.version}.`);
      }
    } catch (error) {
      this._setState({ checking: false });
      const message = friendlyNetworkError(error);
      if (!silent) {
        this._log(`Не удалось проверить обновления: ${message}`, 'warn');
        this._notify('error', message);
      }
    }
    return this.getState();
  }
}

module.exports = {
  MacBackend,
  strategyLabelFromTsv,
  parseStrategiesTsv,
  shellQuote,
  appleScriptQuote,
  isAuthCancelled,
  RELEASE_ASSET,
  REPO,
  SYSTEM_DATA_ROOT,
  DAEMON_LABEL,
  CTL_PATH,
  SUDOERS_PATH,
};
