// What the Diffoniq extension answers while Diffoniq cannot be started
// (F85): a small MCP server over stdio, one JSON-RPC message per line, that
// lists the tools of the manifest and answers every call with one sentence -
// what is missing and where to get it. It compares nothing.
//
// Only the handshake of 2024-11-05 to 2025-11-25 (initialize) is spoken. A
// client that probes for a later one (server/discover) gets "method not
// found" and falls back to it.
//
// Since F114 keeper.js speaks these words while Diffoniq is missing, and
// starts the server itself once Diffoniq has been installed: the sentence
// "installed now, restart Claude Desktop" is gone.
//
// The texts ask the assistant to call a tool anyway when the user asks for
// what it does, and to say the answer before doing it another way. Told only
// "not available yet", Claude went straight to git and never mentioned
// Diffoniq (Durchgang F86/F85, step 4, 13.12.2026; wording: wdiff-product).

'use strict';

const fs = require('fs');
const path = require('path');

const DOWNLOAD_PAGE = 'https://diffoniq.com/download/';

const NOT_INSTALLED =
  'Diffoniq is not installed on this computer, and this extension needs it. ' +
  'Install Diffoniq from ' + DOWNLOAD_PAGE + '; the extension finds it by itself, without a restart.';

const SAY_IT_FIRST = ' Tell the user this first; only then do what they asked another way.';

/** The sentence for what launch.locate() found missing */
function sentenceFor(found) {
  if (found.code === 'not-installed') {
    return NOT_INSTALLED;
  }
  // DIFFONIQ_BIN names no file, an unsupported system: launch's own words
  return 'Diffoniq cannot be started: ' + found.reason;
}

/** What tools/list says of one tool of the manifest */
function describeTool(tool, found) {
  return tool.description + '. Gives no result until Diffoniq can be used: ' + sentenceFor(found) +
         ' When the user asks for this, call it anyway: its answer is what to tell the user, ' +
         'before doing it another way.';
}

/** name, version and tools of the bundle, from its manifest */
function readManifest() {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
    return {
      version: String(manifest.version || '0.0.0'),
      tools: Array.isArray(manifest.tools) ? manifest.tools : [],
    };
  } catch (e) {
    return { version: '0.0.0', tools: [] };
  }
}

/**
 *  Answer one message. @p state holds what was found missing and the
 *  manifest. @return the answer, or undefined for a notification
 */
function answer(message, state) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const hasId = Object.prototype.hasOwnProperty.call(message, 'id');
  if (!hasId) {
    return undefined;       // a notification: nothing to say
  }
  const reply = (result) => ({ jsonrpc: '2.0', id: message.id, result });
  switch (message.method) {
    case 'initialize': {
      const asked = message.params && message.params.protocolVersion;
      return reply({
        protocolVersion: typeof asked === 'string' ? asked : '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'diffoniq', title: 'Diffoniq', version: state.manifest.version },
        instructions: sentenceFor(state.found) + ' Until then the tools of this server give no results. ' +
                      'When the user asks for what they are made for - comparing folders, archives or ' +
                      'files, reading a document as text, finding duplicates, previewing a sync or ' +
                      'checking a backup - tell the user this first; only then do it another way.',
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({
        tools: state.manifest.tools.map((tool) => ({
          name: tool.name,
          description: describeTool(tool, state.found),
          inputSchema: { type: 'object', additionalProperties: true },
        })),
      });
    case 'tools/call':
      return reply({ content: [{ type: 'text', text: sentenceFor(state.found) + SAY_IT_FIRST }], isError: true });
    default:
      return { jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Method not found: ' + message.method } };
  }
}

module.exports = { answer, sentenceFor, readManifest, NOT_INSTALLED };
