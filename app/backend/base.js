'use strict';

const { EventEmitter } = require('events');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { nowIso, sleep } = require('./util');
const { publicCatalog } = require('../traffic');

const MAX_LOGS = 250;

function defaultTrafficState() {
  return {
    supported: false,
    catalog: publicCatalog(),
    selectedApps: [],
    selectedSites: [],
    custom: [],
    activeDomains: [],
    listsPath: '',
    needsRestart: false,
    updatedAt: null,
  };
}

class BaseBackend extends EventEmitter {
  constructor(app, { platform, platformLabel, engineLabel, strategyLocked = false }) {
    super();
    this.app = app;
    this.userData = app.getPath('userData');
    this.configPath = path.join(this.userData, 'config.json');
    this.config = {};
    this._noticeSeq = 0;
    this._pollTimer = null;
    this._polling = false;

    this.state = {
      platform,
      platformLabel,
      engineLabel,
      phase: 'idle',
      checking: false,
      running: false,
      installed: false,
      version: null,
      latestVersion: null,
      updateAvailable: false,
      strategy: 'general.bat',
      strategies: [],
      strategyLocked,
      logs: [],
      notice: null,
      progress: null,
      installPath: '',
      lastChecked: null,
      diagnosing: false,
      diagnostics: null,
      traffic: defaultTrafficState(),
    };
  }

  getState() {
    const traffic = this.state.traffic || defaultTrafficState();
    const catalog = traffic.catalog || { apps: [], sites: [] };
    return {
      ...this.state,
      strategies: this.state.strategies.map((s) => ({ ...s })),
      logs: this.state.logs.map((l) => ({ ...l })),
      progress: this.state.progress ? { ...this.state.progress } : null,
      notice: this.state.notice ? { ...this.state.notice } : null,
      traffic: {
        ...traffic,
        catalog: {
          apps: (catalog.apps || []).map((item) => ({ ...item, domains: [...(item.domains || [])] })),
          sites: (catalog.sites || []).map((item) => ({ ...item, domains: [...(item.domains || [])] })),
        },
        selectedApps: [...(traffic.selectedApps || [])],
        selectedSites: [...(traffic.selectedSites || [])],
        custom: (traffic.custom || []).map((item) => ({
          ...item,
          domains: [...(item.domains || [])],
        })),
        activeDomains: [...(traffic.activeDomains || [])],
      },
      diagnostics: this.state.diagnostics
        ? {
            ...this.state.diagnostics,
            checks: (this.state.diagnostics.checks || []).map((c) => ({ ...c })),
            summary: this.state.diagnostics.summary ? { ...this.state.diagnostics.summary } : null,
          }
        : null,
    };
  }

  _emit() {
    this.emit('state', this.getState());
  }

  _setState(patch) {
    Object.assign(this.state, patch);
    this._emit();
  }

  _setPhase(phase) {
    if (this.state.phase !== phase) this._setState({ phase });
  }

  _log(text, level = 'info') {
    const entry = { time: nowIso(), level, text: String(text) };
    this.state.logs.push(entry);
    if (this.state.logs.length > MAX_LOGS) {
      this.state.logs.splice(0, this.state.logs.length - MAX_LOGS);
    }
    this._emit();
  }

  _notify(type, message) {
    this._noticeSeq += 1;
    this._setState({ notice: { id: this._noticeSeq, type, message } });
  }

  async loadConfig() {
    try {
      const raw = await fsp.readFile(this.configPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') this.config = parsed;
    } catch {
      this.config = {};
    }
  }

  async saveConfig() {
    try {
      await fsp.mkdir(path.dirname(this.configPath), { recursive: true });
      await fsp.writeFile(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (error) {
      this._log(`Не удалось сохранить настройки: ${error.message}`, 'warn');
    }
  }

  isBusy() {
    return this.state.phase !== 'idle';
  }

  startPolling(intervalMs = 2500) {
    if (this._pollTimer) return;
    this._pollTimer = setInterval(() => {
      this._poll().catch(() => {});
    }, intervalMs);
    if (this._pollTimer.unref) this._pollTimer.unref();
  }

  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  async _poll() {
    if (this._polling || this.isBusy()) return;
    this._polling = true;
    try {
      const actual = await this.detectRunning();
      if (actual !== this.state.running && !this.isBusy()) {
        this.state.running = actual;
        this._log(actual ? 'Zapret обнаружен в системе — обход активен.' : 'Zapret остановлен.', 'info');
        this._emit();
      }
    } catch {
      /* polling must never crash the app */
    } finally {
      this._polling = false;
    }
  }

  async waitFor(predicate, { timeoutMs = 15000, intervalMs = 500 } = {}) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      try {
        if (await predicate()) return true;
      } catch {
        /* retry */
      }
      await sleep(intervalMs);
    }
    return false;
  }

  // Interface to implement in subclasses:
  async init() {}
  async detectRunning() {
    return false;
  }
  async toggle() {}
  async update() {}
  async selectStrategy() {}
  async checkForUpdates() {}

  // "Через Zapret" traffic selection is implemented for Windows and macOS.
  _unsupportedTraffic() {
    return {
      ok: false,
      error: 'Выбор приложений и сайтов недоступен в Linux-версии Zapret Control.',
      state: this.getState(),
    };
  }

  async toggleTraffic() {
    return this._unsupportedTraffic();
  }
  async addCustomSite() {
    return this._unsupportedTraffic();
  }
  async setCustomDomains() {
    return this._unsupportedTraffic();
  }
  async removeCustom() {
    return this._unsupportedTraffic();
  }
  async addExeApp() {
    return this._unsupportedTraffic();
  }

  // ------------------------------------------------------------- diagnostics

  _diagnosticTargets() {
    return [
      { id: 'internet', label: 'Интернет', url: 'https://www.google.com/generate_204' },
      { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/' },
      { id: 'discord', label: 'Discord', url: 'https://discord.com/' },
    ];
  }

  async _probeTarget(target) {
    const started = Date.now();
    try {
      const response = await fetch(target.url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'ZapretControl/1.4.0' },
        signal: AbortSignal.timeout(8000),
      });
      const ms = Date.now() - started;
      try {
        await response.body?.cancel();
      } catch {
        /* ignore */
      }
      const ok = response.status >= 200 && response.status < 400;
      return {
        id: target.id,
        label: target.label,
        status: ok ? 'ok' : 'fail',
        detail: `HTTP ${response.status} · ${ms} мс`,
        ms,
      };
    } catch (error) {
      const ms = Date.now() - started;
      const cause = error?.cause?.code || '';
      let detail = 'соединение не установлено';
      if (error?.name === 'TimeoutError' || /timeout|aborted/i.test(String(error?.message || ''))) {
        detail = 'таймаут 8 с';
      } else if (cause) {
        detail = String(cause);
      }
      return {
        id: target.id,
        label: target.label,
        status: 'fail',
        detail,
        ms,
      };
    }
  }

  async diagnose() {
    if (this.state.diagnosing || this.isBusy()) return this.getState();
    this._setState({ diagnosing: true, notice: null });
    this._log('Проверяем соединение…', 'info');
    const started = Date.now();
    try {
      const engineCheck = this.state.installed
        ? {
            id: 'zapret',
            label: 'Zapret',
            status: this.state.running ? 'ok' : 'warn',
            detail: `${this.state.running ? 'активен' : 'выключен'}${this.state.version ? ` · v${this.state.version}` : ''}`,
            ms: null,
          }
        : {
            id: 'zapret',
            label: 'Zapret',
            status: 'fail',
            detail: 'не установлен',
            ms: null,
          };

      const probes = await Promise.all(this._diagnosticTargets().map((target) => this._probeTarget(target)));
      const [internet, youtube, discord] = probes;
      const checks = [engineCheck, internet, youtube, discord];

      let summary;
      if (internet.status !== 'ok') {
        summary = { tone: 'fail', text: 'Нет подключения к интернету. Проверьте сеть и попробуйте снова.' };
      } else if (youtube.status === 'ok' && discord.status === 'ok' && this.state.running) {
        summary = { tone: 'ok', text: 'Соединение в порядке: YouTube и Discord доступны, Zapret активен.' };
      } else if (youtube.status === 'ok' && discord.status === 'ok' && !this.state.running) {
        summary = { tone: 'info', text: 'Интернет работает, YouTube и Discord доступны. Обход выключен.' };
      } else if (this.state.running && /ENOTFOUND|EAI_AGAIN/i.test(String(youtube.detail || ''))) {
        summary = {
          tone: 'warn',
          text: 'YouTube не находится в DNS (ENOTFOUND). Похоже, провайдер блокирует DNS: перезапустите Zapret Control или укажите DNS 9.9.9.9 в настройках сети.',
        };
      } else if (this.state.running) {
        summary = {
          tone: 'warn',
          text: 'Часть сервисов недоступна. Попробуйте выбрать другую стратегию Zapret и проверьте снова.',
        };
      } else {
        summary = {
          tone: 'warn',
          text: 'YouTube или Discord недоступны. Включите обход и проверьте соединение снова.',
        };
      }

      const diagnostics = {
        at: nowIso(),
        durationMs: Date.now() - started,
        checks,
        summary,
      };
      this._setState({ diagnosing: false, diagnostics });
      const brief = checks
        .map((check) => {
          if (check.status === 'ok') return `${check.label} — ОК${check.ms != null ? ` (${check.ms} мс)` : ''}`;
          if (check.status === 'warn') return `${check.label} — ${check.detail}`;
          return `${check.label} — ошибка (${check.detail})`;
        })
        .join(', ');
      this._log(
        `Диагностика: ${brief}.`,
        summary.tone === 'ok' || summary.tone === 'info' ? 'info' : 'warn',
      );
      return this.getState();
    } catch (error) {
      this._setState({ diagnosing: false });
      this._log(`Не удалось выполнить диагностику: ${error.message}`, 'error');
      return this.getState();
    }
  }
}

module.exports = { BaseBackend };
