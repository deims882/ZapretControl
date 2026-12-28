(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const query = new URLSearchParams(window.location.search);
  const initialPlatform = query.get('platform') || 'win32';
  if (initialPlatform === 'linux') document.body.classList.add('platform-linux');
  if (initialPlatform === 'darwin') document.body.classList.add('platform-darwin');

  const els = {
    app: $('app'),
    btnMinimize: $('btnMinimize'),
    btnClose: $('btnClose'),
    statusKicker: $('statusKicker'),
    statusPlatform: $('statusPlatform'),
    hotkeyHint: $('hotkeyHint'),
    tabControl: $('tabControl'),
    tabTraffic: $('tabTraffic'),
    tabTrafficCount: $('tabTrafficCount'),
    tabHotkeys: $('tabHotkeys'),
    tabHotkeysDot: $('tabHotkeysDot'),
    controlView: $('controlView'),
    trafficView: $('trafficView'),
    hotkeysView: $('hotkeysView'),
    trafficKicker: $('trafficKicker'),
    trafficModeLabel: $('trafficModeLabel'),
    trafficUnsupported: $('trafficUnsupported'),
    trafficKindApp: $('trafficKindApp'),
    trafficKindSite: $('trafficKindSite'),
    btnPickExe: $('btnPickExe'),
    trafficPaneApp: $('trafficPaneApp'),
    trafficPaneSite: $('trafficPaneSite'),
    trafficAppList: $('trafficAppList'),
    trafficSiteList: $('trafficSiteList'),
    trafficSiteForm: $('trafficSiteForm'),
    trafficSiteInput: $('trafficSiteInput'),
    btnAddSite: $('btnAddSite'),
    trafficError: $('trafficError'),
    trafficSelectedCount: $('trafficSelectedCount'),
    trafficSelectedList: $('trafficSelectedList'),
    trafficSide: $('trafficSide'),
    trafficChip: $('trafficChip'),
    trafficOrbit: $('trafficOrbit'),
    trafficOrbitCore: $('trafficOrbitCore'),
    trafficBigCount: $('trafficBigCount'),
    trafficSideTitle: $('trafficSideTitle'),
    trafficSideSub: $('trafficSideSub'),
    rowTrafficApps: $('rowTrafficApps'),
    rowTrafficSites: $('rowTrafficSites'),
    rowTrafficDomains: $('rowTrafficDomains'),
    rowTrafficState: $('rowTrafficState'),
    trafficSideNote: $('trafficSideNote'),
    hotkeyKicker: $('hotkeyKicker'),
    hotkeyModeLabel: $('hotkeyModeLabel'),
    hotkeyCurrent: $('hotkeyCurrent'),
    hotkeyDesc: $('hotkeyDesc'),
    hotkeyError: $('hotkeyError'),
    hotkeyStatus: $('hotkeyStatus'),
    hotkeyToggleSub: $('hotkeyToggleSub'),
    btnHotkeyToggle: $('btnHotkeyToggle'),
    btnHotkeyEdit: $('btnHotkeyEdit'),
    btnHotkeyReset: $('btnHotkeyReset'),
    hotkeySide: $('hotkeySide'),
    hotkeyChip: $('hotkeyChip'),
    hotkeyOrbit: $('hotkeyOrbit'),
    hotkeyOrbitCore: $('hotkeyOrbitCore'),
    hotkeySideTitle: $('hotkeySideTitle'),
    hotkeySideSub: $('hotkeySideSub'),
    rowHotkeyCombo: $('rowHotkeyCombo'),
    rowHotkeyMode: $('rowHotkeyMode'),
    rowHotkeyDefault: $('rowHotkeyDefault'),
    headline: $('headline'),
    headlineA: $('headlineA'),
    headlineB: $('headlineB'),
    description: $('description'),
    notice: $('notice'),
    noticeIcon: $('noticeIcon'),
    noticeText: $('noticeText'),
    noticeClose: $('noticeClose'),
    btnToggle: $('btnToggle'),
    primaryIcon: $('primaryIcon'),
    primaryLabel: $('primaryLabel'),
    primaryTail: $('primaryTail'),
    btnUpdate: $('btnUpdate'),
    updateIcon: $('updateIcon'),
    updateKicker: $('updateKicker'),
    updateLabel: $('updateLabel'),
    updateBadge: $('updateBadge'),
    btnStrategy: $('btnStrategy'),
    strategyLabelBtn: $('strategyLabelBtn'),
    strategyChevron: $('strategyChevron'),
    strategyPopover: $('strategyPopover'),
    strategyList: $('strategyList'),
    platformChip: $('platformChip'),
    orbit: $('orbit'),
    orbitIcon: $('orbitIcon'),
    sideStrategyLabel: $('sideStrategyLabel'),
    sideStrategyFile: $('sideStrategyFile'),
    rowState: $('rowState'),
    rowStateText: $('rowStateText'),
    rowVersion: $('rowVersion'),
    rowUpdate: $('rowUpdate'),
    btnDiagnose: $('btnDiagnose'),
    diagIcon: $('diagIcon'),
    diagSub: $('diagSub'),
    diagTail: $('diagTail'),
    diagModal: $('diagModal'),
    diagBody: $('diagBody'),
    diagHint: $('diagHint'),
    btnRerunDiag: $('btnRerunDiag'),
    btnCloseDiag: $('btnCloseDiag'),
    btnCloseDiagIcon: $('btnCloseDiagIcon'),
    logOpen: $('logOpen'),
    logPreview: $('logPreview'),
    linkRepo: $('linkRepo'),
    appVersion: $('appVersion'),
    logModal: $('logModal'),
    logFull: $('logFull'),
    logCount: $('logCount'),
    btnCopyLog: $('btnCopyLog'),
    btnCloseLog: $('btnCloseLog'),
    btnCloseLogIcon: $('btnCloseLogIcon'),
  };

  const ICON = {
    power:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 3.2v8.4"/><path d="M6.1 6.5a8.3 8.3 0 1 0 11.8 0"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>',
    stop:
      '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2.3"/></svg>',
    refresh:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.7-3.2"/><path d="M4.2 4.2v4.2H8.4"/><path d="M4 13a8 8 0 0 0 14.7 3.2"/><path d="M19.8 19.8v-4.2h-4.2"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.6 4.5L19 7"/></svg>',
    cross:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    pulse:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12h3.2l2-5.4 3.4 10.8 2.6-7.1 1.6 2.9h4.2"/></svg>',
  };

  function spinner(extraClass = '') {
    return `<svg class="spinner ${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9" stroke-opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9"/></svg>`;
  }

  let state = {
    platform: 'win32',
    platformLabel: 'Windows',
    phase: 'idle',
    checking: false,
    running: false,
    installed: false,
    version: null,
    latestVersion: null,
    updateAvailable: false,
    strategy: 'general.bat',
    strategies: [{ file: 'general.bat', label: 'Базовая', description: 'general.bat' }],
    strategyLocked: false,
    logs: [],
    notice: null,
    progress: null,
    installPath: '',
    lastChecked: null,
    diagnosing: false,
    diagnostics: null,
    traffic: {
      supported: false,
      catalog: { apps: [], sites: [] },
      selectedApps: [],
      selectedSites: [],
      custom: [],
      activeDomains: [],
      listsPath: '',
      needsRestart: false,
      updatedAt: null,
    },
  };
  const defaultHotkeyLabel = initialPlatform === 'darwin' ? 'Cmd + Alt + Z' : 'Ctrl + Alt + Z';
  const defaultHotkeyTokens = initialPlatform === 'darwin' ? ['Cmd', 'Alt', 'Z'] : ['Ctrl', 'Alt', 'Z'];
  let appInfo = {
    version: '1.6.3',
    platform: initialPlatform,
    hotkey: {
      accelerator: 'CommandOrControl+Alt+Z',
      label: defaultHotkeyLabel,
      tokens: defaultHotkeyTokens,
      enabled: false,
      registered: false,
      defaultAccelerator: 'CommandOrControl+Alt+Z',
      defaultLabel: defaultHotkeyLabel,
    },
  };
  let firstRender = true;
  let lastHeadlineKey = '';
  let dismissedNoticeId = null;
  let noticeTimer = null;
  let popoverOpen = false;
  let logModalOpen = false;
  let diagModalOpen = false;
  let activeTab = 'control';
  let hotkeyRecording = false;
  let hotkeyBusy = false;
  let hotkeyError = '';
  let logScrollToBottom = true;
  let trafficKind = 'app';
  let trafficBusy = false;
  let trafficError = '';
  let trafficSiteDraft = '';
  let trafficCustomDrafts = {};

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function strategyOf(s) {
    const found = (s.strategies || []).find((item) => item.file === s.strategy);
    if (found) return found;
    if (s.strategyLocked) {
      return { file: 'system', label: 'Системная конфигурация', description: '/opt/zapret/config' };
    }
    return { file: s.strategy || 'general.bat', label: 'Базовая', description: s.strategy || 'general.bat' };
  }

  function progressPercent(s) {
    const p = s.progress;
    if (!p) return 0;
    if (p.stage === 'extract' || p.stage === 'install') return 100;
    return Math.max(0, Math.min(100, Math.round(p.percent || 0)));
  }

  function deriveView(s) {
    const busy = s.phase !== 'idle';
    const pct = progressPercent(s);

    if (s.phase === 'connecting') {
      const connectingDesc =
        s.platform === 'darwin'
          ? 'Запускаем обход DPI. Пароль администратора macOS нужен только один раз — при первой установке.'
          : s.platform === 'linux'
            ? 'Запускаем обход DPI. Подтвердите запрос прав администратора, если он появится.'
            : 'Запускаем обход DPI. Подтвердите запрос администратора, если появится окно UAC.';
      return {
        mode: 'busy',
        kicker: 'ПОДКЛЮЧЕНИЕ',
        a: 'Подключаем',
        b: 'Zapret…',
        desc: connectingDesc,
        primary: 'Подключаем…',
        rowState: 'Подключаем…',
      };
    }
    if (s.phase === 'disconnecting') {
      return {
        mode: 'busy',
        kicker: 'ОТКЛЮЧЕНИЕ',
        a: 'Отключаем',
        b: 'Zapret…',
        desc: 'Останавливаем Zapret и возвращаем обычное подключение.',
        primary: 'Отключаем…',
        rowState: 'Отключаем…',
      };
    }
    if (s.phase === 'installing') {
      let desc = 'Скачиваем последнюю версию Zapret с GitHub…';
      if (s.progress?.stage === 'download') {
        desc = s.progress.total
          ? `Скачиваем Zapret с GitHub… ${pct}%`
          : 'Скачиваем последнюю версию Zapret с GitHub…';
      } else if (s.progress?.stage === 'extract') {
        desc = 'Распаковываем архив и проверяем файлы…';
      } else if (s.progress?.stage === 'install') {
        desc = 'Устанавливаем Zapret и готовим его к запуску…';
      }
      return {
        mode: 'busy',
        kicker: 'УСТАНОВКА',
        a: 'Устанавливаем',
        b: 'Zapret…',
        desc,
        primary: s.progress?.total ? `Установка… ${pct}%` : 'Установка…',
        rowState: 'Установка…',
      };
    }
    if (s.phase === 'updating') {
      let desc = 'Проверяем версию и скачиваем обновление…';
      if (s.progress?.stage === 'download') {
        desc = s.progress.total
          ? `Скачиваем обновление Zapret… ${pct}%`
          : 'Скачиваем обновление Zapret с GitHub…';
      } else if (s.progress?.stage === 'extract') {
        desc = 'Распаковываем архив и сохраняем ваши списки…';
      } else if (s.progress?.stage === 'install') {
        desc = 'Заменяем файлы Zapret и завершаем обновление…';
      }
      return {
        mode: 'busy',
        kicker: 'ОБНОВЛЕНИЕ',
        a: 'Обновляем',
        b: 'Zapret…',
        desc,
        primary: s.progress?.total ? `Обновление… ${pct}%` : 'Обновление…',
        rowState: 'Обновление…',
      };
    }

    if (s.running) {
      return {
        mode: 'on',
        kicker: 'ОБХОД ВКЛЮЧЁН',
        a: 'Обход',
        b: 'включён.',
        desc: 'Zapret работает в фоне. YouTube, Discord и другие сервисы должны открываться как обычно.',
        primary: 'Отключить',
        rowState: 'Защищено',
      };
    }

    return {
      mode: 'off',
      kicker: 'ОБХОД ВЫКЛЮЧЕН',
      a: 'Обход',
      b: 'выключен.',
      desc: 'YouTube, Discord и другие сервисы снова откроются. Один клик — и Zapret заработает в фоне.',
      primary: 'Подключить',
      rowState: 'Выключено',
    };
  }

  function renderHeadline(a, b) {
    const key = `${a}|${b}`;
    if (key === lastHeadlineKey) return;
    lastHeadlineKey = key;
    els.headlineA.textContent = a;
    els.headlineB.textContent = b;
    if (firstRender) return;
    els.headline.classList.remove('is-changing');
    // Restart the CSS animation.
    void els.headline.offsetWidth;
    els.headline.classList.add('is-changing');
  }

  function renderNotice(s) {
    const notice = s.notice;
    if (!notice) {
      els.notice.hidden = true;
      clearTimeout(noticeTimer);
      return;
    }
    if (notice.id === dismissedNoticeId) {
      els.notice.hidden = true;
      return;
    }
    const isNew = els.notice.hidden || els.notice.dataset.noticeId !== String(notice.id);
    els.notice.dataset.noticeId = String(notice.id);
    els.notice.dataset.type = notice.type || 'info';
    els.noticeIcon.textContent = notice.type === 'error' ? '!' : 'i';
    els.noticeText.textContent = notice.message;
    if (isNew) {
      els.notice.hidden = false;
      // Restart entry animation for repeated notices.
      els.notice.style.animation = 'none';
      void els.notice.offsetWidth;
      els.notice.style.animation = '';
      clearTimeout(noticeTimer);
      const lifetime = notice.type === 'error' ? 10000 : 6500;
      noticeTimer = setTimeout(() => {
        dismissedNoticeId = notice.id;
        els.notice.hidden = true;
      }, lifetime);
    }
  }

  function renderPrimary(s, view) {
    const busy = s.phase !== 'idle';
    els.btnToggle.disabled = busy;
    els.btnToggle.classList.toggle('is-busy', busy);
    els.btnToggle.setAttribute('aria-busy', busy ? 'true' : 'false');
    els.btnToggle.setAttribute('aria-pressed', s.running && !busy ? 'true' : 'false');
    els.primaryLabel.textContent = view.primary;

    if (busy) {
      els.primaryIcon.innerHTML = spinner();
      els.primaryTail.innerHTML = spinner('spinner--tail');
    } else if (s.running) {
      els.primaryIcon.innerHTML = ICON.stop;
      els.primaryTail.innerHTML = ICON.stop;
    } else {
      els.primaryIcon.innerHTML = ICON.power;
      els.primaryTail.innerHTML = ICON.arrow;
    }
  }

  function renderUpdateButton(s) {
    const busy = s.phase !== 'idle';
    const installing = s.phase === 'installing' || s.phase === 'updating';
    const pct = progressPercent(s);
    let disabled = busy || s.checking;
    let kicker = 'ZAPRET';
    let label = 'Обновить Zapret';
    let icon = ICON.refresh;
    let badge = '';
    let hasUpdate = false;

    if (installing) {
      const p = s.progress;
      kicker = s.phase === 'updating' ? 'ОБНОВЛЕНИЕ' : 'УСТАНОВКА';
      if (p?.stage === 'download') {
        label = p.total ? `Скачиваем ${pct}%` : 'Скачиваем…';
        if (p.total) badge = `${pct}%`;
      } else if (p?.stage === 'extract') {
        label = 'Распаковка…';
      } else if (p?.stage === 'install') {
        label = 'Установка…';
      } else {
        label = 'Подготовка…';
      }
      icon = spinner();
      disabled = true;
    } else if (s.checking) {
      kicker = s.installed ? `ВЕРСИЯ ${s.version || '—'}` : 'ZAPRET';
      label = 'Проверяем…';
      icon = spinner();
      disabled = true;
    } else if (!s.installed) {
      kicker = 'НЕ УСТАНОВЛЕН';
      label = 'Установить Zapret';
    } else {
      kicker = `ВЕРСИЯ ${s.version || '—'}`;
      label = 'Обновить Zapret';
      if (s.updateAvailable && s.latestVersion) {
        badge = s.latestVersion;
        hasUpdate = true;
      }
    }

    els.btnUpdate.disabled = disabled;
    els.btnUpdate.classList.toggle('has-update', hasUpdate);
    els.updateIcon.innerHTML = icon;
    els.updateKicker.textContent = kicker;
    els.updateLabel.textContent = label;
    els.updateBadge.hidden = !badge;
    els.updateBadge.textContent = badge;
  }

  function renderStrategyButton(s) {
    const busy = s.phase !== 'idle';
    const current = strategyOf(s);
    els.strategyLabelBtn.textContent = current.label;

    const locked = Boolean(s.strategyLocked);
    els.btnStrategy.classList.toggle('is-locked', locked);
    els.btnStrategy.disabled = busy;
    if (locked) {
      els.btnStrategy.setAttribute('aria-disabled', 'true');
      els.btnStrategy.setAttribute('aria-expanded', 'false');
      els.btnStrategy.title =
        s.platform === 'linux'
          ? 'Linux-версия управляет системной службой zapret и конфигурацией /opt/zapret/config'
          : 'Выбор стратегии недоступен в этой версии';
      setPopover(false);
    } else {
      els.btnStrategy.removeAttribute('aria-disabled');
      els.btnStrategy.title = 'Выбрать стратегию Zapret';
      els.btnStrategy.setAttribute('aria-expanded', popoverOpen ? 'true' : 'false');
      if (busy && popoverOpen) setPopover(false);
    }
  }

  function buildStrategyList(s) {
    const current = s.strategy;
    const items = s.strategies || [];
    els.strategyList.innerHTML = '';
    for (const item of items) {
      const active = item.file === current;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `strategy-item${active ? ' is-active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.dataset.file = item.file;
      btn.innerHTML =
        `<span class="strategy-radio" aria-hidden="true"></span>` +
        `<span class="strategy-item-text"><span class="item-label">${esc(item.label)}</span>` +
        `<span class="item-file">${esc(item.description || item.file)}</span></span>` +
        `<span class="item-check" aria-hidden="true">${active ? ICON.check : ''}</span>`;
      btn.addEventListener('click', () => {
        const file = btn.dataset.file;
        setPopover(false);
        if (file === state.strategy || !window.zapret) return;
        window.zapret.selectStrategy(file).catch(() => {});
      });
      els.strategyList.appendChild(btn);
    }
  }

  function setPopover(open) {
    const s = state;
    const next = Boolean(open) && !s.strategyLocked && s.phase === 'idle';
    popoverOpen = next;
    els.btnStrategy.setAttribute('aria-expanded', next ? 'true' : 'false');
    els.strategyPopover.hidden = !next;
    if (next) {
      buildStrategyList(s);
      const active = els.strategyList.querySelector('.strategy-item.is-active');
      if (active) active.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderSide(s, view) {
    const busy = s.phase !== 'idle';
    const on = s.running && !busy;
    const current = strategyOf(s);
    els.platformChip.textContent = String(s.platformLabel || 'Windows').toUpperCase();
    els.statusPlatform.textContent = String(s.platformLabel || 'Windows').toUpperCase();
    els.sideStrategyLabel.textContent = current.label;
    els.sideStrategyFile.textContent = current.description || current.file || '';

    els.orbit.classList.toggle('is-on', on);
    els.orbit.classList.toggle('is-busy', busy);
    els.orbitIcon.innerHTML = busy ? spinner() : ICON.power;

    const side = els.orbit.closest('.side');
    side.classList.toggle('is-running', on);
    els.rowStateText.textContent = view.rowState;

    if (s.installed) {
      els.rowVersion.textContent = s.version ? `v${s.version}` : 'Установлен';
    } else {
      els.rowVersion.textContent = 'Не установлен';
    }

    if (s.checking) {
      els.rowUpdate.textContent = 'Проверяем…';
    } else if (!s.installed) {
      els.rowUpdate.textContent = s.latestVersion ? `Доступна ${s.latestVersion}` : '—';
    } else if (s.updateAvailable && s.latestVersion) {
      els.rowUpdate.textContent = `Доступно ${s.latestVersion}`;
    } else if (s.latestVersion) {
      els.rowUpdate.textContent = 'Актуально';
    } else if (s.lastChecked) {
      els.rowUpdate.textContent = 'Не проверено';
    } else {
      els.rowUpdate.textContent = '—';
    }
  }

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    } catch {
      return '--:--:--';
    }
  }

  function renderLogPreview(s) {
    const logs = s.logs || [];
    els.logPreview.innerHTML = '';
    if (logs.length === 0) {
      const div = document.createElement('div');
      div.className = 'log-line';
      div.textContent = '› ожидание запуска…';
      els.logPreview.appendChild(div);
      return;
    }
    for (const entry of logs.slice(-2)) {
      const div = document.createElement('div');
      div.className = `log-line${entry.level === 'error' ? ' is-error' : ''}`;
      div.textContent = `› ${entry.text}`;
      els.logPreview.appendChild(div);
    }
  }

  function renderLogModal(s) {
    if (!logModalOpen) return;
    const logs = s.logs || [];
    const prevTop = els.logFull.scrollTop;
    const wasAtBottom =
      els.logFull.scrollHeight - els.logFull.scrollTop - els.logFull.clientHeight < 28;
    const stickToBottom = logScrollToBottom || wasAtBottom;
    els.logFull.innerHTML = '';
    if (logs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'modal-empty';
      empty.textContent = 'Журнал пока пуст.';
      els.logFull.appendChild(empty);
    } else {
      for (const entry of logs) {
        const row = document.createElement('div');
        row.className = `modal-log-row is-${entry.level || 'info'}`;
        const mark = entry.level === 'error' ? '✕' : entry.level === 'warn' ? '!' : '›';
        row.innerHTML =
          `<span class="modal-log-time">${esc(formatTime(entry.time))}</span>` +
          `<span class="modal-log-mark">${mark}</span>` +
          `<span class="modal-log-text">${esc(entry.text)}</span>`;
        els.logFull.appendChild(row);
      }
    }
    els.logCount.textContent = `${logs.length} ${plural(logs.length, 'запись', 'записи', 'записей')}`;
    els.logFull.scrollTop = stickToBottom ? els.logFull.scrollHeight : prevTop;
    logScrollToBottom = false;
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function renderDiagnoseButton(s) {
    const busy = s.phase !== 'idle';
    const loading = Boolean(s.diagnosing);
    els.btnDiagnose.disabled = busy || loading;
    els.btnDiagnose.setAttribute('aria-busy', loading ? 'true' : 'false');
    els.diagIcon.innerHTML = loading ? spinner() : ICON.pulse;
    els.diagTail.innerHTML = loading ? spinner() : ICON.arrow;

    let sub = 'YouTube · Discord';
    if (loading) {
      sub = 'Проверяем…';
    } else if (s.diagnostics?.summary) {
      const tone = s.diagnostics.summary.tone;
      sub =
        tone === 'ok'
          ? 'Всё доступно'
          : tone === 'info'
            ? 'Обход выключен'
            : tone === 'fail'
              ? 'Нет интернета'
              : 'Есть замечания';
    }
    els.diagSub.textContent = sub;
  }

  function renderDiagModal(s) {
    if (!diagModalOpen) return;
    const d = s.diagnostics;
    const loading = Boolean(s.diagnosing) || !d;
    els.btnRerunDiag.disabled = loading || s.phase !== 'idle';

    if (loading) {
      els.diagBody.innerHTML = `<div class="diag-loading">${spinner()}<span>Проверяем интернет, YouTube и Discord…</span></div>`;
      els.diagHint.textContent = 'Обычно занимает несколько секунд';
      return;
    }

    const summary = d.summary || { tone: 'info', text: 'Проверка завершена.' };
    const summaryIcon =
      summary.tone === 'ok' ? ICON.check : summary.tone === 'info' ? 'i' : '!';
    const rows = (d.checks || [])
      .map((check) => {
        const mark =
          check.status === 'ok' ? ICON.check : check.status === 'warn' ? '!' : ICON.cross;
        const detailClass = check.status === 'fail' ? ' is-fail' : '';
        return (
          `<div class="diag-row">` +
          `<span class="diag-mark is-${esc(check.status)}" aria-hidden="true">${mark}</span>` +
          `<span class="diag-check-label">${esc(check.label)}</span>` +
          `<span class="diag-detail${detailClass}">${esc(check.detail)}</span>` +
          `</div>`
        );
      })
      .join('');
    els.diagBody.innerHTML =
      `<div class="diag-summary is-${esc(summary.tone)}">` +
      `<span class="diag-summary-icon" aria-hidden="true">${summaryIcon}</span>` +
      `<span>${esc(summary.text)}</span>` +
      `</div>` +
      `<div class="diag-list">${rows}</div>`;
    const seconds =
      d.durationMs != null ? ` · ${(d.durationMs / 1000).toFixed(1).replace('.', ',')} с` : '';
    els.diagHint.textContent = `Проверено в ${formatTime(d.at)}${seconds}`;
  }

  // ------------------------------------------------------------- hotkey settings

  const KEY_CODE_MAP = {
    Space: 'Space',
    Tab: 'Tab',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Insert: 'Insert',
    Delete: 'Delete',
  };

  function codeToKeyToken(code) {
    if (typeof code !== 'string') return null;
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;
    return KEY_CODE_MAP[code] || null;
  }

  function keyTokenToCode(token) {
    if (typeof token !== 'string') return '';
    if (/^[A-Z]$/.test(token)) return `Key${token}`;
    if (/^[0-9]$/.test(token)) return `Digit${token}`;
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(token)) return token;
    for (const [code, key] of Object.entries(KEY_CODE_MAP)) {
      if (key === token) return code;
    }
    return '';
  }

  function isModifierEvent(event) {
    return (
      ['Control', 'Alt', 'Shift', 'Meta', 'OS'].includes(event.key) ||
      /^(Control|Alt|Shift|Meta|OS)(Left|Right)$/.test(event.code || '')
    );
  }

  function acceleratorFromEvent(event) {
    const platform = appInfo.platform || 'win32';
    const isMac = platform === 'darwin';
    const hasPrimary = isMac ? event.metaKey : event.ctrlKey;
    if (!hasPrimary) return null;
    if (isMac ? event.ctrlKey : event.metaKey) return null;
    const key = codeToKeyToken(event.code);
    if (!key) return null;
    const tokens = ['CommandOrControl'];
    if (event.altKey) tokens.push('Alt');
    if (event.shiftKey) tokens.push('Shift');
    tokens.push(key);
    return tokens.join('+');
  }

  function matchesCurrentHotkey(event) {
    if (!appInfo.hotkey?.enabled) return false;
    const accelerator = appInfo.hotkey?.accelerator;
    if (!accelerator) return false;
    const tokens = accelerator.split('+');
    const key = tokens.pop();
    const mods = new Set(tokens);
    const platform = appInfo.platform || 'win32';
    const isMac = platform === 'darwin';
    const primary = isMac ? event.metaKey : event.ctrlKey;
    const extraPrimary = isMac ? event.ctrlKey : event.metaKey;
    if (!primary || extraPrimary) return false;
    if (event.altKey !== mods.has('Alt')) return false;
    if (event.shiftKey !== mods.has('Shift')) return false;
    return keyTokenToCode(key) === event.code;
  }

  function buildKeycaps(container, tokens) {
    container.innerHTML = '';
    tokens.forEach((token, index) => {
      if (index > 0) {
        const plus = document.createElement('span');
        plus.className = 'plus';
        plus.textContent = '+';
        container.appendChild(plus);
      }
      const kbd = document.createElement('kbd');
      kbd.textContent = token;
      container.appendChild(kbd);
    });
  }

  function hotkeyTokens(info) {
    if (Array.isArray(info?.tokens) && info.tokens.length) return info.tokens;
    return String(info?.label || 'Ctrl + Alt + Z')
      .split(' + ')
      .map((token) => token.trim())
      .filter(Boolean);
  }

  function renderHotkeyHint() {
    if (!els.hotkeyHint) return;
    const info = appInfo.hotkey || {};
    if (!info.enabled) {
      els.hotkeyHint.classList.remove('is-local');
      els.hotkeyHint.classList.add('is-off');
      els.hotkeyHint.textContent = 'Горячие клавиши выкл';
      els.hotkeyHint.title = 'Горячие клавиши выключены — открыть вкладку';
      els.hotkeyHint.setAttribute('aria-label', 'Горячие клавиши выключены. Открыть настройки');
      return;
    }
    els.hotkeyHint.classList.remove('is-off');
    const tokens = hotkeyTokens(info);
    buildKeycaps(els.hotkeyHint, tokens);
    const label = info.label || tokens.join(' + ');
    els.hotkeyHint.classList.toggle('is-local', !info.registered);
    els.hotkeyHint.title = info.registered
      ? `Глобальная горячая клавиша: ${label} — открыть вкладку горячих клавиш`
      : `Горячая клавиша ${label} работает, пока окно Zapret Control активно — открыть вкладку`;
    els.hotkeyHint.setAttribute('aria-label', `Горячая клавиша ${label}. Открыть настройки`);
  }

  function applyInfo(info) {
    if (!info) return;
    appInfo = {
      ...appInfo,
      ...info,
      hotkey: { ...appInfo.hotkey, ...(info.hotkey || {}) },
    };
    if (info.version) els.appVersion.textContent = `v${info.version}`;
    renderHotkeyHint();
    renderHotkeyTab();
  }

  function renderHotkeyTab() {
    const info = appInfo.hotkey || {};
    const enabled = Boolean(info.enabled);
    const registered = Boolean(info.registered);
    const tokens = hotkeyTokens(info);
    const label = info.label || tokens.join(' + ');
    const defaultLabel = info.defaultLabel || 'Ctrl + Alt + Z';
    const defaultAccelerator = info.defaultAccelerator || 'CommandOrControl+Alt+Z';

    els.tabHotkeysDot.classList.toggle('is-on', enabled);
    els.hotkeyError.hidden = !hotkeyError;
    els.hotkeyError.textContent = hotkeyError;

    els.btnHotkeyToggle.classList.toggle('is-on', enabled);
    els.btnHotkeyToggle.setAttribute('aria-checked', enabled ? 'true' : 'false');
    els.btnHotkeyToggle.setAttribute('aria-label', enabled ? 'Выключить горячую клавишу' : 'Включить горячую клавишу');
    els.btnHotkeyToggle.disabled = hotkeyBusy;
    if (hotkeyBusy) {
      els.hotkeyToggleSub.textContent = 'Сохраняем настройку…';
    } else if (!enabled) {
      els.hotkeyToggleSub.textContent = 'Выключено — сочетание не срабатывает';
    } else if (registered) {
      els.hotkeyToggleSub.textContent = 'Включено — работает глобально, даже когда окно свёрнуто';
    } else {
      els.hotkeyToggleSub.textContent = 'Включено — работает, пока окно Zapret Control открыто';
    }

    if (hotkeyRecording) {
      els.hotkeyCurrent.classList.add('is-recording');
      els.hotkeyCurrent.innerHTML = '<span class="hotkey-wait">Нажмите новое сочетание…</span>';
      els.hotkeyDesc.textContent =
        'Зажмите Ctrl (Cmd на macOS) и клавишу A–Z, 0–9, F1–F24, стрелку или служебную клавишу. Esc — отмена.';
      els.hotkeyStatus.textContent = 'Идёт запись…';
      els.hotkeyStatus.className = 'hotkey-combo-status is-record';
      els.btnHotkeyEdit.textContent = 'Отмена';
    } else {
      els.hotkeyCurrent.classList.remove('is-recording');
      buildKeycaps(els.hotkeyCurrent, tokens);
      if (hotkeyBusy) {
        els.hotkeyStatus.textContent = 'Сохраняем…';
        els.hotkeyStatus.className = 'hotkey-combo-status';
      } else if (!enabled) {
        els.hotkeyStatus.textContent = 'Выключено';
        els.hotkeyStatus.className = 'hotkey-combo-status';
      } else if (registered) {
        els.hotkeyStatus.textContent = 'Работает глобально';
        els.hotkeyStatus.className = 'hotkey-combo-status';
      } else {
        els.hotkeyStatus.textContent = 'Только при открытом окне';
        els.hotkeyStatus.className = 'hotkey-combo-status is-local';
      }
      els.hotkeyDesc.textContent = enabled
        ? 'Нажмите сочетание, чтобы подключить или отключить Zapret, даже когда окно свёрнуто.'
        : 'Сочетание сохранено, но не работает, пока переключатель выключен.';
      els.btnHotkeyEdit.textContent = 'Изменить';
    }

    els.btnHotkeyEdit.disabled = hotkeyBusy;
    els.btnHotkeyReset.disabled =
      hotkeyBusy || hotkeyRecording || !info.accelerator || info.accelerator === defaultAccelerator;

    els.hotkeyKicker.textContent = enabled
      ? 'ГОРЯЧАЯ КЛАВИША ВКЛЮЧЕНА'
      : 'ГОРЯЧАЯ КЛАВИША ВЫКЛЮЧЕНА';
    els.hotkeyModeLabel.textContent = enabled ? (registered ? 'ГЛОБАЛЬНО' : 'В ОКНЕ') : 'ВЫКЛ';
    els.app.dataset.hotkey = enabled ? 'on' : 'off';

    els.hotkeySide.classList.toggle('is-enabled', enabled);
    els.hotkeyChip.textContent = enabled ? 'ВКЛ' : 'ВЫКЛ';
    els.hotkeyOrbit.classList.toggle('is-on', enabled && registered);
    els.hotkeyOrbit.classList.toggle('is-local', enabled && !registered);
    els.hotkeyOrbit.classList.toggle('is-busy', hotkeyBusy);
    if (hotkeyBusy) {
      els.hotkeyOrbitCore.innerHTML = spinner();
      els.hotkeySideTitle.textContent = 'Сохраняем…';
      els.hotkeySideSub.textContent = 'Применяем настройки';
    } else {
      const lastToken = tokens[tokens.length - 1] || 'Z';
      els.hotkeyOrbitCore.innerHTML = `<span class="hotkey-big-key">${esc(hotkeyRecording ? '…' : lastToken)}</span>`;
      if (!enabled) {
        els.hotkeySideTitle.textContent = 'Выключена';
        els.hotkeySideSub.textContent = 'Включите переключатель слева';
      } else if (registered) {
        els.hotkeySideTitle.textContent = 'Включена';
        els.hotkeySideSub.textContent = `${label} · глобально`;
      } else {
        els.hotkeySideTitle.textContent = 'В окне';
        els.hotkeySideSub.textContent = `${label} · только при открытом окне`;
      }
    }

    els.rowHotkeyCombo.textContent = label;
    els.rowHotkeyMode.textContent = enabled
      ? registered
        ? 'Глобально'
        : 'Только в окне'
      : 'Выключена';
    els.rowHotkeyDefault.textContent = defaultLabel;
  }

  // ------------------------------------------------------- "Через Zapret" tab

  const TRAFFIC_NOTE =
    'Домены выбранных сервисов пишутся в lists/list-general-user.txt отдельным блоком. Ваши строки в файле сохраняются, изменения применяются при следующем запуске Zapret.';
  const TRAFFIC_NOTE_UNSUPPORTED =
    'Вкладка показывает, как выглядит выбор приложений и сайтов в Windows- и macOS-версиях. Списки в Linux-версии не изменяются.';

  function trafficOf(s) {
    const t = s && s.traffic;
    if (!t) {
      return {
        supported: false,
        catalog: { apps: [], sites: [] },
        selectedApps: [],
        selectedSites: [],
        custom: [],
        activeDomains: [],
        listsPath: '',
        needsRestart: false,
      };
    }
    return {
      supported: Boolean(t.supported),
      catalog: t.catalog || { apps: [], sites: [] },
      selectedApps: t.selectedApps || [],
      selectedSites: t.selectedSites || [],
      custom: t.custom || [],
      activeDomains: t.activeDomains || [],
      listsPath: t.listsPath || '',
      needsRestart: Boolean(t.needsRestart),
    };
  }

  function trafficDomainPreview(domains, limit = 2) {
    const list = domains || [];
    if (!list.length) return 'домены не указаны';
    const head = list.slice(0, limit).join(' · ');
    return list.length > limit ? `${head} +${list.length - limit}` : head;
  }

  function trafficEntries(t) {
    const catalog = t.catalog || { apps: [], sites: [] };
    const entries = [];
    const findItem = (kind, id) => {
      const list = kind === 'app' ? catalog.apps || [] : catalog.sites || [];
      return list.find((item) => item.id === id);
    };
    for (const id of t.selectedApps) {
      const item = findItem('app', id);
      if (item) {
        entries.push({
          key: `preset:${id}`,
          id,
          kind: 'app',
          preset: true,
          label: item.label,
          domains: item.domains || [],
        });
      }
    }
    for (const item of t.custom) {
      if (item.kind !== 'app') continue;
      entries.push({
        key: `custom:${item.id}`,
        id: item.id,
        kind: 'app',
        custom: true,
        label: item.label,
        exeName: item.exeName || '',
        domains: item.domains || [],
      });
    }
    for (const id of t.selectedSites) {
      const item = findItem('site', id);
      if (item) {
        entries.push({
          key: `preset:${id}`,
          id,
          kind: 'site',
          preset: true,
          label: item.label,
          domains: item.domains || [],
        });
      }
    }
    for (const item of t.custom) {
      if (item.kind !== 'site') continue;
      entries.push({
        key: `custom:${item.id}`,
        id: item.id,
        kind: 'site',
        custom: true,
        label: item.label,
        domains: item.domains || [],
      });
    }
    return entries;
  }

  function renderTrafficCatalog(container, items, selectedIds, kind, supported) {
    const prevScroll = container.scrollTop;
    container.innerHTML = '';
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'traffic-grid-empty';
      empty.textContent = 'Каталог загружается…';
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const active = selectedIds.includes(item.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `traffic-item${active ? ' is-selected' : ''}`;
      btn.dataset.trafficItem = `${kind}:${item.id}`;
      btn.disabled = trafficBusy || !supported;
      btn.setAttribute('role', 'checkbox');
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.innerHTML =
        `<span class="traffic-item-mark" aria-hidden="true">${active ? ICON.check : ''}</span>` +
        `<span class="traffic-item-text">` +
        `<span class="traffic-item-label">${esc(item.label)}</span>` +
        `<span class="traffic-item-sub">${esc(trafficDomainPreview(item.domains, 2))}</span>` +
        `</span>`;
      btn.addEventListener('click', () => onTrafficToggle(item.id, !active));
      container.appendChild(btn);
    }
    container.scrollTop = prevScroll;
  }

  function focusTrafficControl(focusInfo) {
    if (!focusInfo) return;
    let target = null;
    if (focusInfo.key === 'site') {
      target = els.trafficSiteInput;
    } else if (focusInfo.key.startsWith('item:')) {
      const id = focusInfo.key.slice(5);
      const lists = [els.trafficAppList, els.trafficSiteList];
      for (const list of lists) {
        const found = Array.from(list.querySelectorAll('[data-traffic-item]')).find(
          (el) => el.dataset.trafficItem === id,
        );
        if (found) {
          target = found;
          break;
        }
      }
    } else if (focusInfo.key.startsWith('custom:')) {
      const id = focusInfo.key.slice(7);
      target = Array.from(els.trafficSelectedList.querySelectorAll('[data-custom-input]')).find(
        (el) => el.dataset.customInput === id,
      );
    }
    if (!target || target.disabled || target.hidden) return;
    try {
      target.focus({ preventScroll: true });
      if (focusInfo.start != null && typeof target.setSelectionRange === 'function') {
        target.setSelectionRange(focusInfo.start, focusInfo.end);
      }
    } catch {
      /* ignore */
    }
  }

  function renderTrafficTab(s = state) {
    const t = trafficOf(s);
    const supported = t.supported;
    const totalCustom = t.custom.length;
    const total = t.selectedApps.length + t.selectedSites.length + totalCustom;
    const appCount =
      t.selectedApps.length + t.custom.filter((item) => item.kind === 'app').length;
    const siteCount =
      t.selectedSites.length + t.custom.filter((item) => item.kind === 'site').length;
    const domainCount = t.activeDomains.length;

    if (els.tabTrafficCount) {
      els.tabTrafficCount.hidden = total === 0;
      els.tabTrafficCount.textContent = String(total);
    }

    const activeEl = document.activeElement;
    let focusInfo = null;
    if (activeEl === els.trafficSiteInput) {
      focusInfo = { key: 'site' };
    } else if (activeEl && activeEl.dataset) {
      if (activeEl.dataset.customInput) focusInfo = { key: `custom:${activeEl.dataset.customInput}` };
      else if (activeEl.dataset.trafficItem) focusInfo = { key: `item:${activeEl.dataset.trafficItem}` };
    }
    if (focusInfo && activeEl && typeof activeEl.selectionStart === 'number') {
      focusInfo.start = activeEl.selectionStart;
      focusInfo.end = activeEl.selectionEnd;
    }

    const isApp = trafficKind === 'app';
    const isMac = s.platform === 'darwin';
    const canPickExe = s.platform === 'win32';
    const platformTag = isMac ? 'MACOS' : 'WINDOWS';
    els.trafficUnsupported.hidden = supported;
    els.trafficKicker.textContent = supported ? 'ЧЕРЕЗ ZAPRET' : 'ЧЕРЕЗ ZAPRET · ПРЕВЬЮ';
    els.trafficModeLabel.textContent = supported ? platformTag : 'ТОЛЬКО WINDOWS';

    els.trafficKindApp.classList.toggle('is-active', isApp);
    els.trafficKindSite.classList.toggle('is-active', !isApp);
    els.trafficKindApp.setAttribute('aria-selected', isApp ? 'true' : 'false');
    els.trafficKindSite.setAttribute('aria-selected', !isApp ? 'true' : 'false');
    els.trafficKindApp.disabled = !supported;
    els.trafficKindSite.disabled = !supported;
    els.trafficPaneApp.hidden = !isApp;
    els.trafficPaneSite.hidden = isApp;
    els.btnPickExe.hidden = !isApp || !canPickExe;
    els.btnPickExe.disabled = trafficBusy || !supported;

    renderTrafficCatalog(
      els.trafficAppList,
      t.catalog.apps || [],
      t.selectedApps,
      'app',
      supported,
    );
    renderTrafficCatalog(
      els.trafficSiteList,
      t.catalog.sites || [],
      t.selectedSites,
      'site',
      supported,
    );

    if (els.trafficSiteInput.value !== trafficSiteDraft) {
      els.trafficSiteInput.value = trafficSiteDraft;
    }
    els.trafficSiteInput.disabled = trafficBusy || !supported;
    els.btnAddSite.disabled = trafficBusy || !supported;

    els.trafficError.hidden = !trafficError;
    els.trafficError.textContent = trafficError;
    els.trafficSelectedCount.textContent = `${total} ${plural(total, 'сервис', 'сервиса', 'сервисов')}`;
    const prevSelectedScroll = els.trafficSelectedList.scrollTop;
    els.trafficSelectedList.innerHTML = '';

    const entries = trafficEntries(t);
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'traffic-selected-empty';
      empty.textContent = 'Пока ничего не выбрано — отметьте сервис выше или добавьте свой домен.';
      els.trafficSelectedList.appendChild(empty);
    }
    for (const entry of entries) {
      const wrap = document.createElement('div');
      wrap.className = 'traffic-selected-item';

      const row = document.createElement('div');
      row.className = 'traffic-chip';
      const kind = document.createElement('span');
      kind.className = 'traffic-chip-kind';
      kind.textContent = entry.kind === 'app' ? 'ПРИЛ' : 'САЙТ';
      const label = document.createElement('span');
      label.className = 'traffic-chip-label';
      label.textContent = entry.label;
      const domains = document.createElement('span');
      domains.className = `traffic-chip-domains${entry.domains.length ? '' : ' is-empty'}`;
      domains.textContent =
        entry.exeName && entry.domains.length === 0
          ? `${entry.exeName} · домены не указаны`
          : trafficDomainPreview(entry.domains, 2);
      domains.title = entry.domains.join(', ');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'traffic-chip-remove';
      remove.disabled = trafficBusy || !supported;
      remove.setAttribute('aria-label', `Убрать ${entry.label}`);
      remove.innerHTML = ICON.cross;
      remove.addEventListener('click', () => {
        if (entry.preset) onTrafficToggle(entry.id, false);
        else onTrafficRemoveCustom(entry.id);
      });
      row.append(kind, label, domains, remove);
      wrap.appendChild(row);

      if (entry.custom && entry.kind === 'app') {
        const form = document.createElement('form');
        form.className = 'traffic-custom-edit';
        form.noValidate = true;
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'traffic-input traffic-input--sm';
        input.dataset.customInput = entry.id;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.placeholder = 'Домены приложения: site.com, api.site.com';
        input.setAttribute('aria-label', `Домены для ${entry.label}`);
        const draft = trafficCustomDrafts[entry.id];
        input.value = draft !== undefined ? draft : entry.domains.join(', ');
        input.disabled = trafficBusy || !supported;
        input.addEventListener('input', () => {
          trafficCustomDrafts[entry.id] = input.value;
        });
        const save = document.createElement('button');
        save.type = 'submit';
        save.className = 'btn-solid btn-sm';
        save.textContent = 'Сохранить';
        save.disabled = trafficBusy || !supported;
        form.append(input, save);
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          trafficCustomDrafts[entry.id] = input.value;
          onTrafficSaveCustomDomains(entry.id, input.value);
        });
        wrap.appendChild(form);
      }
      els.trafficSelectedList.appendChild(wrap);
    }
    els.trafficSelectedList.scrollTop = prevSelectedScroll;

    els.trafficSide.classList.toggle('is-on', supported && total > 0);
    els.trafficChip.textContent = supported ? platformTag : 'ПРЕВЬЮ';
    els.trafficOrbit.classList.toggle('is-on', supported && domainCount > 0);
    els.trafficBigCount.textContent = String(domainCount);
    els.trafficSideTitle.textContent = total
      ? `${total} ${plural(total, 'сервис', 'сервиса', 'сервисов')}`
      : 'Пока пусто';
    const sep = s.platform === 'win32' ? '\\' : '/';
    const listParts = t.listsPath ? t.listsPath.split(/[\\/]/).slice(-2) : ['lists', 'list-general-user.txt'];
    els.trafficSideSub.textContent = listParts.join(sep) || 'lists/list-general-user.txt';
    els.rowTrafficApps.textContent = String(appCount);
    els.rowTrafficSites.textContent = String(siteCount);
    els.rowTrafficDomains.textContent = String(domainCount);
    if (!supported) {
      els.rowTrafficState.textContent = 'Только Windows';
    } else if (s.running && t.needsRestart) {
      els.rowTrafficState.textContent = 'Нужен перезапуск';
    } else if (s.phase !== 'idle') {
      els.rowTrafficState.textContent = 'Подождите…';
    } else if (s.running) {
      els.rowTrafficState.textContent = 'Активно';
    } else if (!s.installed) {
      els.rowTrafficState.textContent = 'После установки';
    } else {
      els.rowTrafficState.textContent = 'Сохранено';
    }
    els.trafficSideNote.textContent = supported ? TRAFFIC_NOTE : TRAFFIC_NOTE_UNSUPPORTED;

    focusTrafficControl(focusInfo);
  }

  async function runTrafficAction(action) {
    if (trafficBusy) return null;
    if (!window.zapret) return null;
    trafficBusy = true;
    trafficError = '';
    renderTrafficTab(state);
    let result = null;
    try {
      result = await action();
    } catch {
      trafficError = 'Не удалось сохранить изменения. Попробуйте ещё раз.';
    }
    trafficBusy = false;
    if (result) {
      if (!result.ok && !result.canceled) {
        trafficError = result.error || 'Не удалось выполнить действие.';
      }
      if (result.state) {
        state = result.state;
        render(result.state);
      } else {
        try {
          state = await window.zapret.getState();
          render(state);
        } catch {
          /* ignore */
        }
      }
    }
    renderTrafficTab(state);
    return result;
  }

  function onTrafficToggle(id, selected) {
    if (trafficBusy) return;
    runTrafficAction(() => window.zapret.toggleTraffic(id, selected));
  }

  function onTrafficRemoveCustom(id) {
    if (trafficBusy) return;
    runTrafficAction(async () => {
      const result = await window.zapret.removeTrafficCustom(id);
      if (result && result.ok) delete trafficCustomDrafts[id];
      return result;
    });
  }

  function onTrafficSaveCustomDomains(id, text) {
    if (trafficBusy) return;
    const raw = String(text || '').trim();
    if (!raw) {
      trafficError = 'Укажите хотя бы один домен приложения.';
      renderTrafficTab(state);
      return;
    }
    runTrafficAction(async () => {
      const result = await window.zapret.setTrafficDomains(id, raw);
      if (result && result.ok) delete trafficCustomDrafts[id];
      return result;
    });
  }

  function onTrafficAddSite() {
    if (trafficBusy) return;
    const raw = els.trafficSiteInput.value.trim();
    if (!raw) {
      trafficError = 'Введите домен, например soundcloud.com.';
      renderTrafficTab(state);
      els.trafficSiteInput.focus();
      return;
    }
    runTrafficAction(async () => {
      const result = await window.zapret.addTrafficSite(raw);
      if (result && result.ok) {
        trafficSiteDraft = '';
        els.trafficSiteInput.value = '';
      }
      return result;
    });
  }

  function onTrafficPickExe() {
    if (trafficBusy) return;
    runTrafficAction(async () => {
      const result = await window.zapret.pickTrafficExe();
      if (result && result.ok && result.customId) {
        const target = () =>
          Array.from(els.trafficSelectedList.querySelectorAll('[data-custom-input]')).find(
            (el) => el.dataset.customInput === result.customId,
          );
        setTimeout(() => {
          const input = target();
          if (input) input.focus({ preventScroll: true });
        }, 40);
      }
      return result;
    });
  }

  const TABS = ['control', 'traffic', 'hotkeys'];

  function switchTab(name) {
    const next = TABS.includes(name) ? name : 'control';
    if (next === activeTab) return;
    if (activeTab === 'hotkeys') {
      hotkeyRecording = false;
      hotkeyError = '';
    }
    if (next !== 'control') setPopover(false);
    activeTab = next;
    const tabMap = {
      control: { tab: els.tabControl, view: els.controlView },
      traffic: { tab: els.tabTraffic, view: els.trafficView },
      hotkeys: { tab: els.tabHotkeys, view: els.hotkeysView },
    };
    for (const [key, pair] of Object.entries(tabMap)) {
      const active = key === next;
      pair.tab.classList.toggle('is-active', active);
      pair.tab.setAttribute('aria-selected', active ? 'true' : 'false');
      pair.tab.tabIndex = active ? 0 : -1;
      pair.view.hidden = !active;
    }
    if (next === 'control') renderHotkeyHint();
    renderTrafficTab(state);
    renderHotkeyTab();
  }

  function beginHotkeyRecording() {
    if (hotkeyBusy) return;
    hotkeyRecording = true;
    hotkeyError = '';
    renderHotkeyTab();
  }

  function cancelHotkeyRecording() {
    hotkeyRecording = false;
    hotkeyError = '';
    renderHotkeyTab();
  }

  async function saveHotkey(accelerator) {
    if (hotkeyBusy) return;
    hotkeyRecording = false;
    hotkeyBusy = true;
    hotkeyError = '';
    renderHotkeyTab();
    try {
      if (window.zapret?.setHotkey) {
        const result = await window.zapret.setHotkey(accelerator);
        if (result?.hotkey) applyInfo({ hotkey: result.hotkey });
        if (!result?.ok) {
          hotkeyError = result?.error || 'Не удалось изменить горячую клавишу.';
        }
      } else {
        const tokens = accelerator.split('+').map((token) => {
          if (token === 'CommandOrControl') return appInfo.platform === 'darwin' ? 'Cmd' : 'Ctrl';
          if (token === 'Up') return '↑';
          if (token === 'Down') return '↓';
          if (token === 'Left') return '←';
          if (token === 'Right') return '→';
          return token;
        });
        const enabled = Boolean(appInfo.hotkey?.enabled);
        applyInfo({
          hotkey: {
            accelerator,
            label: tokens.join(' + '),
            tokens,
            enabled,
            registered: enabled,
          },
        });
      }
    } catch {
      hotkeyError = 'Не удалось сохранить горячую клавишу. Попробуйте ещё раз.';
    } finally {
      hotkeyBusy = false;
      renderHotkeyTab();
      renderHotkeyHint();
    }
  }

  function resetHotkey() {
    hotkeyRecording = false;
    hotkeyError = '';
    const defaultAccelerator = appInfo.hotkey?.defaultAccelerator || 'CommandOrControl+Alt+Z';
    saveHotkey(defaultAccelerator);
  }

  async function toggleHotkeyEnabled() {
    if (hotkeyBusy) return;
    if (hotkeyRecording) {
      hotkeyRecording = false;
      hotkeyError = '';
    }
    const next = !appInfo.hotkey?.enabled;
    hotkeyBusy = true;
    hotkeyError = '';
    renderHotkeyTab();
    try {
      if (window.zapret?.setHotkeyEnabled) {
        const result = await window.zapret.setHotkeyEnabled(next);
        if (result?.hotkey) applyInfo({ hotkey: result.hotkey });
        if (!result?.ok) {
          hotkeyError = result?.error || 'Не удалось переключить горячую клавишу.';
        }
      } else {
        applyInfo({ hotkey: { enabled: next, registered: next } });
      }
    } catch {
      hotkeyError = 'Не удалось переключить горячую клавишу. Попробуйте ещё раз.';
    } finally {
      hotkeyBusy = false;
      renderHotkeyTab();
      renderHotkeyHint();
    }
  }

  function render(s) {
    if (!s) return;
    state = s;
    const busy = s.phase !== 'idle';
    const view = deriveView(s);

    document.body.classList.toggle('platform-linux', s.platform === 'linux');
    document.body.classList.toggle('platform-darwin', s.platform === 'darwin');
    els.app.dataset.mode = view.mode;
    els.app.dataset.running = s.running ? 'true' : 'false';
    els.app.dataset.phase = s.phase || 'idle';
    els.statusKicker.textContent = view.kicker;
    renderHeadline(view.a, view.b);
    els.description.textContent = view.desc;
    renderNotice(s);
    renderPrimary(s, view);
    renderUpdateButton(s);
    renderStrategyButton(s);
    renderSide(s, view);
    renderDiagnoseButton(s);
    renderLogPreview(s);
    renderLogModal(s);
    renderDiagModal(s);
    renderTrafficTab(s);

    if (popoverOpen && (busy || s.strategyLocked)) setPopover(false);
    firstRender = false;
  }

  // ---------------------------------------------------------------- UI actions

  async function onToggle() {
    setPopover(false);
    if (!window.zapret) return;
    try {
      await window.zapret.toggle();
    } catch {
      /* backend reports errors through state */
    }
  }

  async function onUpdate() {
    setPopover(false);
    if (!window.zapret) return;
    try {
      await window.zapret.update();
    } catch {
      /* backend reports errors through state */
    }
  }

  function openLogModal() {
    closeDiagModal();
    logModalOpen = true;
    logScrollToBottom = true;
    els.logModal.hidden = false;
    renderLogModal(state);
    setTimeout(() => els.logFull.focus({ preventScroll: true }), 30);
  }

  function closeLogModal() {
    logModalOpen = false;
    els.logModal.hidden = true;
  }

  function openDiagModal() {
    closeLogModal();
    diagModalOpen = true;
    els.diagModal.hidden = false;
    renderDiagModal(state);
    setTimeout(() => els.diagBody.focus({ preventScroll: true }), 30);
  }

  function closeDiagModal() {
    diagModalOpen = false;
    els.diagModal.hidden = true;
  }

  async function runDiagnose() {
    if (!window.zapret?.diagnose) return;
    if (state.phase !== 'idle' || state.diagnosing) return;
    try {
      const next = await window.zapret.diagnose();
      if (next) render(next);
    } catch {
      /* backend reports errors through state/logs */
    }
  }

  let copyResetTimer = null;
  async function copyLogs() {
    const text = (state.logs || [])
      .map((e) => `[${formatTime(e.time)}] ${e.level === 'error' ? 'ERROR' : e.level === 'warn' ? 'WARN' : 'INFO'} ${e.text}`)
      .join('\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    els.btnCopyLog.textContent = 'Скопировано';
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      els.btnCopyLog.textContent = 'Скопировать';
    }, 1600);
  }

  els.btnToggle.addEventListener('click', onToggle);
  els.btnUpdate.addEventListener('click', onUpdate);
  els.btnStrategy.addEventListener('click', () => {
    if (state.strategyLocked || state.phase !== 'idle') return;
    setPopover(!popoverOpen);
  });

  els.btnDiagnose.addEventListener('click', () => {
    if (state.phase !== 'idle' || state.diagnosing) return;
    setPopover(false);
    openDiagModal();
    runDiagnose();
  });
  els.btnRerunDiag.addEventListener('click', runDiagnose);
  els.btnCloseDiag.addEventListener('click', closeDiagModal);
  els.btnCloseDiagIcon.addEventListener('click', closeDiagModal);
  els.diagModal.addEventListener('mousedown', (event) => {
    if (event.target === els.diagModal) closeDiagModal();
  });

  els.tabControl.addEventListener('click', () => switchTab('control'));
  els.tabTraffic.addEventListener('click', () => switchTab('traffic'));
  els.tabHotkeys.addEventListener('click', () => switchTab('hotkeys'));
  const tabOrder = [
    { el: els.tabControl, name: 'control' },
    { el: els.tabTraffic, name: 'traffic' },
    { el: els.tabHotkeys, name: 'hotkeys' },
  ];
  for (const tab of tabOrder) {
    tab.el.addEventListener('keydown', (event) => {
      if (hotkeyRecording) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const index = tabOrder.indexOf(tab);
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabOrder[(index + delta + tabOrder.length) % tabOrder.length];
      next.el.focus();
      switchTab(next.name);
    });
  }

  els.trafficKindApp.addEventListener('click', () => {
    if (trafficKind === 'app' || !trafficOf(state).supported) return;
    trafficKind = 'app';
    trafficError = '';
    renderTrafficTab(state);
  });
  els.trafficKindSite.addEventListener('click', () => {
    if (trafficKind === 'site' || !trafficOf(state).supported) return;
    trafficKind = 'site';
    trafficError = '';
    renderTrafficTab(state);
  });
  els.trafficSiteInput.addEventListener('input', () => {
    trafficSiteDraft = els.trafficSiteInput.value;
  });
  els.trafficSiteForm.addEventListener('submit', (event) => {
    event.preventDefault();
    onTrafficAddSite();
  });
  els.btnPickExe.addEventListener('click', onTrafficPickExe);

  els.hotkeyHint.addEventListener('click', () => switchTab('hotkeys'));
  els.btnHotkeyToggle.addEventListener('click', toggleHotkeyEnabled);
  els.btnHotkeyEdit.addEventListener('click', () => {
    if (hotkeyRecording) cancelHotkeyRecording();
    else beginHotkeyRecording();
  });
  els.btnHotkeyReset.addEventListener('click', resetHotkey);

  els.logOpen.addEventListener('click', openLogModal);
  els.btnCloseLog.addEventListener('click', closeLogModal);
  els.btnCloseLogIcon.addEventListener('click', closeLogModal);
  els.btnCopyLog.addEventListener('click', copyLogs);
  els.logModal.addEventListener('mousedown', (event) => {
    if (event.target === els.logModal) closeLogModal();
  });

  els.noticeClose.addEventListener('click', () => {
    if (state.notice) dismissedNoticeId = state.notice.id;
    els.notice.hidden = true;
    clearTimeout(noticeTimer);
  });

  els.btnMinimize.addEventListener('click', () => window.zapret?.minimize());
  els.btnClose.addEventListener('click', () => window.zapret?.close());
  els.linkRepo.addEventListener('click', () => {
    window.zapret?.openExternal('https://github.com/Flowseal/zapret-discord-youtube');
  });

  document.addEventListener('pointerdown', (event) => {
    if (!popoverOpen) return;
    if (els.strategyPopover.contains(event.target) || els.btnStrategy.contains(event.target)) return;
    setPopover(false);
  });

  document.addEventListener('keydown', (event) => {
    if (hotkeyRecording) {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (event.key === 'Escape') {
        cancelHotkeyRecording();
        return;
      }
      if (isModifierEvent(event)) return;
      const key = codeToKeyToken(event.code);
      if (!key) {
        hotkeyError = 'Поддерживаются буквы A–Z, цифры 0–9, F1–F24, стрелки и служебные клавиши.';
        renderHotkeyTab();
        return;
      }
      const candidate = acceleratorFromEvent(event);
      if (!candidate) {
        hotkeyError = 'Добавьте Ctrl (Cmd на macOS) — например, Ctrl + Shift + ' + key + '.';
        renderHotkeyTab();
        return;
      }
      saveHotkey(candidate);
      return;
    }

    if (matchesCurrentHotkey(event)) {
      event.preventDefault();
      if (event.repeat) return;
      if (state.phase === 'idle') onToggle();
      return;
    }

    if (event.key !== 'Escape') return;
    if (diagModalOpen) {
      closeDiagModal();
    } else if (logModalOpen) {
      closeLogModal();
    } else if (popoverOpen) {
      setPopover(false);
      els.btnStrategy.focus();
    }
  });

  els.headline.addEventListener('animationend', (event) => {
    if (event.target === els.headlineB) els.headline.classList.remove('is-changing');
  });

  // ---------------------------------------------------------------- bootstrap

  if (window.zapret) {
    window.zapret.onState((next) => render(next));

    Promise.all([
      window.zapret.getState().catch(() => null),
      window.zapret.getAppInfo?.().catch(() => null) || Promise.resolve(null),
    ]).then(([initial, info]) => {
      applyInfo(info || {});
      if (initial) render(initial);
    });
  } else {
    // Preview hook used by scripts/capture.js (no backend, no IPC).
    window.__setPreviewState = (next, info) => {
      if (next?.platform) appInfo.platform = next.platform;
      applyInfo(info || {});
      render(next);
    };
    window.__previewUI = {
      openStrategyPopover: () => setPopover(true),
      closeStrategyPopover: () => setPopover(false),
      openLogs: openLogModal,
      closeLogs: closeLogModal,
      openDiagnostics: openDiagModal,
      closeDiagnostics: closeDiagModal,
      openHotkeysTab: () => switchTab('hotkeys'),
      openTrafficTab: () => switchTab('traffic'),
      openControlTab: () => switchTab('control'),
      setTrafficKind: (kind) => {
        trafficKind = kind === 'site' ? 'site' : 'app';
        trafficError = '';
        renderTrafficTab(state);
      },
      setTrafficError: (text) => {
        trafficError = text || '';
        renderTrafficTab(state);
      },
      clearTrafficError: () => {
        trafficError = '';
        renderTrafficTab(state);
      },
      startHotkeyRecording: () => {
        switchTab('hotkeys');
        beginHotkeyRecording();
      },
      dismissNotice: () => {
        if (state.notice) dismissedNoticeId = state.notice.id;
        els.notice.hidden = true;
        clearTimeout(noticeTimer);
      },
      resetNotice: () => {
        dismissedNoticeId = null;
      },
      scrollLogTop: () => {
        els.logFull.scrollTop = 0;
      },
    };
    renderHotkeyHint();
    renderHotkeyTab();
    renderTrafficTab(state);
    render(state);
  }
})();
