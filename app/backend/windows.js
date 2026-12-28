'use strict';

const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { BaseBackend } = require('./base');
const {
  sleep,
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
  matchExe,
  mergeManagedBlock,
  normalizeTrafficConfig,
} = require('../traffic');

const REPO = 'Flowseal/zapret-discord-youtube';
const DEFAULT_STRATEGY = 'general (FAKE TLS AUTO ALT3).bat';
const USER_LIST_NAME = 'list-general-user.txt';
const ZIP_NAMES = ['winws2.exe', 'winws.exe'];
const RUN_BAT_NAME = '.zapret-control-run.bat';
const LAUNCH_LOG_NAME = '.zapret-control-last.log';
const LAUNCH_LOG_LIMIT = 4;

function isPlainAsciiPath(p) {
  return typeof p === 'string' && /^[\x20-\x7E]+$/.test(p) && !/\s/.test(p);
}

/**
 * Flowseal strategy .bat files launch winws2 via `start "title" /min "%BIN%winws2.exe" ...`,
 * which detaches the process and hides its output. Rewriting that line to run winws2 in the
 * foreground lets us capture its log and show the real error if it fails to start.
 */
function transformForegroundBat(text) {
  const re = /^([ \t]*)start\s+"[^"\r\n]*"\s+\/min\s+(?=[^\r\n]*winws(?:2)?\.exe)/im;
  if (!re.test(text)) return null;
  return text.replace(re, '$1');
}

function strategyLabel(file) {
  let raw = String(file)
    .replace(/^general/i, '')
    .replace(/\.bat$/i, '')
    .trim();
  if (!raw) return 'Базовая';
  raw = raw.replace(/^\((.*)\)$/, '$1').trim();
  raw = raw.replace(/^ALT\s*(\d+)$/i, 'ALT $1');
  if (/^alt$/i.test(raw)) return 'ALT';
  if (/^exp$/i.test(raw)) return 'EXP';
  return raw;
}

function altNumber(match) {
  const raw = match[1];
  if (raw === undefined) return 0;
  if (raw === '') return 1;
  return parseInt(raw, 10);
}

function strategyRank(file) {
  const lower = file.toLowerCase();
  if (lower === 'general.bat') return 0;
  let m = lower.match(/^general \(alt(\d*)\)\.bat$/);
  if (m) return 10 + (m[1] ? parseInt(m[1], 10) : 1);
  m = lower.match(/^general \(simple fake(?: alt(\d*))?\)\.bat$/);
  if (m) return 100 + altNumber(m);
  m = lower.match(/^general \(fake tls auto(?: alt(\d*))?\)\.bat$/);
  if (m) return 200 + altNumber(m);
  if (lower.includes('exp')) return 300;
  return 400;
}

function sortStrategies(files) {
  return files.slice().sort((a, b) => {
    const d = strategyRank(a) - strategyRank(b);
    return d !== 0 ? d : a.localeCompare(b, 'en');
  });
}

function pickDefaultStrategy(strategies) {
  const list = Array.isArray(strategies) ? strategies : [];
  const find = (name) => {
    const lower = String(name).toLowerCase();
    return list.find((s) => s.file && s.file.toLowerCase() === lower)?.file || null;
  };
  return find(DEFAULT_STRATEGY) || find('general.bat') || list[0]?.file || 'general.bat';
}

function validateZipEntries(zip) {
  for (const entry of zip.getEntries()) {
    const name = String(entry.entryName || '').replace(/\\/g, '/');
    if (!name) continue;
    if (name.startsWith('/') || /^[a-zA-Z]:/.test(name)) {
      throw new Error('Архив содержит недопустимый путь.');
    }
    if (name.split('/').some((part) => part === '..')) {
      throw new Error('Архив содержит недопустимый путь.');
    }
  }
}

function findExtractedRoot(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('__MACOSX'));
  if (entries.length === 1 && entries[0].isDirectory()) {
    return path.join(dir, entries[0].name);
  }
  return dir;
}

function encodePowerShell(script) {
  return Buffer.from(script, 'utf16le').toString('base64');
}

function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

class WindowsBackend extends BaseBackend {
  constructor(app) {
    const build = Number(String(os.release()).split('.')[2] || 0);
    super(app, {
      platform: 'win32',
      platformLabel: build >= 22000 ? 'Windows 11' : 'Windows',
      engineLabel: 'winws2',
      strategyLocked: false,
    });

    const localCandidate = process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'ZapretControl', 'zapret')
      : '';
    if (isPlainAsciiPath(localCandidate)) {
      this.zapretDir = localCandidate;
    } else {
      const programData = process.env.ProgramData || 'C:\\ProgramData';
      this.zapretDir = path.join(programData, 'ZapretControl', 'zapret');
    }

    this.metaPath = path.join(this.userData, 'install-meta.json');
    this._releaseCache = null;
    this._lastLaunchLog = path.join(this.zapretDir, LAUNCH_LOG_NAME);
    this.state.installPath = this.zapretDir;
    this._traffic = { apps: [], sites: [], custom: [] };
    this._trafficNeedsRestart = false;
    this._customSeq = 0;
    this._refreshTrafficState();
  }

  async init() {
    await this.loadConfig();
    this.state.strategy = this.config.strategy || DEFAULT_STRATEGY;
    this._loadTrafficConfig();
    await this._refreshInstalled();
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
        `Найден Zapret${this.state.version ? ` ${this.state.version}` : ''}: ${this.zapretDir}`,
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
      this._log('Zapret ещё не установлен — он будет скачан при первом подключении.', 'info');
    }
  }

  // ---------------------------------------------------------- "Через Zapret"

  _trafficDir() {
    return path.join(this.zapretDir, 'lists');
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
    return (
      this._traffic.apps.length + this._traffic.sites.length + this._traffic.custom.length
    );
  }

  _trafficSummary() {
    const apps = this._traffic.apps.length + this._traffic.custom.filter((c) => c.kind === 'app').length;
    const sites = this._traffic.sites.length + this._traffic.custom.filter((c) => c.kind === 'site').length;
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
    if (!exists && !this.state.installed && !pathExists(listsDir)) {
      return { ok: true, path: listPath, count: domains.length, changed: false, skipped: true };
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

  async _saveTrafficChange(previousSignature) {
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
        } else if (!this.state.installed) {
          this._log(`${logText}. Список применится после установки Zapret.`, 'info');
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
    // A site typed by hand may belong to an existing preset (for example soundcloud.com).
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
    const matches = (list, isApp) => list.find((id) => {
      const preset = findPreset(id);
      return preset && (isApp ? APP_PRESETS.includes(preset) : SITE_PRESETS.includes(preset)) && preset.domains.includes(domain);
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

  async addExeApp(filePath, fileName) {
    if (typeof filePath !== 'string' || !filePath.trim() || filePath.length > 2000) {
      return this._trafficError('Не удалось прочитать путь к приложению.');
    }
    const safePath = filePath.trim();
    const baseName = String(fileName || safePath.split(/[\\/]/).pop() || '').trim().slice(0, 160);
    if (!/\.exe$/i.test(baseName)) {
      return this._trafficError('Выберите файл приложения с расширением .exe.');
    }
    const existing = this._traffic.custom.find(
      (item) => item.kind === 'app' && item.exeName && item.exeName.toLowerCase() === baseName.toLowerCase() &&
        (!item.exePath || item.exePath.toLowerCase() === safePath.toLowerCase()),
    );
    const preset = matchExe(baseName, safePath);
    if (preset) {
      if (this._traffic.apps.includes(preset.id)) {
        return {
          ok: true,
          error: null,
          message: `${baseName} уже добавлен как «${preset.label}».`,
          state: this.getState(),
        };
      }
      const before = this._trafficSignature();
      this._traffic.apps.push(preset.id);
      const result = await this._trafficChanged(before, `Через Zapret: ${baseName} распознан как «${preset.label}»`);
      return { ...result, message: `${baseName} → ${preset.label}` };
    }
    if (existing) {
      return {
        ok: true,
        error: null,
        message: `${baseName} уже добавлен — укажите его домены.`,
        customId: existing.id,
        state: this.getState(),
      };
    }
    const before = this._trafficSignature();
    const label = baseName.replace(/\.exe$/i, '') || baseName;
    const id = this._nextCustomId('app');
    this._traffic.custom.push({
      id,
      kind: 'app',
      label,
      domains: [],
      exeName: baseName,
      exePath: safePath,
    });
    const result = await this._trafficChanged(
      before,
      `Через Zapret: ${baseName} не найден в каталоге — укажите домены приложения`,
    );
    return { ...result, message: `Добавьте домены для ${baseName}`, customId: id };
  }

  // ---------------------------------------------------------------- detection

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

  _scanStrategies() {
    if (!pathExists(this.zapretDir)) return [];
    try {
      const files = fs
        .readdirSync(this.zapretDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && /^general.*\.bat$/i.test(entry.name))
        .map((entry) => entry.name);
      return sortStrategies(files).map((file) => ({
        file,
        label: strategyLabel(file),
        description: file,
      }));
    } catch {
      return [];
    }
  }

  async _refreshInstalled() {
    const hasEngine = pathExists(path.join(this.zapretDir, 'bin', 'winws2.exe'));
    const hasService = pathExists(path.join(this.zapretDir, 'service.bat'));
    const installed = hasEngine && hasService;
    let version = null;
    if (installed) {
      const meta = await this._readMeta();
      version = meta.version ? cleanVersion(meta.version) : null;
    }

    const strategies = installed ? this._scanStrategies() : [];
    let strategy = this.state.strategy;
    if (strategies.length > 0 && !strategies.some((s) => s.file === strategy)) {
      strategy = pickDefaultStrategy(strategies);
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
      installPath: this.zapretDir,
    });
  }

  async getWinwsPids() {
    const result = await runCommand('tasklist.exe', ['/NH', '/FO', 'CSV'], { timeout: 10000 });
    if (result.code !== 0) return [];
    const pids = [];
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = line.trim().match(/^"([^"]+)","(\d+)"/);
      if (!match) continue;
      if (ZIP_NAMES.includes(match[1].toLowerCase())) pids.push(Number(match[2]));
    }
    return pids;
  }

  async detectRunning() {
    const pids = await this.getWinwsPids();
    return pids.length > 0;
  }

  // --------------------------------------------------------------- powershell

  async _runElevated(script, { timeout = 90000 } = {}) {
    const inner = `$ErrorActionPreference='Stop'; try { ${script} } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }`;
    const encoded = encodePowerShell(inner);
    const wrapper =
      `$ErrorActionPreference='Stop'; try { ` +
      `$p = Start-Process -FilePath 'powershell.exe' ` +
      `-ArgumentList '-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand','${encoded}' ` +
      `-Verb RunAs -WindowStyle Hidden -PassThru -Wait; exit $p.ExitCode ` +
      `} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }`;
    const result = await runCommand(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodePowerShell(wrapper)],
      { timeout },
    );
    if (result.code !== 0) {
      const message = `${result.stderr}\n${result.stdout}`.trim();
      if (/canceled|cancelled|отменен|отменён|0x800704c7|\b1223\b/i.test(message)) {
        const error = new Error('UAC_CANCELLED');
        error.code = 'UAC_CANCELLED';
        throw error;
      }
      if (!message) {
        throw new Error('Не удалось запустить действие от администратора. Попробуйте ещё раз.');
      }
      throw new Error(message);
    }
    return result;
  }

  async _stopProcesses() {
    const script = `
      $procs = Get-Process -Name 'winws2','winws' -ErrorAction SilentlyContinue
      if ($procs) {
        $procs | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 500
      }
    `;
    await this._runElevated(script, { timeout: 45000 });
  }

  _readLaunchLog(maxChars = 400) {
    try {
      if (!pathExists(this._lastLaunchLog)) return '';
      const raw = fs.readFileSync(this._lastLaunchLog, 'utf8');
      const lines = raw
        .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
        .split(/\r?\n/)
        .map((line) => line.replace(/\s+$/, ''))
        .filter((line) => line.trim().length > 0);
      if (!lines.length) return '';
      let text = lines.slice(-LAUNCH_LOG_LIMIT).join(' · ');
      if (text.length > maxChars) text = `…${text.slice(-(maxChars - 1))}`;
      return text;
    } catch {
      return '';
    }
  }

  _launchFailure(fallback) {
    const details = this._readLaunchLog();
    if (!details) return fallback;
    this._log(`Вывод запуска Zapret: ${details}`, 'warn');
    // A stale WinDivert service (pointing to a removed folder) or an antivirus that
    // deleted WinDivert64.sys both surface as "The system cannot find the path specified".
    if (/windivert:[^\r\n]*(cannot find the path|не удается найти указанный путь)/i.test(details)) {
      return 'WinDivert не смог запуститься: служба WinDivert указывает на старый путь или антивирус удалил WinDivert64.sys. Перезапустите Zapret; если не поможет — переустановите его и добавьте папку Zapret в исключения антивируса.';
    }
    // Keep the notice compact; the full output stays in the log modal.
    const brief = details.length > 150 ? `…${details.slice(-149)}` : details;
    return `${fallback} ${brief}`;
  }

  async _launchStrategy(strategyFile) {
    const safeFile = this.state.strategies.some((s) => s.file === strategyFile)
      ? strategyFile
      : pickDefaultStrategy(this.state.strategies);
    // Only the directory has to be ASCII without spaces (Flowseal's bats use %~dp0 unquoted).
    // Strategy filenames themselves contain spaces and parentheses, e.g. "general (ALT).bat".
    if (!isPlainAsciiPath(this.zapretDir)) {
      throw new Error('Путь к Zapret содержит пробелы или не-ASCII символы. Переустановите Zapret.');
    }
    const batPath = path.join(this.zapretDir, safeFile);
    if (!pathExists(batPath)) {
      throw new Error(`Файл стратегии не найден: ${safeFile}`);
    }
    // WinDivert must live next to the engine executable (bin/winws2.exe in Flowseal 2.0.0):
    // WinDivert.dll looks for WinDivert64.sys in its own directory. Mixed layouts (engine in
    // bin/, WinDivert in the root or vice versa) fail with "The system cannot find the path
    // specified", so repair them by copying the pair next to the engine.
    const engineDir = pathExists(path.join(this.zapretDir, 'bin', 'winws2.exe'))
      ? path.join(this.zapretDir, 'bin')
      : this.zapretDir;
    const otherDir = engineDir === this.zapretDir ? path.join(this.zapretDir, 'bin') : this.zapretDir;
    for (const name of ['WinDivert.dll', 'WinDivert64.sys']) {
      const target = path.join(engineDir, name);
      if (!pathExists(target)) {
        const alt = path.join(otherDir, name);
        if (pathExists(alt)) {
          try {
            await fsp.copyFile(alt, target);
          } catch {
            /* reported below if still missing */
          }
        }
      }
      let size = 0;
      try {
        size = fs.statSync(target).size;
      } catch {
        /* missing */
      }
      if (size <= 0) {
        throw new Error(
          `Не найден файл ${engineDir === this.zapretDir ? '' : 'bin/'}${name}. Обычно его удаляет антивирус — переустановите Zapret и добавьте его папку в исключения.`,
        );
      }
    }

    // Run a foreground copy of the bat (when the format is recognised) so its stdout/stderr
    // goes to the launch log and can be shown to the user if winws2 fails to start.
    const runBatPath = path.join(this.zapretDir, RUN_BAT_NAME);
    const logPath = path.join(this.zapretDir, LAUNCH_LOG_NAME);
    let launchBat = batPath;
    let foreground = false;
    try {
      const source = await fsp.readFile(batPath, 'utf8');
      const transformed = transformForegroundBat(source);
      if (transformed) {
        await fsp.writeFile(runBatPath, transformed, 'utf8');
        launchBat = runBatPath;
        foreground = true;
      }
    } catch {
      launchBat = batPath;
    }

    const common = `
      $bat = ${psQuote(launchBat)}
      $dir = ${psQuote(this.zapretDir)}
      $log = ${psQuote(logPath)}
      Remove-Item -LiteralPath $log -Force -ErrorAction SilentlyContinue
      foreach ($svcName in @('WinDivert', 'WinDivert14')) {
        & sc.exe query $svcName *> $null
        if ($LASTEXITCODE -eq 0) {
          & sc.exe stop $svcName *> $null
          Start-Sleep -Milliseconds 350
          & sc.exe delete $svcName *> $null
        }
      }
      Start-Sleep -Milliseconds 250
    `;
    const launch = foreground
      ? `
      $argLine = '/d /s /c ""' + $bat + '" > "' + $log + '" 2>&1"'
      Start-Process -FilePath $env:ComSpec -ArgumentList $argLine -WorkingDirectory $dir -WindowStyle Hidden
    `
      : `
      Start-Process -FilePath $env:ComSpec -ArgumentList '/d','/s','/c',('""' + $bat + '""') -WorkingDirectory $dir -WindowStyle Hidden | Out-Null
    `;
    this._lastLaunchLog = logPath;
    await this._runElevated(common + launch, { timeout: 120000 });
  }

  // ------------------------------------------------------------------ releases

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
    const asset = (release.assets || []).find((a) => /\.zip$/i.test(a.name || ''));
    if (asset && asset.browser_download_url) return asset.browser_download_url;
    const tag = encodeURIComponent(release.tag);
    return `https://github.com/${REPO}/releases/download/${tag}/zapret-discord-youtube-${tag}.zip`;
  }

  // ------------------------------------------------------------------ install

  async _collectPreserved(zapretDir) {
    const preserved = { lists: [], serviceDir: null };
    const listsDir = path.join(zapretDir, 'lists');
    if (pathExists(listsDir)) {
      try {
        for (const entry of await fsp.readdir(listsDir, { withFileTypes: true })) {
          if (entry.isFile() && /user.*\.txt$/i.test(entry.name)) {
            preserved.lists.push(path.join(listsDir, entry.name));
          }
        }
      } catch {
        /* ignore */
      }
    }
    const serviceDir = path.join(zapretDir, '.service');
    if (pathExists(serviceDir)) preserved.serviceDir = serviceDir;
    return preserved;
  }

  async _applyPreserved(sourceRoot, preserved) {
    const targetLists = path.join(sourceRoot, 'lists');
    await fsp.mkdir(targetLists, { recursive: true });
    for (const file of preserved.lists) {
      try {
        await fsp.copyFile(file, path.join(targetLists, path.basename(file)));
      } catch (error) {
        this._log(`Не удалось сохранить пользовательский список ${path.basename(file)}: ${error.message}`, 'warn');
      }
    }
    if (preserved.serviceDir) {
      try {
        await fsp.cp(preserved.serviceDir, path.join(sourceRoot, '.service'), {
          recursive: true,
          force: true,
        });
      } catch (error) {
        this._log(`Не удалось сохранить настройки service.bat: ${error.message}`, 'warn');
      }
    }
    // The app checks for updates itself. Disable Flowseal's checker, which opens a browser tab.
    await fsp.rm(path.join(sourceRoot, 'utils', 'check_updates.enabled'), { force: true }).catch(() => {});
  }

  async _renameRetry(from, to) {
    let lastError;
    for (let i = 0; i < 6; i += 1) {
      try {
        await fsp.rename(from, to);
        return;
      } catch (error) {
        lastError = error;
        if (error.code === 'EEXIST' || error.code === 'ENOTEMPTY') {
          await fsp.rm(to, { recursive: true, force: true }).catch(() => {});
        }
        await sleep(300);
      }
    }
    throw lastError;
  }

  async _installRelease(release, { isUpdate }) {
    const tag = cleanVersion(release.tag);
    const tmpDir = await makeTempDir('zapret-control-');
    const zipPath = path.join(tmpDir, 'zapret.zip');
    const extractDir = path.join(tmpDir, 'extract');
    let stagingDir = null;
    let backupDir = null;

    try {
      this._log(`${isUpdate ? 'Скачиваем обновление' : 'Скачиваем Zapret'} ${tag} с GitHub…`, 'info');
      this._setState({ progress: { stage: 'download', percent: 0, received: 0, total: 0 } });

      const url = this._assetUrl(release);
      try {
        await downloadFile(url, zipPath, (p) => {
          this._setState({ progress: { stage: 'download', ...p } });
        });
      } catch (error) {
        // If the release asset name does not follow the usual pattern, ask the API for the real URL.
        if (error.status === 404 && !(release.assets || []).length) {
          const detailed = await latestRelease(REPO);
          const asset = (detailed.assets || []).find((a) => /\.zip$/i.test(a.name || ''));
          if (!asset) throw error;
          await downloadFile(asset.browser_download_url, zipPath, (p) => {
            this._setState({ progress: { stage: 'download', ...p } });
          });
        } else {
          throw error;
        }
      }

      this._setState({ progress: { stage: 'extract', percent: 100, received: 0, total: 0 } });
      this._log('Распаковываем архив…', 'info');

      const zip = new AdmZip(zipPath);
      validateZipEntries(zip);
      await fsp.mkdir(extractDir, { recursive: true });
      zip.extractAllTo(extractDir, true);
      const sourceRoot = findExtractedRoot(extractDir);

      if (
        !pathExists(path.join(sourceRoot, 'bin', 'winws2.exe')) ||
        !pathExists(path.join(sourceRoot, 'service.bat'))
      ) {
        throw new Error('Архив Zapret выглядит неполным: не найден winws2.exe или service.bat.');
      }

      const preserved = this.state.installed
        ? await this._collectPreserved(this.zapretDir)
        : { lists: [], serviceDir: null };
      await this._applyPreserved(sourceRoot, preserved);

      const parent = path.dirname(this.zapretDir);
      this._setState({ progress: { stage: 'install', percent: 100, received: 0, total: 0 } });
      try {
        await fsp.mkdir(parent, { recursive: true });
      } catch (error) {
        if (error.code === 'EACCES' || error.code === 'EPERM') {
          throw new Error(
            `Нет прав на запись в ${parent}. Запустите Zapret Control от имени администратора.`,
          );
        }
        throw error;
      }

      stagingDir = path.join(parent, `.zapret-staging-${Date.now()}`);
      await fsp.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
      await fsp.cp(sourceRoot, stagingDir, { recursive: true });

      backupDir = `${this.zapretDir}.backup-${Date.now()}`;
      if (pathExists(this.zapretDir)) {
        await this._renameRetry(this.zapretDir, backupDir);
      }
      await this._renameRetry(stagingDir, this.zapretDir);
      stagingDir = null;

      if (backupDir && pathExists(backupDir)) {
        await fsp.rm(backupDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 }).catch((error) => {
          this._log(`Старая версия осталась в ${backupDir}: ${error.message}`, 'warn');
        });
        backupDir = null;
      }

      const meta = await this._readMeta();
      await this._writeMeta({
        ...meta,
        version: tag,
        installedAt: nowIso(),
        previousVersion: isUpdate ? this.state.version : meta.previousVersion || null,
      });

      this.state.installed = true;
      this.state.version = tag;
      this.state.latestVersion = tag;
      this.state.updateAvailable = false;
      this.state.lastChecked = nowIso();
      this.state.strategies = this._scanStrategies();
      if (!this.state.strategies.some((s) => s.file === this.state.strategy)) {
        this.state.strategy = pickDefaultStrategy(this.state.strategies);
      }
      await this._syncTrafficLists({ silent: true });
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({});
    } finally {
      if (stagingDir) await removeDirSafe(stagingDir);
      if (backupDir && pathExists(backupDir) && !pathExists(this.zapretDir)) {
        // Extremely unlikely, but never leave the user without an installation after a failed swap.
        await this._renameRetry(backupDir, this.zapretDir).catch(() => {});
      }
      await removeDirSafe(tmpDir);
    }
  }

  // ------------------------------------------------------------------ actions

  _friendlyError(error, fallback) {
    if (error && error.code === 'UAC_CANCELLED') return fallback;
    return error?.message || fallback;
  }

  async toggle() {
    if (this.isBusy()) return this.getState();
    if (this.state.checking) {
      // A background update check must not delay connecting.
    }
    if (this.state.running) return this._disconnect();
    return this._connect();
  }

  async _connect() {
    this._setState({ notice: null, progress: null });
    this._setPhase('connecting');
    try {
      if (!this.state.installed) {
        this._setPhase('installing');
        this._log('Zapret не установлен — скачиваем последнюю версию…', 'info');
        const release = await this._fetchLatestRelease(true);
        await this._installRelease(release, { isUpdate: false });
        this._log(`Zapret ${this.state.version} установлен в ${this.zapretDir}.`, 'info');
        this._setPhase('connecting');
      }

      if (await this.detectRunning()) {
        this._log('Останавливаем уже запущенный Zapret…', 'info');
        await this._stopProcesses();
        await this.waitFor(async () => !(await this.detectRunning()), { timeoutMs: 8000, intervalMs: 350 });
      }

      const strategy = this.state.strategies.some((s) => s.file === this.state.strategy)
        ? this.state.strategy
        : pickDefaultStrategy(this.state.strategies);
      this._log(`Запускаем стратегию «${strategyLabel(strategy)}» (${strategy})…`, 'info');
      await this._launchStrategy(strategy);

      const started = await this.waitFor(async () => (await this.getWinwsPids()).length > 0, {
        timeoutMs: 15000,
        intervalMs: 450,
      });
      if (!started) {
        throw new Error(
          this._launchFailure(
            'Zapret не запустился. Попробуйте выбрать другую стратегию или перезапустить программу.',
          ),
        );
      }

      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: true, progress: null, notice: null });
      this._log(`Обход включён. Активная стратегия: «${strategyLabel(strategy)}».`, 'info');
    } catch (error) {
      let running = false;
      try {
        running = await this.detectRunning();
      } catch {
        /* ignore */
      }
      this._setState({ phase: 'idle', running, progress: null });
      let message;
      if (error && error.code === 'UAC_CANCELLED') {
        message = running
          ? 'Обход уже был запущен ранее и продолжает работать.'
          : 'Запуск отменён. Чтобы включить обход, подтвердите запрос администратора Windows.';
      } else {
        const raw = error?.message || '';
        message = /HTTP |timeout|network|fetch failed|ENOTFOUND|EAI_AGAIN|aborted/i.test(raw)
          ? friendlyNetworkError(error)
          : raw || 'Не удалось запустить Zapret.';
      }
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
      await this._stopProcesses();
      const stopped = await this.waitFor(async () => !(await this.detectRunning()), {
        timeoutMs: 10000,
        intervalMs: 400,
      });
      if (!stopped) throw new Error('Процесс Zapret всё ещё работает. Попробуйте ещё раз.');
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: false, progress: null, notice: null });
      this._log('Обход выключен.', 'info');
    } catch (error) {
      let running = true;
      try {
        running = await this.detectRunning();
      } catch {
        /* ignore */
      }
      this._setState({ phase: 'idle', running, progress: null });
      const message = this._friendlyError(
        error,
        'Отключение отменено. Подтвердите запрос администратора Windows, чтобы остановить Zapret.',
      );
      this._log(`Не удалось отключиться: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  async update() {
    if (this.isBusy()) return this.getState();
    const wasInstalled = this.state.installed;
    const wasRunning = this.state.running;
    this._setState({ notice: null, progress: null });
    this._setPhase(wasInstalled ? 'updating' : 'installing');

    try {
      const release = await this._fetchLatestRelease(true);
      const tag = release.tag;
      const current = this.state.version;

      if (wasInstalled && current && compareVersions(tag, current) <= 0) {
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

      if (wasRunning) {
        this._log('Останавливаем Zapret на время обновления…', 'info');
        await this._stopProcesses();
        const stopped = await this.waitFor(async () => !(await this.detectRunning()), {
          timeoutMs: 10000,
          intervalMs: 400,
        });
        if (!stopped) throw new Error('Не удалось остановить Zapret перед обновлением.');
        this._setState({ running: false });
      }

      await this._installRelease(release, { isUpdate: wasInstalled });

      if (wasRunning) {
        this._log('Возвращаем Zapret в работу с новой версией…', 'info');
        await this._launchStrategy(this.state.strategy);
        const started = await this.waitFor(async () => (await this.detectRunning()), {
          timeoutMs: 15000,
          intervalMs: 450,
        });
        if (!started) {
          throw new Error(
            this._launchFailure('Zapret обновлён, но не запустился автоматически. Нажмите «Подключить».'),
          );
        }
      }

      const running = await this.detectRunning().catch(() => false);
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({
        phase: 'idle',
        running,
        progress: null,
        updateAvailable: false,
        latestVersion: tag,
        lastChecked: nowIso(),
      });
      const message = wasInstalled
        ? `Zapret обновлён до версии ${tag}.`
        : `Zapret ${tag} установлен.`;
      this._log(message, 'info');
      this._notify('info', message);
    } catch (error) {
      let running = false;
      try {
        running = await this.detectRunning();
      } catch {
        /* ignore */
      }
      this._setState({ phase: 'idle', running, progress: null });

      // If an update failed after stopping a working Zapret, try to bring the old version back.
      if (wasRunning && !running && this.state.installed) {
        try {
          this._log('Пробуем вернуть Zapret в работу…', 'info');
          await this._launchStrategy(this.state.strategy);
          running = await this.waitFor(async () => await this.detectRunning(), {
            timeoutMs: 12000,
            intervalMs: 450,
          });
          this._setState({ running });
        } catch {
          /* reported below */
        }
      }

      const message =
        error && error.code === 'UAC_CANCELLED'
          ? 'Действие отменено: нужно подтвердить запрос администратора Windows.'
          : /HTTP |timeout|network|fetch failed|ENOTFOUND|EAI_AGAIN|aborted/i.test(
                String(error?.message || ''),
              )
            ? friendlyNetworkError(error)
            : error?.message || 'Не удалось установить Zapret.';
      this._log(`Ошибка установки/обновления: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  async selectStrategy(file) {
    if (this.state.strategyLocked || this.isBusy()) return this.getState();
    if (!this.state.strategies.some((s) => s.file === file)) return this.getState();
    if (file === this.state.strategy) return this.getState();

    const wasRunning = this.state.running;
    this.config.strategy = file;
    await this.saveConfig();

    if (!wasRunning) {
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ strategy: file, notice: null });
      this._log(`Выбрана стратегия «${strategyLabel(file)}» (${file}).`, 'info');
      return this.getState();
    }

    this._setState({ strategy: file, notice: null, progress: null });
    this._setPhase('connecting');
    try {
      this._log(`Переключаем стратегию на «${strategyLabel(file)}»…`, 'info');
      await this._stopProcesses();
      const stopped = await this.waitFor(async () => !(await this.detectRunning()), {
        timeoutMs: 9000,
        intervalMs: 350,
      });
      if (!stopped) throw new Error('Не удалось остановить Zapret перед сменой стратегии.');
      await this._launchStrategy(file);
      const started = await this.waitFor(async () => await this.detectRunning(), {
        timeoutMs: 15000,
        intervalMs: 450,
      });
      if (!started) throw new Error(this._launchFailure('Zapret не запустился с выбранной стратегией.'));
      await this._setTrafficNeedsRestart(false);
      this._refreshTrafficState();
      this._setState({ phase: 'idle', running: true, progress: null });
      this._log(`Стратегия изменена на «${strategyLabel(file)}». Обход активен.`, 'info');
      this._notify('info', `Стратегия «${strategyLabel(file)}» применена.`);
    } catch (error) {
      const running = await this.detectRunning().catch(() => false);
      this._setState({ phase: 'idle', running, progress: null });
      const message =
        error && error.code === 'UAC_CANCELLED'
          ? 'Смена стратегии отменена: подтвердите запрос администратора Windows.'
          : error?.message || 'Не удалось применить стратегию.';
      this._log(`Ошибка смены стратегии: ${message}`, 'error');
      this._notify('error', message);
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
      } else if (!installed) {
        this._log(`Доступна версия Zapret ${latest}.`, 'info');
        this._notify('info', `Доступна версия Zapret ${latest}. Нажмите «Подключить» — установим автоматически.`);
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
  WindowsBackend,
  strategyLabel,
  sortStrategies,
  isPlainAsciiPath,
  validateZipEntries,
  transformForegroundBat,
};
