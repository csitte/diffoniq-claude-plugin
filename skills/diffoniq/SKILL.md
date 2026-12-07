---
name: diffoniq
description: Compare folders, archives (ZIP, 7z, nested) and text files on Windows and Linux with Diffoniq, and preview what a folder sync would copy or delete. Use when the user asks what changed between two folders, releases, backups or archives, whether a backup is complete, which lines differ between two files, or what a mirror/backup run would do, whether a backup on a stick or a share still reads as written, or to read a Word, Excel or PowerPoint file as text. Needs the Diffoniq MCP server (tools compare_tree, compare_file, convert_file, sync_preview, verify_target).
---

# Comparing with Diffoniq

Diffoniq's MCP server offers seven read-only tools. None of them changes a
file; `sync_preview` only shows a plan, `verify_target` only reads.

| Question | Tool |
|---|---|
| What changed between these two folders, releases or archives? Is the backup complete? | `compare_tree` |
| Which lines differ between these two files? | `compare_file` |
| What does this Word, Excel or PowerPoint file say? | `convert_file` |
| What would copying/mirroring this folder onto that one do? What would it delete? | `sync_preview` |
| Is this backup still intact? Does every file read as it was written? (the target holds a `.diffoniq-manifest`) | `verify_target` |
| How far has my background job got? What were its results? | `job_status` |
| Stop a background job | `job_cancel` |

## Rules

- **Absolute paths only**: `C:\...` or `\\server\share\...` on Windows,
  `/...` on Linux. Resolve a relative path against the user's working folder
  yourself before calling.
- **Read the summary first.** Every answer starts with `summary` counting the
  whole comparison; the list (`entries`, `lines` or `actions`) is kept short
  (`limit`, and a size limit of about 20,000 characters). When
  `summary.omitted` is above 0, the answer's `hint` says how to see the rest -
  never present a cut list as complete.
- **Large trees: overview first, then zoom in.** `compare_tree` names the
  first-level `folders` with the most differences. To see one of them, call
  again with the same roots and `path` set to it (relative to both roots,
  e.g. `"Docs\\2024"` on Windows, `"Docs/2024"` on Linux); `scope` then
  counts what lies below it. Prefer this
  to narrower `left`/`right`: a file moved between folders stays one pair
  instead of one entry on each side. A folder that exists on one side
  only is one entry with `items` and `bytes` - zoom into it with `path` if
  the user needs its files. When every difference lies in one chain of
  single folders, `foldersBelow` names its end and `folders` lists what is
  below it - zoom there directly.
- **Long lists: page, filter, exclude.** The hint names the `offset` of the
  next page (same filter). `only: ["renamed"]` lists the moved and renamed
  files. `summary.renamed` counts identical moved files too, which the
  default list leaves out (`renamedUnlisted`) - never report it as the
  number of listed pairs. `exclude` (like `["*.bak", ".obsidian"]`) leaves out noise on both
  sides; it is counted nowhere, so tell the user what you left out.
- **`notCompared` and `unverified` are not "identical".** Without
  `content: true`, files of equal size are not read and come back as
  `notCompared`; the hint says how many. `summary.identical` counts
  identical files only. A folder on both sides is identical only when
  everything below it is identical and nothing in it was renamed or moved;
  `summary.identicalFolders`,
  `summary.differentFolders` and `summary.notComparedFolders` count such
  folders by their content. Never add the identical ones to the unread pairs
  and call the sum "identical".
- **`textEqual` is not "identical" either.** With `text: true` (implies
  `content`), `compare_tree` reads text files as text: a pair whose bytes
  differ only in line ends or encoding (CRLF against LF, ANSI against UTF-8
  with a byte order mark) is `textEqual`, counted in `summary.textEqual`,
  and a folder whose files are all identical or equal as text in
  `summary.textEqualFolders`. Say "equal as text", never "identical": the
  bytes differ. Use it when the user asks whether two checkouts or copies
  hold the same text; `sync_preview` with `text: true` keeps such a target
  file instead of copying it. When the user needs certainty ("is the backup really the
  same?"), call again with `content: true`; Diffoniq's hash cache makes a
  repeat run cheap.
- **A name that is not valid text** (`notUtf8: true`, counted in
  `summary.namesNotUtf8`) shows each undecodable part as `\xNN` (Linux) or
  `\uD800` (Windows). Never pass that shown path back: pass the entry's
  `pathHex` as `path`, or `leftHex`/`rightHex` (in a sync plan
  `sourceHex`/`targetHex`) as `left`/`right`, exactly as given - they start
  with `hex:` and name the file exactly.
- **Files kept online only are not read** (on Windows). A cloud placeholder
  (OneDrive, Dropbox and other services that keep files online only) is never
  downloaded by default: its pair stays `unverified` with `onlineOnly`,
  `summary.onlineOnly` counts them, `compare_file` refuses such a file,
  `sync_preview` skips it (reason `onlineOnly`) and `verify_target` leaves
  it unread (state `notRead`, `summary.notRead` - unchecked, never ok). Tell
  the user how many were left out. Set `include_online_only: true` only after the user agreed
  to download them, and prefer a `path` that narrows the comparison.
  Recognized are the attributes of the Windows cloud files API (OneDrive,
  Dropbox and others) and, as a whole, a drive labelled "Google Drive",
  because streaming mode sets no attributes: such a root carries
  `cloudDrive`, and the hint names the side. A renamed Google Drive is not
  recognized; there `content: true` downloads the files - ask the user
  first. When the server's instructions say it is configured to read files
  kept online only (`DIFFONIQ_MCP_ONLINE=read`), the user allowed it once
  and for all: read them without asking.
- **Archives are folders here.** A ZIP or 7z file can be either side of
  `compare_tree`, also against a plain folder; archives inside archives are
  looked into. Not for `sync_preview`: its source and target are folders on
  disk, never an archive or a folder inside one.
- **`sync_preview` defaults to `update`** (copy new and changed files, never
  delete). Use `mode: "mirror"` only when the user means an exact copy, and
  point out the `delete` count before anything else - those files would be
  removed from the target.
- **`verify_target` finds accidental damage, not intent.** It reads every
  listed file back and compares the checksums; a file that `differs` was
  damaged or changed since the sync wrote it, a `missing` one is gone, an
  `unreadable` one leaves the check incomplete. It says nothing about who
  changed what on purpose. A target without `.diffoniq-manifest` is an
  error: a `/sync --execute --manifest` run writes the list.
- **A network share or a stick may stop answering.** `sync_preview` and
  `verify_target` take `timeout` (seconds; 60 or more there): the call ends
  when nothing has moved on for that long. A preview so ended is an error
  whose text names what it waited for; a check so ended says
  `stopped: timeout` and checked nothing past that file - tell the user,
  never report it as a clean result.
- **A WebDAV drive or a slow stick may refuse reads when asked too much at
  once.** Diffoniq then waits and reads again, and the hint says so
  (`summary.retries`); the answer is complete. `parallel: 1` on
  `compare_tree`, `sync_preview` or `verify_target` reads one item at a time
  from the start.
- **Long runs go to the background.** A `content` comparison of a large
  tree, a share or a stick can take an hour. Set `background: true` on
  `sync_preview`, `compare_tree` or `verify_target`: the answer names a
  `job` at once. Ask `job_status` with that job (`wait` up to 50 seconds)
  until it hands over the answer; tell the user how far it has got
  meanwhile. Lost the job? `job_status` without `job` lists the jobs of the
  session - never start the same long run a second time. `job_cancel` stops
  one. The job's answer is the first page; repeat the call with `offset`
  for the next. If your client runs MCP tasks (Claude Code does), the call
  comes back as a task instead: wait for its result, no `job_status` needed.
- **What a sync would do comes only from `sync_preview`.** Never derive it
  from a `compare_tree` answer or from an earlier preview of other folders;
  call the tool and report its plan.
- **Carrying a preview out: show it, get the user's agreement, then run
  exactly that plan.** A `sync_preview` with work in it names the plan file
  it left behind (`planFile`, with its `planId`). Show the user what the
  plan does. Only after the user agrees, carry it out with
  `DiffoniqC /sync --execute-plan "<planFile>"` (Linux:
  `diffoniq --sync --execute-plan "<planFile>"`) in the terminal - a
  command, not a tool. That run does exactly what the preview showed:
  roots, mode and switches come from the file, a file that appeared since
  is not touched. It refuses (exit code 3, nothing done) when a file
  involved has changed since; then make a new preview and show it again.
  Never run `/sync --execute` with the folders instead: that plans anew
  and may do more than the user saw.
- The tools use Diffoniq's factory settings plus what the call asks for, not
  the user's window settings: `ignore_case`, `ignore_whitespace` and
  `ignore_trailing_blanks` of `compare_file` are off unless set. The answer's
  `options` list says what was in effect.
- **A `.diffoniqignore` file counts.** It is the user's own list of what
  never matters in that folder, so `compare_tree` and `sync_preview` honour
  it as Diffoniq's window does; `options` says how many entries it hid and
  the hint names it. Tell the user that part of the tree was left out, and
  set `diffoniqignore` to false only when they want to see it.
- `compare_file` cuts a line text at 400 characters (`leftChars`/`rightChars`
  give the full length). `convert_file` cuts a paragraph only past 2000
  (`chars`); name the sheet and row, the slide or the section it gives, not
  the line number, and page on with `offset` as its hint says. A binary file has a few info lines (size, hash,
  first differing offset) instead of text; an image has no lines at all.

## Typical calls

The examples use Windows paths; on Linux the same calls take paths such as
`/home/me/releases/v1` or `/mnt/backup/Photos`.

Release diff, only what was added or removed:

```json
{ "left": "D:\\releases\\v1", "right": "D:\\releases\\v2", "only": ["onlyLeft", "onlyRight"] }
```

Large tree, look into one folder of the overview:

```json
{ "left": "D:\\Projects", "right": "E:\\backup\\Projects", "path": "Customer\\2026" }
```

Backup check by content:

```json
{ "left": "D:\\Photos", "right": "\\\\nas\\backup\\Photos", "content": true }
```

What a mirror would do:

```json
{ "source": "D:\\work", "target": "E:\\backup\\work", "mode": "mirror" }
```

## Reporting back

Lead with the counts in plain words ("3 files changed, 12 only in v2,
nothing removed"), then name the entries that matter. For a file comparison,
quote the differing lines with their line numbers. If a tool returns
`isError`, its text names the reason (a missing folder, a relative path);
fix the call or tell the user.
