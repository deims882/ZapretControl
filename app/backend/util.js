'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pathExists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

/**
 * Runs a command without a shell and collects stdout/stderr.
 * Never rejects on a non-zero exit code; inspect `code` instead.
 */
function runCommand(file, args = [], options = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(file, args, {
        windowsHide: true,
        ...options,
      });
    } catch (error) {
      resolve({ code: -1, stdout: '', stderr: String(error.message || error), error });
      return;
    }

    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = options.timeout
      ? setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {
            /* ignore */
          }
        }, options.timeout)
      : null;

    child.stdout?.on('data', (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > 200_000) stdout = stdout.slice(-100_000);
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 100_000) stderr = stderr.slice(-50_000);
    });

    const done = (code) => {
      if (finished) return;
      finished = true;
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    };

    child.on('error', (error) => {
      stderr += String(error.message || error);
      done(-1);
    });
    child.on('close', (code) => done(code));
  });
}

/** Compare dotted numeric versions. Returns 1, 0 or -1. */
function compareVersions(a, b) {
  const parse = (v) =>
    String(v || '')
      .replace(/^v/i, '')
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map((n) => parseInt(n, 10));
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

function cleanVersion(v) {
  return String(v || '').trim().replace(/^v/i, '');
}

function nowIso() {
  return new Date().toISOString();
}

function makeTempDir(prefix) {
  return fsp.mkdtemp(path.join(os.tmpdir(), prefix));
}

async function removeDirSafe(dir) {
  if (!dir) return;
  try {
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  } catch {
    /* best effort */
  }
}

/** Simple fetch with timeout + friendly error. */
async function httpText(url, { timeout = 20000, headers = {} } = {}) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'ZapretControl/1.4.0 (+https://github.com/Flowseal/zapret-discord-youtube)',
      'Cache-Control': 'no-cache',
      ...headers,
    },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    const err = new Error(`HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return response.text();
}

async function httpJson(url, { timeout = 20000 } = {}) {
  const text = await httpText(url, {
    timeout,
    headers: { Accept: 'application/vnd.github+json' },
  });
  return JSON.parse(text);
}

/** Resolve the tag of the latest GitHub release without using the rate-limited API. */
async function latestReleaseTag(repo, { timeout = 20000 } = {}) {
  const url = `https://github.com/${repo}/releases/latest`;
  const response = await fetch(url, {
    redirect: 'manual',
    headers: { 'User-Agent': 'ZapretControl/1.4.0' },
    signal: AbortSignal.timeout(timeout),
  });
  const location = response.headers.get('location') || '';
  const match = location.match(/\/releases\/tag\/([^/?#]+)/);
  if (match) return decodeURIComponent(match[1]);
  if (response.ok) {
    const html = await response.text();
    const canonical = html.match(/\/releases\/tag\/([^"?#]+)/);
    if (canonical) return decodeURIComponent(canonical[1]);
  }
  throw new Error(`Не удалось определить последнюю версию (HTTP ${response.status})`);
}

/** Fetch latest release metadata using the GitHub API (with a redirect fallback). */
async function latestRelease(repo, { timeout = 20000 } = {}) {
  try {
    const data = await httpJson(`https://api.github.com/repos/${repo}/releases/latest`, { timeout });
    if (data && data.tag_name) {
      return {
        tag: cleanVersion(data.tag_name),
        publishedAt: data.published_at || null,
        assets: Array.isArray(data.assets) ? data.assets : [],
      };
    }
  } catch {
    /* API is rate limited quite often — fall through to the HTML redirect */
  }
  const tag = cleanVersion(await latestReleaseTag(repo, { timeout }));
  return { tag, publishedAt: null, assets: [] };
}

/** Download a file while reporting progress. Returns number of bytes written. */
async function downloadFile(url, destPath, onProgress = () => {}) {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'ZapretControl/1.4.0', Accept: 'application/octet-stream' },
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok || !response.body) {
    const err = new Error(`HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  const total = Number(response.headers.get('content-length')) || 0;
  await fsp.mkdir(path.dirname(destPath), { recursive: true });
  const stream = fs.createWriteStream(destPath);
  let received = 0;
  onProgress({ received, total, percent: 0 });

  try {
    for await (const chunk of response.body) {
      const buf = Buffer.from(chunk);
      received += buf.length;
      if (!stream.write(buf)) {
        await new Promise((resolve, reject) => {
          stream.once('drain', resolve);
          stream.once('error', reject);
        });
      }
      onProgress({
        received,
        total,
        percent: total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 0,
      });
    }
  } finally {
    await new Promise((resolve, reject) => {
      stream.once('error', reject);
      stream.end(resolve);
    });
  }

  onProgress({ received, total: total || received, percent: 100 });
  return received;
}

/** Recursively count files (used for the progress fallback when there is no Content-Length). */
async function listFilesRecursive(dir) {
  const out = [];
  async function walk(current) {
    const entries = await fsp.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) out.push(full);
    }
  }
  if (!pathExists(dir)) return out;
  await walk(dir);
  return out;
}

function friendlyNetworkError(error) {
  const text = String(error?.message || error || '');
  if (/HTTP 403|rate limit/i.test(text)) {
    return 'GitHub временно ограничил запросы. Попробуйте ещё раз через минуту.';
  }
  if (/HTTP 404/i.test(text)) {
    return 'Не удалось найти файл релиза на GitHub. Возможно, вышла новая версия — попробуйте позже.';
  }
  if (/timeout|aborted|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|network/i.test(text)) {
    return 'Нет соединения с GitHub. Проверьте интернет и попробуйте снова.';
  }
  return text || 'Неизвестная ошибка сети';
}

module.exports = {
  sleep,
  pathExists,
  formatBytes,
  runCommand,
  compareVersions,
  cleanVersion,
  nowIso,
  makeTempDir,
  removeDirSafe,
  httpText,
  httpJson,
  latestReleaseTag,
  latestRelease,
  downloadFile,
  listFilesRecursive,
  friendlyNetworkError,
};
