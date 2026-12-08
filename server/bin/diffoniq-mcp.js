#!/usr/bin/env node
// diffoniq-mcp - starts the MCP server that comes with Diffoniq.
//
// The server itself is part of Diffoniq (DiffoniqC.exe /mcp under Windows,
// diffoniq --mcp under Linux). This starter only finds it and hands stdin,
// stdout and stderr through, so that `npx diffoniq-mcp` works in any MCP
// client. It has no dependencies; lib/launch.js says where it looks.

'use strict';

require('../lib/launch.js').run('diffoniq-mcp', ['--mcp']);
