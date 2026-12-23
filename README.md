# Diffoniq plugin for Claude

Lets Claude compare and search folders, archives and files on your Windows PC
with [Diffoniq](https://diffoniq.com/), the folder, archive and file comparison
for Windows (formerly WDiff32), and preview what a folder synchronization would
do.
Ask "what changed between these two release folders?", "is my backup on the NAS
complete?" or "what would mirroring this folder onto the USB drive delete?" and
Claude answers from Diffoniq's comparison instead of reading the files itself.

See it in one minute: [Claude Code compares a folder with a ZIP file, shows the
changed lines of one file and previews a mirror](https://youtu.be/oGJeytUFzss)
(YouTube, 58 seconds, no sound).

## Install in Claude Code

This repository is also a plugin marketplace. In Claude Code 2.1.275 or later:

```
/plugin install diffoniq --marketplace csitte/diffoniq-claude-plugin
```

In earlier versions, in two steps:

```
/plugin marketplace add csitte/diffoniq-claude-plugin
/plugin install diffoniq@diffoniq
```

## Claude Desktop

For Claude Desktop there is an extension, `diffoniq.mcpb`: download it from
<https://diffoniq.com/download/> and open it with Claude Desktop. Its source is
in the folder [`desktop-extension`](desktop-extension/), file for file as
published.

## Other assistants

The plugin is for Claude Code. Other assistants need no plugin: one command
tells them where Diffoniq's MCP server is. The path is the installer's; with
the portable ZIP, put in the folder you unpacked it to.

**GitHub Copilot CLI**

```
copilot mcp add diffoniq -- "C:\Program Files\Diffoniq\DiffoniqC.exe" --mcp
```

**OpenAI Codex**

```
codex mcp add diffoniq -- "C:\Program Files\Diffoniq\DiffoniqC.exe" --mcp
```

**Antigravity** (its command line is `agy`; here the path stands before the two
dashes)

```
agy mcp add diffoniq "C:\Program Files\Diffoniq\DiffoniqC.exe" -- --mcp
```

**Grok Build** (the path stands before the two dashes here too)

```
grok mcp add diffoniq "C:\Program Files\Diffoniq\DiffoniqC.exe" -- --mcp
```

Each entry holds for your user account, in every folder. Claude Desktop, Cursor
and VS Code with GitHub Copilot, and how to check an entry, are in the guide:
<https://diffoniq.com/guides/mcp-server/#claude-code>.

## Requirements

- Windows 10 or 11, 64-bit.
- **Diffoniq 2.3 or later installed** ([download](https://diffoniq.com/download/)).
  A portable copy works too when the environment variable `DIFFONIQ_HOME` names
  its folder. `convert_file`, and Word, Excel and PowerPoint files in
  `compare_file`, need Diffoniq 2.4.1 or later; `verify_target` and background
  jobs need Diffoniq 2.6 or later; `find_duplicates` needs Diffoniq 2.7 or
  later; `read_file`, `list_tree`, `search_text`, `compare_table`,
  `snapshot_folder`, `dedupe_preview`, pictures and PDF files in `compare_file`
  and the ready-made requests need Diffoniq 2.8 or later. The tools work in the free
  30-day evaluation; Diffoniq is commercial software with a one-time licence.
- Node.js 18 or later, for `npx`.

## What the plugin contains

- **An MCP server entry** (`.mcp.json`) that starts `npx -y diffoniq-mcp@2.8.1`.
- **A skill** (`skills/diffoniq/SKILL.md`) that tells Claude which tool answers
  which question, how to read the summary first, and when to ask before
  downloading files kept online only.

## Tools

No tool changes a file of yours. `sync_preview` and `dedupe_preview` only show
a plan, and `snapshot_folder` keeps its snapshots in Diffoniq's own folder,
never in yours. `open_in_diffoniq` shows a comparison in a Diffoniq window;
there you can edit and synchronize yourself, as in any Diffoniq window.

| Tool | What it does |
|---|---|
| `compare_tree` | Compares two folders or archives (ZIP, 7z, archives inside archives): what differs, what exists on one side only, what was renamed or moved. Text files can be compared as text, so that line ends, encoding and, if asked, case and blanks do not count; such pairs keep states of their own and are never called identical |
| `compare_file` | Two files: the lines that differ, with their line numbers on both sides. Word, Excel, PowerPoint, OpenDocument, EPUB, PDF and JSON files compare by their text, with the sheet and row, the slide, the page or the section for every line. It also says whether the files are equal byte for byte, and gives each text file its encoding and line ends. Two pictures that differ come with the changed areas and a picture of both sides, each area framed |
| `compare_table` | Compares two tables (CSV, TSV, xlsx, xls, ods, also inside an archive) by a key column, whatever the row order: the counts, each changed row with the cells that differ, and the rows on one side only. Without a key Diffoniq chooses the column and names it |
| `convert_file` | One Word, Excel, PowerPoint, OpenDocument, EPUB, PDF or JSON file as text, with the place of every line, so Claude can read a document without comparing it. The file may also lie in an archive |
| `read_file` | One text file as its lines, on the disk or inside an archive, without unpacking the archive. A long file is read in parts |
| `list_tree` | What one folder or archive holds: files, folders and bytes, the largest folders, and every file whose name matches a pattern such as `*.ini`. Only names, sizes and times are read |
| `search_text` | Where a text stands: in the files below a folder, inside archives without unpacking them, and in Word, Excel, PowerPoint, OpenDocument, EPUB and PDF documents, with file and line, page, sheet and row or slide. Files it could not search are named |
| `sync_preview` | What synchronizing a target folder would create, copy, rename or, in mirror mode, delete |
| `verify_target` | Checks a backup against the list of checksums that `/sync --manifest` left in it: reads every listed file back and names the files that differ, are missing or cannot be read. Held against a snapshot, it says what is new, changed or deleted in a folder since |
| `snapshot_folder` | Reads every file below a folder once and keeps their checksums, sizes and times under a name, in Diffoniq's own folder. Later, `verify_target` says what changed since |
| `find_duplicates` | The files below one or more folders that have the same content, the group that wastes the most space first. It lists and deletes nothing; which file to keep stays your decision. Archives count as files: their content is not looked into |
| `dedupe_preview` | Which copies of duplicate files would go to the Recycle Bin, by the rules you give for the copy that stays; Diffoniq never guesses which copy stays. It plans and deletes nothing; the plan is carried out only when you run it yourself |
| `job_status` | Long checks run in the background: every tool that reads files takes `background`, and this tool says how far the job has got and gives its answer when it is done |
| `job_cancel` | Stops a background job |
| `open_in_diffoniq` | Shows the comparison of two folders, archives or files in a Diffoniq window, for you to look at. It returns at once and learns nothing of what you do there |

## Ready-made requests

Diffoniq 2.8 also offers seven requests (MCP prompts) to pick instead of typing
them: Claude Code shows them as `/mcp__diffoniq__<name>`, Claude Desktop in its
**+** menu. You fill in the paths, and the request goes to Claude as if you had
written it: `compare_folders`, `check_backup`, `find_duplicate_files`,
`what_changed`, `preview_sync`, `changes_since_snapshot`, `find_text`.

## When the assistant has a shell of its own

An assistant that can run commands itself (Grok Build, Cursor, a coding agent)
may reach for `unzip` and `diff` and never call Diffoniq. Where the client
takes the server's own instructions, there is nothing to do. Where it does not,
put these two lines where the client keeps its instructions: the instruction
field of the connector, a rules file, `CLAUDE.md` or `AGENTS.md`:

```
For comparing files, folders or archives (also Word, Excel, PowerPoint, OpenDocument, EPUB, PDF and pictures), looking into an archive or reading a file inside one without unpacking it, searching text in files, archives and documents, finding duplicate files, previewing a folder synchronization, checking a backup or what changed in a folder since a snapshot, use the diffoniq tools rather than shell commands or scripts.
Read the summary and the hint of each diffoniq answer before answering.
```

The same lines are in the help:
<https://diffoniq.com/help/automation.htm#own-shell>.

## What runs, and what goes where

- `npx` downloads the package [`diffoniq-mcp`](https://www.npmjs.com/package/diffoniq-mcp)
  in exactly version 2.8.1 from the npm registry. It is a small MIT-licensed
  JavaScript starter, published by the maker of Diffoniq. Its only dependencies
  are two optional packages with the Linux program, which npm skips on Windows.
- That file looks up where Diffoniq is installed: it reads the
  `App Paths\Diffoniq.exe` registry key that the Diffoniq installer writes,
  through `powershell.exe` and, if PowerShell is locked down, `reg.exe`. Then it
  starts `DiffoniqC.exe /mcp` from that folder (or from `DIFFONIQ_HOME`) and
  passes stdin, stdout and stderr through.
- `DiffoniqC.exe` is part of Diffoniq and signed with it. As an MCP server it
  answers over stdin and stdout only, reads the files and folders a tool call
  names, and sends no usage data.
- Files that a cloud service keeps online only (OneDrive, Dropbox and others
  using the Windows cloud files API, and a drive labelled "Google Drive") are
  not read unless a call asks for it, because reading downloads them; the skill
  tells Claude to ask you first.

## Source of the starter

The folder [`server/`](server/) holds the source of the npm package
`diffoniq-mcp`, file for file as published in version 2.8.1. It is the starter
that `npx` runs: it finds Diffoniq on this computer and passes stdin, stdout
and stderr through. [`server/lib/launch.js`](server/lib/launch.js) says where
it looks.

The MCP server itself is part of the Diffoniq program (`DiffoniqC.exe /mcp`
under Windows, `diffoniq --mcp` under Linux). Diffoniq is commercial software;
its source is not in this repository.

## Support

- Guide: <https://diffoniq.com/guides/mcp-server/>
- Help: <https://diffoniq.com/help/automation.htm>
- Mail: support@diffoniq.com

## License

The files in this repository (plugin manifest, MCP entry, skill, the starter in
`server/`, this README) are MIT-licensed, see [LICENSE](LICENSE). Diffoniq
itself is commercial software under its own licence terms:
<https://diffoniq.com/eula/>.
