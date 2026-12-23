// Keeps the connection of the Diffoniq extension to Claude Desktop while
// the server behind it ends and starts again (F113, bridge 893 9699).
//
// The MCP server is DiffoniqC.exe --mcp. An update of Diffoniq asks an idle
// server to end, and a server started while the update runs ends at once
// with code 4 (F86) - started from here, also while Windows Installer is at
// work (DIFFONIQ_MCP_WAIT_FOR_INSTALLER): the setup and winget upgrade hold
// no mark of their own, and a server started between the Restart Manager's
// request and the copy would be the old one (wdiff-product 893 9e4a R1). Claude Desktop saw the extension end, started it five
// times during the update and then gave up; only quitting Desktop brought
// it back (Durchgang 13.12.2026, wdiff-product 893 a00a). This file stands
// between the two instead:
//
//   - every line goes through it, one JSON-RPC message per line;
//   - when the server ends and Desktop has not closed the connection, the
//     extension stays. Until a server runs again it answers itself: a call
//     with one sentence ("Diffoniq is being updated; ask again in a
//     minute."), tools/list and server/discover with the server's last
//     answer, initialize with its own;
//   - it starts the server again, every few seconds, until one stays (a
//     server started while the update runs ends at once with 4). The new
//     server gets the client's initialize and notifications/initialized
//     again (the handshake of 2024-11-05 to 2025-11-25); its answer to them
//     is not passed on. A request of 2026-07-28 names its version itself
//     and needs nothing again. After every new server the client is told
//     that the tools changed (in the handshake era), and the answer to the
//     client's own initialize says they can.
//
// What this does not do: a call that was running when the server ended is
// answered with the sentence, not made again - an update ends only an idle
// server, so that is a server that crashed. A background job lives in its
// server and is gone with it; an update does not end a server that has one.
// A server that outlived an update without being asked (an older Diffoniq)
// answers its next call with "restart the assistant" itself and ends; after
// that the extension starts the new one, so a reconnect is not needed.
// A server of a Diffoniq before 2.7 does not say that it waits for an
// installation (WAITS); when it ends, the extension ends with it, as before
// F113 - started again in the middle of the setup, it would be the old one
// (wdiff-product 893 1810 R4). That is judged for the connection, not for
// each server: once a server of it said so, a later start that ends at once
// is an installation that has not finished (in the middle of the setup
// Diffoniq.exe is gone and DiffoniqC.exe still there), and it is tried again
// for two minutes before the extension ends (893 d024).
//
// Started without Diffoniq (F114, wdiff-product 893 aeb8), it answers with
// the sentences of missing.js and looks again every few seconds and before
// each request; when Diffoniq has been installed meanwhile, it starts the
// server as after an update - a request that came in waits for it. Before,
// the user had to restart Claude Desktop.
//
// The connection is relayed through pipes, not inherited (F85, Durchgang
// 13.12.2026). Claude Desktop runs an extension in its built-in Node, an
// Electron utility process: there process.stdin and process.stdout are
// streams of the app, and the process's own handles are not the MCP
// connection. An inherited stdin was empty, DiffoniqC.exe read its end at
// once and ended with 0 ("Server transport closed unexpectedly").
//
// Standard error of the server is handed on; Desktop writes it into
// main.log as "[UtilityProcess stderr]", not into mcp-server-Diffoniq.log.

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const readline = require('readline');
const missing = require('./missing.js');

const UPDATING = 'Diffoniq is being updated; ask again in a minute.';
const EXIT_UPDATE_RUNNING = 4;          // DiffoniqC.exe: an update holds the mark (F86)
const RETRY_FIRST_MS = 1000;            // after a server ended
const RETRY_MS = 3000;                  // while one ends at once again
const QUICK_MS = 2000;                  // a server that ends sooner did not start
const LOOK_AGAIN_MS = 5000;             // without Diffoniq: how often to look for it (F114)
const MISSING_AFTER_MS = 120000;        // the binary gone this long: not an update any more
const UNFINISHED_AFTER_MS = 120000;     // starts that end at once this long: not an installation any more
const REPLAY_PREFIX = 'diffoniq-extension-replay-';
const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const CACHED = ['tools/list', 'server/discover'];
// what a server of 2.7 or later says when the extension starts it (R4)
const WAITS = 'DiffoniqC /mcp: started by the extension for Claude Desktop';

function say(text) {
  process.stderr.write('diffoniq (extension): ' + text + '\n');
}

function isRequest(message) {
  return message && typeof message.method === 'string' && Object.prototype.hasOwnProperty.call(message, 'id');
}

function isModern(message) {
  const meta = message && message.params && message.params._meta;
  return !!(meta && typeof meta === 'object' && Object.prototype.hasOwnProperty.call(meta, META_VERSION));
}

/** A key for an id that tells 1 from "1" */
function idKey(id) {
  return JSON.stringify(id);
}

/**
 *  Serve the connection of this process through @p binary started with
 *  @p args, and keep it while the server ends and starts again. @p locate
 *  looks for Diffoniq again (launch.locate) once the binary has gone.
 *  Without Diffoniq @p binary is null and @p absent what locate() found
 *  missing: then this answers as missing.js until Diffoniq is there (F114).
 */
function serve(binary, args, locate, absent) {
  const manifest = missing.readManifest();
  const state = {
    absent: binary ? null : absent,     // what is missing while Diffoniq is not installed (F114)
    lookTimer: null,
    child: null,
    ready: false,               // the new server has had the handshake again
    answered: false,            // this server sent a line
    startedAt: 0,
    waits: false,               // this server said it waits for an installation (R4)
    waitedBefore: false,        // a server of this connection said so (893 d024)
    everServed: false,
    clientClosed: false,
    clientInit: null,           // the client's initialize, for a new server
    clientInitialized: false,
    answeredForServer: false,   // initialize or tools/list answered here
    servers: 0,                 // servers that got as far as the handshake
    pending: new Map(),         // requests the server has not answered
    queue: [],                  // messages that wait for the handshake again
    replayId: null,
    replays: 0,
    cache: {},                  // the server's last answer to CACHED
    timer: null,
    unfinishedSince: 0,         // starts end at once since then, after a server that served
    missingSince: 0,
    missingSentence: null,
  };

  function toClient(text) {
    process.stdout.write(text + '\n');
  }

  function reply(message, result) {
    if (isModern(message) && result && typeof result === 'object' && !result.resultType) {
      result = Object.assign({ resultType: 'complete' }, result);
    }
    toClient(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }));
  }

  function replyError(message, code, text) {
    toClient(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code, message: text } }));
  }

  /** What a call is told while no server runs */
  function sentence() {
    if (state.missingSince && Date.now() - state.missingSince >= MISSING_AFTER_MS) {
      if (!state.missingSentence) {
        let found = null;
        try {
          found = locate ? locate() : null;
        } catch (e) {
          found = null;
        }
        state.missingSentence = found && !found.binary ? missing.sentenceFor(found) : UPDATING;
      }
      return state.missingSentence;
    }
    return UPDATING;
  }

  /** Without Diffoniq: is it there now? Then start its server (F114) */
  function lookAgain() {
    if (!state.absent || state.clientClosed) {
      return;
    }
    let found = null;
    try {
      found = locate ? locate() : null;
    } catch (e) {
      found = null;
    }
    if (!found) {
      return;
    }
    if (!found.binary) {
      state.absent = found;
      return;
    }
    binary = found.binary;
    state.absent = null;
    if (state.lookTimer) {
      clearInterval(state.lookTimer);
      state.lookTimer = null;
    }
    say('Diffoniq is installed now (' + binary + '); the extension starts its server');
    startServer();
  }

  /** Answer @p message here: no server runs */
  function answerHere(message) {
    if (!isRequest(message)) {
      return;                   // a notification, or the client's answer to a server that ended
    }
    if (state.absent) {
      //- the words of missing.js; listChanged, so that the tools can come later
      const out = missing.answer(message, { found: state.absent, manifest }, null);
      if (out && out.result) {
        if (message.method === 'initialize') {
          out.result.capabilities = { tools: { listChanged: true } };
        }
        if (message.method === 'initialize' || message.method === 'tools/list') {
          state.answeredForServer = true;
        }
        reply(message, out.result);
      } else if (out) {
        toClient(JSON.stringify(out));
      }
      return;
    }
    switch (message.method) {
      case 'initialize': {
        const asked = message.params && message.params.protocolVersion;
        state.answeredForServer = true;
        reply(message, {
          protocolVersion: LEGACY_VERSIONS.includes(asked) ? asked : LEGACY_VERSIONS[0],
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: 'diffoniq', title: 'Diffoniq', version: manifest.version },
          instructions: sentence() + ' Until then the tools of this server give no results.',
        });
        return;
      }
      case 'ping':
        reply(message, {});
        return;
      case 'tools/list':
        if (state.cache['tools/list']) {
          reply(message, state.cache['tools/list']);
          return;
        }
        state.answeredForServer = true;
        reply(message, {
          tools: manifest.tools.map((tool) => ({
            name: tool.name,
            description: tool.description + '. ' + sentence(),
            inputSchema: { type: 'object', additionalProperties: true },
          })),
        });
        return;
      case 'server/discover':
        if (state.cache['server/discover']) {
          reply(message, state.cache['server/discover']);
          return;
        }
        // as the extension without Diffoniq: the client falls back to initialize
        replyError(message, -32601, 'Method not found: server/discover');
        return;
      case 'tools/call':
        reply(message, { content: [{ type: 'text', text: sentence() }], isError: true });
        return;
      default:
        replyError(message, -32603, sentence());
    }
  }

  function toServer(message, raw) {
    if (isRequest(message)) {
      state.pending.set(idKey(message.id), message);
    }
    state.child.stdin.write(raw + '\n');
  }

  /** A line from the client */
  function fromClient(raw) {
    if (!raw.trim()) {
      return;
    }
    let message;
    try {
      message = JSON.parse(raw);
    } catch (e) {
      if (state.child && state.ready) {
        state.child.stdin.write(raw + '\n');        // the server says what is wrong with it
      }
      return;
    }
    if (state.absent && isRequest(message)) {
      lookAgain();
    }
    if (message && message.method === 'initialize' && !isModern(message)) {
      state.clientInit = message;
    } else if (message && message.method === 'notifications/initialized') {
      state.clientInitialized = true;
    }
    if (state.child && state.ready) {
      toServer(message, raw);
    } else if (state.child) {
      state.queue.push({ message, raw });
    } else {
      answerHere(message);
    }
  }

  /** The new server has had the handshake: pass on what waited.
   *  After an update its tools may be others (2.6 to 2.7: new ones, other
   *  descriptions): every server after the first drops what was kept of
   *  the last one, and the client is told that the tools changed - also
   *  when it never asked here (wdiff-product 893 9e4a R2). Only in the
   *  handshake era: a client of 2026-07-28 keeps tools/list for the time
   *  the answer names, and the notification is not part of that era. */
  function becomeReady() {
    state.ready = true;
    state.servers += 1;
    const another = state.servers > 1 || state.answeredForServer;
    state.answeredForServer = false;
    if (state.servers > 1) {
      state.cache = {};
    }
    if (another && state.clientInit) {
      toClient(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' }));
    }
    const waiting = state.queue;
    state.queue = [];
    for (const item of waiting) {
      if (!state.child) {
        answerHere(item.message);
      } else {
        toServer(item.message, item.raw);
      }
    }
  }

  /** A line from the server */
  function fromServer(raw) {
    state.answered = true;
    state.everServed = true;
    state.unfinishedSince = 0;
    let message = null;
    try {
      message = JSON.parse(raw);
    } catch (e) {
      message = null;
    }
    const isAnswer = message && !Object.prototype.hasOwnProperty.call(message, 'method') &&
                     Object.prototype.hasOwnProperty.call(message, 'id');
    if (isAnswer && state.replayId !== null && message.id === state.replayId) {
      state.replayId = null;
      if (state.clientInitialized) {
        state.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
      }
      becomeReady();
      return;
    }
    if (isAnswer) {
      const asked = state.pending.get(idKey(message.id));
      if (asked) {
        state.pending.delete(idKey(message.id));
        if (CACHED.includes(asked.method) && message.result) {
          state.cache[asked.method] = message.result;
        }
        //- the server says its tools never change, and a client may then
        //  pass over the notification that a new server's tools did (R2)
        const tools = asked.method === 'initialize' && message.result && message.result.capabilities &&
                      message.result.capabilities.tools;
        if (tools && typeof tools === 'object') {
          tools.listChanged = true;
          toClient(JSON.stringify(message));
          return;
        }
      }
    }
    toClient(raw);
  }

  function end(code) {
    process.stdout.write('', () => process.exit(code));
  }

  function schedule(ms) {
    if (!state.timer && !state.clientClosed) {
      state.timer = setTimeout(() => {
        state.timer = null;
        startServer();
      }, ms);
    }
  }

  function startServer() {
    let child;
    try {
      //- the server waits for Windows Installer as for an update: the setup
      //  and winget upgrade hold no mark of their own (R1)
      child = spawn(binary, args, { stdio: 'pipe', windowsHide: true,
                                    env: Object.assign({}, process.env, { DIFFONIQ_MCP_WAIT_FOR_INSTALLER: '1' }) });
    } catch (e) {
      child = null;
    }
    if (!child || !child.pid) {
      //- the binary is gone: an update replaces it, or Diffoniq was removed
      if (child) {
        child.on('error', () => {});
      }
      if (!state.everServed && !state.missingSince) {
        say('could not start ' + binary);
        end(1);
        return;
      }
      state.missingSince = state.missingSince || Date.now();
      schedule(RETRY_MS);
      return;
    }
    state.missingSince = 0;
    state.missingSentence = null;
    state.child = child;
    state.answered = false;
    state.startedAt = Date.now();
    say('server started, process ' + child.pid);
    child.stdin.on('error', () => {});        // it ended while a message was on its way
    child.on('error', () => {});              // 'close' follows
    state.waits = false;
    readline.createInterface({ input: child.stderr, terminal: false }).on('line', (line) => {
      if (line.startsWith(WAITS)) {
        state.waits = true;
        state.waitedBefore = true;
      }
      process.stderr.write(line + '\n');
    });
    readline.createInterface({ input: child.stdout, terminal: false }).on('line', fromServer);
    child.on('close', (code) => onServerEnd(child, code));
    if (state.clientInit) {
      state.ready = false;
      state.replayId = REPLAY_PREFIX + (++state.replays);
      const again = Object.assign({}, state.clientInit, { id: state.replayId });
      child.stdin.write(JSON.stringify(again) + '\n');
    } else {
      becomeReady();
    }
  }

  function onServerEnd(child, code) {
    if (state.child !== child) {
      return;
    }
    const lived = Date.now() - state.startedAt;
    const answered = state.answered;
    state.child = null;
    state.ready = false;
    state.replayId = null;
    if (state.clientClosed) {
      end(code === null ? 1 : code);
      return;
    }
    //- R4: a server that did not say it waits for an installation is of a
    //  Diffoniq before 2.7. Started again in the middle of the setup that
    //  ends it, it would be the old one; the extension ends with it, as
    //  before F113 (wdiff-product 893 1810) - unless a server of this
    //  connection said it: then this one ended before it could (d024)
    if (code !== EXIT_UPDATE_RUNNING && !state.waits && !state.waitedBefore) {
      say('the server ended (' + code + '); it does not wait for an installation (Diffoniq before 2.7), ' +
          'so the extension ends with it');
      end(code === null ? 1 : code);
      return;
    }
    //- what the server will not answer any more
    const unanswered = Array.from(state.pending.values()).concat(state.queue.map((item) => item.message));
    state.pending.clear();
    state.queue = [];
    for (const message of unanswered) {
      answerHere(message);
    }
    const atOnce = code !== EXIT_UPDATE_RUNNING && !answered && lived < QUICK_MS;
    if (atOnce && !state.everServed) {
      //- it did not start, and none did before: the extension ends as before
      say('the server ended at once with ' + code + '; the extension ends too');
      end(code === null ? 1 : code);
      return;
    }
    if (atOnce) {
      //- the installation has not finished (Diffoniq.exe gone, DiffoniqC.exe
      //  there): again in a few seconds, for two minutes (893 d024)
      state.unfinishedSince = state.unfinishedSince || Date.now();
      if (Date.now() - state.unfinishedSince >= UNFINISHED_AFTER_MS) {
        say('the server has ended at once with ' + code + ' for two minutes; the extension ends too');
        end(code === null ? 1 : code);
        return;
      }
      say('the server ended at once (' + code + '); the installation has not finished, the extension tries again');
      schedule(RETRY_MS);
      return;
    }
    if (code !== EXIT_UPDATE_RUNNING || state.everServed || state.clientInit) {
      say('the server ended (' + code + '); the extension keeps the connection and starts it again');
    }
    schedule(code === EXIT_UPDATE_RUNNING ? RETRY_MS : RETRY_FIRST_MS);
  }

  const lines = readline.createInterface({ input: process.stdin, terminal: false });
  lines.on('line', fromClient);
  lines.on('close', () => {
    state.clientClosed = true;
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    if (state.lookTimer) {
      clearInterval(state.lookTimer);
      state.lookTimer = null;
    }
    if (state.child) {
      state.child.stdin.end();              // 'close' of the server ends this process
    } else {
      end(0);
    }
  });
  if (state.absent) {
    say(missing.sentenceFor(state.absent));
    state.lookTimer = setInterval(lookAgain, LOOK_AGAIN_MS);
  } else {
    startServer();
  }
}

module.exports = { serve, UPDATING };
