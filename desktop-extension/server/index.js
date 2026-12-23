// Entry point of the Diffoniq extension for Claude Desktop (diffoniq.mcpb,
// F85). Claude Desktop starts it with its own Node.
//
// The MCP server itself is part of Diffoniq (DiffoniqC.exe /mcp). This file
// finds it, as the npm package diffoniq-mcp does (lib/launch.js is that
// package's file, copied in when the bundle is packed), and starts it
// behind keeper.js, which relays the connection and keeps it while an
// update of Diffoniq ends the server and starts a new one (F113).
//
// One thing differs from the npm starter. A command that cannot start says
// why on standard error and ends, and whoever typed it reads that. In Claude
// Desktop nobody reads standard error: an extension that ends at once is
// just "not working". So without Diffoniq this file stays and answers as a
// small MCP server that says, to the assistant, what is missing and where
// to get it (missing.js), and looks again: installed meanwhile, Diffoniq's
// server starts without a restart of Claude Desktop (F114).

'use strict';

const launch = require('./lib/launch.js');

const found = launch.locate();
//- without Diffoniq keeper.js answers with the words of missing.js and
//  starts the server once Diffoniq has been installed (F114)
require('./keeper.js').serve(found.binary || null, ['--mcp'], launch.locate, found.binary ? null : found);
