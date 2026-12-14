// Finds the Diffoniq binary for this computer and starts it with stdin,
// stdout and stderr handed through. Shared by the two commands of the
// package: diffoniq-mcp (the MCP server) and diffoniq (the command line).
//
// Windows: the installed Diffoniq (DiffoniqC.exe), found through the App
// Paths key the installer writes. Linux: the binary of the package
// @diffoniq/linux-x64 or @diffoniq/linux-arm64, which npm installs as an
// optional dependency on that system only. DIFFONIQ_BIN goes first on both
// (bridge 737 e65b): a binary from the tar.gz, or a build of one's own.

'use strict';

const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const DOWNLOAD = 'https://diffoniq.com/';

let commandName = 'diffoniq-mcp';

/** Says it on standard error and ends: the way of the two commands */
function die(text) {
  process.stderr.write(commandName + ': ' + text + '\n');
  process.exit(1);
}

/** Why no binary can be started here. Thrown while one is looked for, so
 *  that a caller can say it its own way: the commands end with it (run),
 *  the bundle for Claude Desktop tells the assistant (locate, F85). */
class NotFound extends Error {}

/** @p code says which reason it is, for a caller with words of its own:
 *  'not-installed' is the one that has a code so far */
function fail(text, code) {
  const error = new NotFound(text);
  error.code = code || 'other';
  throw error;
}

// Reads the default value of the App Paths key in the 64-bit view of the
// registry (where the x64 installer writes it, also when this Node is a
// 32-bit one), per user and per machine, one line each, as UTF-8. reg.exe
// printed it in the console's code page, which turned a path like
// C:\Users\Jürgen into something else, and read the 32-bit view from a
// 32-bit Node (review 717 W5). Both values are printed: a stale per-user
// entry must not hide the machine's install (AK6).
const READ_APP_PATHS = [
  '$ErrorActionPreference = "Stop"',
  '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
  '$sub = "Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Diffoniq.exe"',
  'foreach ($hive in "CurrentUser", "LocalMachine") {',
  '  $key = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive, "Registry64").OpenSubKey($sub)',
  '  if ($key) { $value = $key.GetValue(""); if ($value) { [Console]::Out.WriteLine($value) } }',
  '}',
].join('\n');

/** The folders App Paths names for Diffoniq.exe, per user first. */
function foldersFromAppPaths() {
  const systemRoot = process.env.SystemRoot || 'C:\\Windows';
  const powershell = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    const out = execFileSync(powershell,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', READ_APP_PATHS],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 8000 });
    const folders = out.split(/\r?\n/)
      .map((line) => line.trim().replace(/^"|"$/g, ''))
      .filter((exe) => exe)
      .map((exe) => path.dirname(exe));
    if (folders.length > 0) {
      return folders;
    }
  } catch (e) {
    // no PowerShell, or a locked-down one: try reg.exe below
  }
  return foldersFromRegExe();
}

// Second try where PowerShell may not run .NET calls (Constrained Language
// Mode under AppLocker or WDAC, review 717 AI6): reg.exe in the 64-bit view.
// Not "reg query": its output is in the console code page, and a folder like
// C:\Users\Jürgen came out mangled and was then "not installed" (AJ6).
// "reg export" writes a .reg file in UTF-16, read here.
function foldersFromRegExe(subKey = 'Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Diffoniq.exe') {
  const os = require('os');
  const folders = [];
  for (const hive of ['HKCU', 'HKLM']) {
    const file = path.join(os.tmpdir(), 'diffoniq-mcp-' + process.pid + '-' + hive + '.reg');
    try {
      execFileSync('reg.exe', ['export', hive + '\\' + subKey, file, '/reg:64', '/y'],
        { stdio: 'ignore', windowsHide: true, timeout: 4000 });
      const text = fs.readFileSync(file).toString('utf16le').replace(/^\uFEFF/, '');
      // @="C:\\Program Files\\Diffoniq\\Diffoniq.exe" - backslash and quote escaped
      const match = text.match(/^@="((?:[^"\\]|\\.)*)"/m);
      if (match) {
        const exe = match[1].replace(/\\(.)/g, '$1').replace(/^"|"$/g, '');
        folders.push(path.dirname(exe));
      }
    } catch (e) {
      // not installed for this hive
    } finally {
      try { fs.unlinkSync(file); } catch (e) { /* not written */ }
    }
  }
  return folders;
}

function findServer() {
  const candidates = [];
  if (process.env.DIFFONIQ_HOME) {
    candidates.push(path.join(process.env.DIFFONIQ_HOME, 'DiffoniqC.exe'));
  }
  // every App Paths entry, each checked below: the first that exists wins
  for (const folder of foldersFromAppPaths()) {
    candidates.push(path.join(folder, 'DiffoniqC.exe'));
  }
  if (process.env.ProgramFiles) {
    candidates.push(path.join(process.env.ProgramFiles, 'Diffoniq', 'DiffoniqC.exe'));
  }
  return candidates.find((file) => {
    try {
      return fs.statSync(file).isFile();
    } catch (e) {
      return false;
    }
  });
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch (e) {
    return false;
  }
}

const LINUX_PACKAGES = { x64: '@diffoniq/linux-x64', arm64: '@diffoniq/linux-arm64' };

/** True where the C library is not glibc (Alpine and other musl systems):
 *  Node's report names the glibc version only where glibc runs it. */
function isMusl() {
  try {
    const report = process.report && process.report.getReport();
    if (report && report.header) {
      return !report.header.glibcVersionRuntime;
    }
  } catch (e) {
    // no report: ask the file system below
  }
  // musl's loader is /lib/ld-musl-<arch>.so.1 (grok-wdiff AX17)
  try {
    return fs.readdirSync('/lib').some((name) => name.startsWith('ld-musl-'));
  } catch (e) {
    return false;
  }
}

/** The binary of the platform package. npm installs that package only on a
 *  matching system (os, cpu, libc), so a missing one says why. */
function findLinuxBinary() {
  const pkg = LINUX_PACKAGES[process.arch];
  if (!pkg) {
    fail('Diffoniq for Linux is built for x64 and arm64, not for ' + process.arch + '. See ' + DOWNLOAD);
  }
  if (isMusl()) {
    fail('Diffoniq for Linux needs glibc 2.28 or later; this system uses musl (Alpine?). ' +
         'A Debian- or Ubuntu-based image works. See ' + DOWNLOAD);
  }
  let manifest;
  try {
    manifest = require.resolve(pkg + '/package.json');
  } catch (e) {
    fail('the package ' + pkg + ' is missing. It comes with diffoniq-mcp unless optional ' +
         'dependencies were left out (--omit=optional, --no-optional); install again without ' +
         'that, or set DIFFONIQ_BIN to a diffoniq binary.');
  }
  // the resolution climbs node_modules upwards: a missing package of our own
  // may be found as an older one further up - never start that (grok-wdiff AX16)
  const own = require('../package.json').version;
  const found = JSON.parse(fs.readFileSync(manifest, 'utf8')).version;
  if (found !== own) {
    fail('found ' + pkg + ' ' + found + ' at ' + path.dirname(manifest) + ', but diffoniq-mcp ' +
         own + ' needs ' + own + '. Install diffoniq-mcp again (without --omit=optional), ' +
         'or set DIFFONIQ_BIN to a diffoniq binary.');
  }
  const binary = path.join(path.dirname(manifest), 'bin', 'diffoniq');
  // a tarball packed elsewhere may not carry the executable bit
  try {
    fs.accessSync(binary, fs.constants.X_OK);
  } catch (e) {
    try {
      fs.chmodSync(binary, 0o755);
    } catch (e2) {
      fail(binary + ' is not executable, and this user cannot change that (chmod +x).');
    }
  }
  return binary;
}

/** The binary to start: DIFFONIQ_BIN, else the one of this system */
function findBinary() {
  if (process.env.DIFFONIQ_BIN) {
    // resolved here: spawn looks a name without a slash up in PATH, so the
    // file checked and the file started could differ (grok-wdiff AX15)
    const binary = path.resolve(process.env.DIFFONIQ_BIN);
    if (!isFile(binary)) {
      fail('DIFFONIQ_BIN names ' + process.env.DIFFONIQ_BIN + ', which is not a file.');
    }
    return binary;
  }
  if (process.platform === 'linux') {
    return findLinuxBinary();
  }
  if (process.platform !== 'win32') {
    fail('Diffoniq runs on Windows and Linux. See ' + DOWNLOAD);
  }
  const server = findServer();
  if (!server) {
    fail('Diffoniq is not installed (DiffoniqC.exe not found). Install it from ' + DOWNLOAD +
         ', or set DIFFONIQ_HOME to the folder of a portable copy.', 'not-installed');
  }
  return server;
}

/** The binary to start, or the reason there is none: { binary: <path> } or
 *  { reason: <one sentence>, code: 'not-installed' | 'other' }. Never ends
 *  the process. */
function locate() {
  try {
    return { binary: findBinary() };
  } catch (e) {
    if (e instanceof NotFound) {
      return { reason: e.message, code: e.code };
    }
    throw e;
  }
}

/** Find the binary, start it with @p args and end with its exit code */
function run(name, args) {
  commandName = name;
  const found = locate();
  if (!found.binary) {
    die(found.reason);
  }
  start(name, found.binary, args);
}

/** Start @p binary with @p args and end with its exit code */
function start(name, binary, args) {
  commandName = name;
  const child = spawn(binary, args, { stdio: 'inherit', windowsHide: true });
  child.on('error', (err) => {
    // an existing binary the kernel cannot run: its loader is missing,
    // which on Linux means no glibc (AX17) - say that, not just ENOENT
    if (err.code === 'ENOENT' && process.platform === 'linux' && isFile(binary)) {
      die('could not start ' + binary + ': this system lacks what it needs to run - ' +
          'glibc 2.28 or later (musl, as on Alpine, is not enough). ' +
          'A Debian- or Ubuntu-based system works. See ' + DOWNLOAD);
    }
    die('could not start ' + binary + ': ' + err.message);
  });
  const forwarded = ['SIGINT', 'SIGTERM'];
  child.on('exit', (code, signal) => {
    if (code === null && signal && process.platform !== 'win32') {
      // end as the child did, so the caller sees the signal (128+n), not 1
      for (const s of forwarded) {
        process.removeAllListeners(s);
      }
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code === null ? 1 : code);
  });
  for (const signal of forwarded) {
    process.on(signal, () => child.kill(signal));   // the same signal, not always SIGTERM
  }
}

module.exports = { run, locate, start };
