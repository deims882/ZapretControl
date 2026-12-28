'use strict';

const { WindowsBackend } = require('./windows');
const { LinuxBackend } = require('./linux');
const { MacBackend } = require('./macos');

function createBackend(app) {
  if (process.platform === 'win32') return new WindowsBackend(app);
  if (process.platform === 'darwin') return new MacBackend(app);
  return new LinuxBackend(app);
}

module.exports = { createBackend };
