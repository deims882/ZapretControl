'use strict';

const fs = require('fs');
const path = require('path');
const { BaseBackend } = require('./base');
const {
  pathExists,
  runCommand,
  compareVersions,
  cleanVersion,
  nowIso,
  latestRelease,
  friendlyNetworkError,
} = require('./util');

const UPSTREAM_REPO = 'bol-van/zapret';
const SERVICE = 'zapret.service';
const ZAPRET_HOME = '/opt/zapret';

class LinuxBackend extends BaseBackend {
  constructor(app) {
    super(app, {
      platform: 'linux',
      platformLabel: 'Linux',
      engineLabel: 'nfqws',
      strategyLocked: true,
    });
    this.state.strategy = 'system';
    this.state.strategies = [
      { file: 'system', label: 'Системная конфигурация', description: `${ZAPRET_HOME}/config` },
    ];
    this.state.installPath = ZAPRET_HOME;
    this._releaseCache = null;
  }

  _installed() {
    return pathExists(path.join(ZAPRET_HOME, 'init.d', 'sysv', 'zapret'));
  }

  async _detectVersion() {
    for (const pkg of ['zapret-git', 'zapret', 'zapret2']) {
      const res = await runCommand('pacman', ['-Q', pkg], { timeout: 5000 });
      if (res.code === 0) {
        const parts = res.stdout.trim().split(/\s+/);
        const raw = parts[1] || '';
        if (raw) return cleanVersion(raw.split('.r')[0]);
      }
    }
    return null;
  }

  async _unitActive() {
    const res = await runCommand('systemctl', ['is-active', SERVICE], { timeout: 8000 });
    return res.stdout.trim() === 'active';
  }

  async detectRunning() {
    if (!this._installed()) return false;
    return this._unitActive();
  }

  async init() {
    await this.loadConfig();
    const installed = this._installed();
    const version = installed ? await this._detectVersion() : null;
    let running = false;
    try {
      running = await this.detectRunning();
    } catch {
      /* ignore */
    }
    this._setState({
      installed,
      version,
      running,
      strategy: 'system',
      strategyLocked: true,
      installPath: ZAPRET_HOME,
    });
    this._log('Zapret Control запущен.', 'info');
    if (installed) {
      this._log(
        `Найден системный Zapret${version ? ` ${version}` : ''} (${ZAPRET_HOME}), служба ${SERVICE}.`,
        'info',
      );
    } else {
      this._log(
        `Zapret не найден в ${ZAPRET_HOME}. Установите пакет zapret-git (например, paru -S zapret-git).`,
        'warn',
      );
    }
  }

  _friendlySystemdError(res) {
    const text = `${res.stderr || ''}\n${res.stdout || ''}`.trim();
    if (
      /No authentication agent|polkit|not authorized|Access denied|Permission denied/i.test(text)
    ) {
      return 'Не удалось запросить права администратора. Запустите в терминале: sudo systemctl start zapret.service';
    }
    if (/dismissed|canceled|cancelled|отмен/i.test(text)) {
      return 'Запрос прав администратора отменён. Подтвердите его, чтобы управлять службой zapret.';
    }
    const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0);
    return firstLine || 'Системная служба zapret вернула ошибку.';
  }

  async _systemctl(action) {
    const args = [action, SERVICE];

    // 1. Passwordless sudo (or a cached sudo timestamp) works without a polkit agent.
    let res = await runCommand('sudo', ['-n', 'systemctl', ...args], { timeout: 60000 });
    if (res.code === 0) return res;

    // 2. Graphical polkit prompt on regular desktop installations.
    res = await runCommand('pkexec', ['systemctl', ...args], { timeout: 120000 });
    if (res.code === 0) return res;

    const error = new Error(this._friendlySystemdError(res));
    error.commandResult = res;
    throw error;
  }

  async toggle() {
    if (this.isBusy()) return this.getState();
    if (this.state.running) return this._disconnect();
    return this._connect();
  }

  async _connect() {
    if (!this.state.installed) {
      this._notify(
        'error',
        'Zapret не найден в системе. Установите пакет zapret-git и перезапустите приложение.',
      );
      this._log('Подключение невозможно: /opt/zapret не найден.', 'error');
      return this.getState();
    }
    this._setState({ notice: null, progress: null });
    this._setPhase('connecting');
    try {
      this._log(`Запускаем службу ${SERVICE}…`, 'info');
      await this._systemctl('start');
      const started = await this.waitFor(async () => await this._unitActive(), {
        timeoutMs: 12000,
        intervalMs: 400,
      });
      if (!started) throw new Error('Служба zapret не перешла в активное состояние.');
      this._setState({ phase: 'idle', running: true, notice: null });
      this._log('Обход включён. Служба zapret активна.', 'info');
    } catch (error) {
      const running = await this._unitActive().catch(() => false);
      this._setState({ phase: 'idle', running });
      this._log(`Не удалось подключиться: ${error.message}`, 'error');
      this._notify('error', `Не удалось включить Zapret: ${error.message}`);
    }
    return this.getState();
  }

  async _disconnect() {
    this._setState({ notice: null, progress: null });
    this._setPhase('disconnecting');
    try {
      this._log(`Останавливаем службу ${SERVICE}…`, 'info');
      await this._systemctl('stop');
      const stopped = await this.waitFor(async () => !(await this._unitActive()), {
        timeoutMs: 10000,
        intervalMs: 400,
      });
      if (!stopped) throw new Error('Служба zapret всё ещё активна.');
      this._setState({ phase: 'idle', running: false, notice: null });
      this._log('Обход выключен.', 'info');
    } catch (error) {
      const running = await this._unitActive().catch(() => true);
      this._setState({ phase: 'idle', running });
      this._log(`Не удалось отключиться: ${error.message}`, 'error');
      this._notify('error', `Не удалось выключить Zapret: ${error.message}`);
    }
    return this.getState();
  }

  async _fetchLatest(force = false) {
    if (!force && this._releaseCache && Date.now() - this._releaseCache.at < 60_000) {
      return this._releaseCache.value;
    }
    const release = await latestRelease(UPSTREAM_REPO);
    release.tag = cleanVersion(release.tag);
    this._releaseCache = { at: Date.now(), value: release };
    return release;
  }

  _findAurHelper() {
    for (const name of ['paru', 'yay']) {
      if (pathExists(`/usr/bin/${name}`)) return name;
    }
    return null;
  }

  async update() {
    if (this.isBusy()) return this.getState();
    if (!this.state.installed) {
      this._notify('error', 'Zapret не установлен. Установите пакет zapret-git и перезапустите приложение.');
      return this.getState();
    }
    this._setState({ notice: null, progress: null });
    this._setPhase('updating');
    try {
      const release = await this._fetchLatest(true);
      const latest = release.tag;
      const current = this.state.version;
      if (!current) {
        throw new Error('Не удалось определить версию установленного пакета Zapret.');
      }
      if (compareVersions(latest, current) <= 0) {
        this._setState({
          phase: 'idle',
          latestVersion: latest,
          updateAvailable: false,
          lastChecked: nowIso(),
          progress: null,
        });
        this._log(`Обновление не требуется: установлена последняя версия ${current}.`, 'info');
        this._notify('info', `Установлена последняя версия Zapret — ${current}.`);
        return this.getState();
      }

      const helper = this._findAurHelper();
      if (!helper) {
        throw new Error(
          `Доступна версия ${latest}. Обновите пакет вручную: paru -S zapret-git (или yay -S zapret-git).`,
        );
      }
      const sudoCheck = await runCommand('sudo', ['-n', 'true'], { timeout: 5000 });
      if (sudoCheck.code !== 0) {
        throw new Error(
          `Доступна версия ${latest}. Для обновления запустите в терминале: ${helper} -S zapret-git`,
        );
      }

      this._log(`Обновляем zapret-git через ${helper}…`, 'info');
      const res = await runCommand(
        helper,
        ['-S', '--noconfirm', '--needed', 'zapret-git'],
        { timeout: 600000 },
      );
      if (res.code !== 0) {
        const tail = `${res.stderr}\n${res.stdout}`.trim().split(/\r?\n/).slice(-2).join(' ');
        throw new Error(tail || `${helper} завершился с кодом ${res.code}.`);
      }

      const version = await this._detectVersion();
      const updateAvailable = Boolean(version && compareVersions(latest, version) > 0);
      this._setState({
        phase: 'idle',
        version: version || current,
        latestVersion: latest,
        updateAvailable,
        lastChecked: nowIso(),
        progress: null,
      });
      const message = `Zapret обновлён до версии ${version || latest}.`;
      this._log(message, 'info');
      this._notify('info', message);
    } catch (error) {
      this._setState({ phase: 'idle', progress: null });
      const message = /HTTP |timeout|network|fetch failed|ENOTFOUND|EAI_AGAIN|aborted/i.test(
        String(error?.message || ''),
      )
        ? friendlyNetworkError(error)
        : error?.message || 'Не удалось обновить Zapret.';
      this._log(`Ошибка обновления: ${message}`, 'error');
      this._notify('error', message);
    }
    return this.getState();
  }

  async checkForUpdates({ silent = false } = {}) {
    if (this.state.checking || this.isBusy()) return this.getState();
    this._setState({ checking: true });
    if (!silent) this._log('Проверяем обновления Zapret…', 'info');
    try {
      const release = await this._fetchLatest(!silent);
      const latest = cleanVersion(release.tag);
      const current = this.state.version;
      const updateAvailable = Boolean(current && compareVersions(latest, current) > 0);
      this._setState({
        checking: false,
        latestVersion: latest,
        updateAvailable,
        lastChecked: nowIso(),
      });
      if (silent) {
        this._log(
          current
            ? updateAvailable
              ? `Доступно обновление Zapret: ${current} → ${latest}.`
              : `Zapret ${current}: обновлений нет (последняя — ${latest}).`
            : 'Не удалось определить установленную версию Zapret.',
          'info',
        );
      } else if (!current) {
        this._notify('info', `Последняя версия Zapret на GitHub — ${latest}.`);
      } else if (updateAvailable) {
        this._notify('info', `Доступно обновление Zapret: ${current} → ${latest}.`);
      } else {
        this._notify('info', `Установлена последняя версия Zapret — ${current}.`);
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

  async selectStrategy() {
    // The Linux build controls the system service with /opt/zapret/config.
    return this.getState();
  }
}

module.exports = { LinuxBackend };
