#!/usr/bin/env node
// diffoniq - the command line of Diffoniq (--report, --sync, --totext, ...),
// with the arguments handed on as given. lib/launch.js finds the binary.

'use strict';

require('../lib/launch.js').run('diffoniq', process.argv.slice(2));
