# diffoniq-mcp

Starts the MCP server of [Diffoniq](https://diffoniq.com/), the folder,
archive and file comparison, so AI assistants can use it as a tool. Windows
and Linux (x64 and arm64, glibc 2.28 or later).

**Windows:** the server is part of Diffoniq (`DiffoniqC.exe /mcp`, installed
and signed with it). This package only finds it and passes the connection
through. **Diffoniq must be installed** (version 2.3 or later); a portable
copy works too when `DIFFONIQ_HOME` names its folder.

**Linux:** the server is the `diffoniq` binary, which comes with this package
as `@diffoniq/linux-x64` or `@diffoniq/linux-arm64`; npm installs the one that
fits. Nothing else to install. On Alpine and other musl systems it does not
run; a Debian- or Ubuntu-based image does.

`DIFFONIQ_BIN` names a binary to use instead, on both systems.

## Tools

No tool changes a file of yours; `snapshot_folder` keeps its snapshots in Diffoniq's own folder. On Windows, `open_in_diffoniq` shows a comparison in a Diffoniq window; there you can edit and synchronize yourself, as in any Diffoniq window.

| Tool | What it does |
|---|---|
| `compare_tree` | Compare two folders or archives (ZIP, 7z, nested archives are looked into): what differs, what exists on one side only |
| `compare_file` | Compare two text files: the lines that differ, with line numbers; two pictures that differ come with the changed areas and a picture of both sides |
| `compare_table` | Compare two tables (CSV, TSV, xlsx, xls, ods, also inside an archive) by a key column, whatever the row order: the counts, each changed row with the cells that differ, the rows on one side only. Without `key` Diffoniq chooses the column and names it |
| `convert_file` | Read one Word, Excel, PowerPoint, OpenDocument, EPUB, PDF or JSON file as text, each line with its sheet and row, slide, page or section; the file may lie in an archive |
| `sync_preview` | What synchronizing a target folder would create, copy, rename or delete - a dry run. It leaves the plan as a file and names it; once the user agrees, `diffoniq --sync --execute-plan <file>` carries out exactly that plan |
| `verify_target` | Check a backup against the list of checksums a synchronization with `--manifest` left in it: what differs, is missing or cannot be read. With `snapshot`, what is new, changed or deleted in a folder since a snapshot of it; `quick` compares sizes and times only |
| `snapshot_folder` | Read every file below a folder once and keep their checksums, sizes and times under a name, in Diffoniq's own folder, never in the folder itself; later, `verify_target` with `snapshot` says what changed since. The same name replaces the earlier snapshot |
| `find_duplicates` | The files below one or more folders that have the same content, the group that wastes the most space first. It lists, it deletes nothing; archives are compared as files |
| `dedupe_preview` | Which copies of duplicate files would go to the Recycle Bin (the trash under Linux), by the rules in `keep` for the copy that stays; Diffoniq never guesses which copy stays. It plans and deletes nothing; once the user agrees, `diffoniq --duplicates --execute-plan <file>` carries out exactly that plan, nothing deleted for good |
| `list_tree` | What one folder or archive holds (ZIP, 7z, TAR, also an archive inside an archive): the files, folders and bytes below it and the largest folders first, then one folder at a time; `path` goes into a folder, `pattern` lists the matching files below it |
| `read_file` | Read one text file as its lines, also from inside an archive without unpacking it; names the encoding and the number of lines. A document is read through its converter, a binary file is named as one |
| `search_text` | Where a text stands in the files below a folder, also inside archives without unpacking them and in Word, Excel, PowerPoint, OpenDocument, EPUB and PDF files: each match with its file and line, page, sheet and row or slide. Plain text, not a pattern; files it could not search are named |
| `job_status` | How far a background job has got, and its answer when it is done. Every tool that reads files (`compare_tree`, `compare_file`, `compare_table`, `convert_file`, `read_file`, `sync_preview`, `verify_target`, `snapshot_folder`, `find_duplicates`, `dedupe_preview`, `list_tree`, `search_text`) runs as a job with `background: true`; without `job` it lists the jobs of the session |
| `job_cancel` | Stop a background job |
| `open_in_diffoniq` | Windows only: show the comparison of two folders, archives or files in a Diffoniq window, for the user to look at. Returns at once and learns nothing of what the user does there |

Every answer starts with a summary of the whole comparison, then lists up to
200 entries (`limit` asks for more, `only` for certain states). A path that
does not exist or cannot be read comes back as an error that names it.

Tested with the official SDKs. The server works with the official MCP SDKs for
TypeScript (2.4.0) and Python (2.3.0), with protocol version 2025-11-25 and with
the newer 2026-07-28.

## Set-up

`@latest-2` is the newest 2.x release: npx checks for it at every start, so
fixes arrive, and it stays below 3.0, for which a 2.x license does not count.

Claude Code:

```
claude mcp add diffoniq -- npx -y diffoniq-mcp@latest-2
```

Claude Desktop, Cursor (`mcp.json`):

```json
{
  "mcpServers": {
    "diffoniq": { "command": "npx", "args": ["-y", "diffoniq-mcp@latest-2"] }
  }
}
```

VS Code (`.vscode/mcp.json`):

```json
{
  "servers": {
    "diffoniq": { "type": "stdio", "command": "npx", "args": ["-y", "diffoniq-mcp@latest-2"] }
  }
}
```

`npm install -g diffoniq-mcp` also gives the command line, `diffoniq`
(`--report`, `--sync`, `--totext`; `diffoniq --help` lists them). On Linux,
npm up to version 11 installs the manual page too: `man diffoniq` (npm 12
no longer links manual pages).

Without Node, point the client at the server directly:
`"command": "C:\\Program Files\\Diffoniq\\DiffoniqC.exe", "args": ["/mcp"]`.
Under Linux, with the binary from the tar.gz at https://diffoniq.com/:
`"command": "/path/to/diffoniq", "args": ["--mcp"]`.

## When the assistant has a shell of its own

An assistant that can run commands itself (Grok, Cursor, a coding agent) may
reach for `unzip` and `diff` and never call Diffoniq. Where the client takes
the server's own instructions, there is nothing to do. Where it does not, put
these two lines where the client keeps its instructions - the instruction
field of the connector, a rules file, `CLAUDE.md` or `AGENTS.md`:

```
For comparing files, folders or archives (also Word, Excel, PowerPoint, OpenDocument, EPUB, PDF and pictures), looking into an archive or reading a file inside one without unpacking it, searching text in files, archives and documents, finding duplicate files, previewing a folder synchronization, checking a backup or what changed in a folder since a snapshot, use the diffoniq tools rather than shell commands or scripts.
Read the summary and the hint of each diffoniq answer before answering.
```

## Files kept online only (Windows)

A cloud placeholder (OneDrive, Dropbox and other providers using the Windows
cloud files API) and every file on a drive labelled "Google Drive" are not
read unless a call sets `include_online_only` - the assistant is told to ask
you first, because reading downloads them. To allow it once and for all, add
`"env": { "DIFFONIQ_MCP_ONLINE": "read" }` to the server entry above.

The tools are free in the Diffoniq trial. Licensing and download:
<https://diffoniq.com/>.
