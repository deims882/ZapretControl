'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  DEFAULT_HOTKEY,
  normalizeAccelerator,
  acceleratorLabel,
  isHotkeyEnabled,
} = require('../app/hotkey');
const {
  normalizeDomain,
  parseDomainList,
  mergeManagedBlock,
  activeDomainsFromTraffic,
} = require('../app/traffic');

const ROOT = path.join(__dirname, '..');

test('горячие клавиши нормализуются и требуют основной модификатор', () => {
  assert.equal(DEFAULT_HOTKEY, 'CommandOrControl+Alt+Z');
  assert.equal(normalizeAccelerator('Cmd+Alt+Z'), 'CommandOrControl+Alt+Z');
  assert.equal(normalizeAccelerator('ctrl + shift + f5'), 'CommandOrControl+Shift+F5');
  assert.equal(normalizeAccelerator('Alt+Z'), null);
  assert.equal(normalizeAccelerator('Ctrl+Alt+Alt+Z'), null);
  assert.equal(acceleratorLabel(DEFAULT_HOTKEY, 'darwin'), 'Cmd + Alt + Z');
  assert.equal(acceleratorLabel(DEFAULT_HOTKEY, 'win32'), 'Ctrl + Alt + Z');
  assert.equal(isHotkeyEnabled(true), true);
  assert.equal(isHotkeyEnabled('true'), false);
});

test('домены очищаются от URL, www и IDN', () => {
  assert.equal(normalizeDomain('https://www.YouTube.com/watch?v=1'), 'youtube.com');
  assert.equal(normalizeDomain('sub.example.co.uk:443'), 'sub.example.co.uk');
  assert.equal(normalizeDomain('пример.рф'), 'xn--e1afmkfd.xn--p1ai');
  assert.equal(normalizeDomain('not a domain'), null);
  assert.equal(normalizeDomain('127.0.0.1'), null);
  assert.deepEqual(parseDomainList('ya.ru, https://vk.com; bad domain').domains, ['ya.ru', 'vk.com']);
});

test('управляемый блок списка сохраняет пользовательские строки', () => {
  const existing = 'my-own.example\r\ndomain.example.abc\r\ndomain.example.abc\r\n';
  const first = mergeManagedBlock(existing, ['spotify.com', 'scdn.co']);
  assert.match(first, /^my-own\.example\r\ndomain\.example\.abc\r\ndomain\.example\.abc\r\n/);
  assert.match(first, /# >>> Zapret Control: selected apps and sites >>>\r\nspotify\.com\r\nscdn\.co\r\n# <<< Zapret Control <<<\r\n$/);

  const second = mergeManagedBlock(first, ['soundcloud.com']);
  assert.equal((second.match(/Zapret Control: selected apps/g) || []).length, 1);
  assert.match(second, /soundcloud\.com/);
  assert.doesNotMatch(second, /spotify\.com/);
  assert.match(second, /my-own\.example/);

  const cleared = mergeManagedBlock(second, []);
  assert.doesNotMatch(cleared, /Zapret Control: selected/);
  assert.match(cleared, /my-own\.example/);
});

test('активные домены собираются из приложений, сайтов и своих доменов', () => {
  const domains = activeDomainsFromTraffic({
    apps: ['spotify'],
    sites: ['site-soundcloud'],
    custom: [{ kind: 'site', domains: ['example.org', 'www.example.org'] }],
  });
  assert.ok(domains.includes('spotify.com'));
  assert.ok(domains.includes('soundcloud.com'));
  assert.ok(domains.includes('example.org'));
  assert.equal(domains.filter((d) => d === 'example.org').length, 1);
});

test('на свежей установке выбрана стратегия FAKE TLS AUTO ALT3', () => {
  const mac = fs.readFileSync(path.join(ROOT, 'app/backend/macos.js'), 'utf8');
  const win = fs.readFileSync(path.join(ROOT, 'app/backend/windows.js'), 'utf8');
  assert.match(mac, /const DEFAULT_STRATEGY = 'general-fake-tls-auto-alt3'/);
  assert.match(win, /const DEFAULT_STRATEGY = 'general \(FAKE TLS AUTO ALT3\)\.bat'/);
  assert.match(win, /find\(DEFAULT_STRATEGY\) \|\| find\('general\.bat'\)/);
});
