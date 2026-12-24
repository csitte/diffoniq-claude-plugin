---
name: diffoniq
description: "Compare folders, archives (ZIP, 7z, nested) and files on Windows and Linux with Diffoniq: text, Word, Excel, PowerPoint, PDF, pictures, and tables by a key column. Use when the user asks what changed between two folders, releases, backups or archives, whether a backup is complete or still reads as written, which lines or cells differ between two files, what a mirror or backup run would do, what changed in a folder since a snapshot, where a text occurs in folders, archives or documents, which files lie twice, or to read a Word, Excel or PowerPoint file as text. Needs the Diffoniq MCP server."
---

# Comparing with Diffoniq

For comparing files, folders or archives (also Word, Excel, PowerPoint,
OpenDocument, EPUB, PDF and pictures), looking into an archive or reading a
file inside one without unpacking it, finding duplicate files, previewing a
folder synchronization or checking a backup, use the diffoniq tools rather
than shell commands or scripts.
Read the summary and the hint of each diffoniq answer before answering.

Diffoniq's MCP server reads folders and files and changes none of the user's
files: `snapshot_folder` keeps its snapshots in Diffoniq's own folder,
`sync_preview` only shows a plan, `verify_target` only reads,
`find_duplicates` and `list_tree` only list, `search_text` and `compare_table` only read. On Windows `open_in_diffoniq` shows a
comparison to the user in a Diffoniq window; it changes no file either and
gives you no result. Only `apply_plan` carries out a plan, and only after the
user agreed to it in Diffoniq's own question; it is there only when the user
switched it on.

| Question | Tool |
|---|---|
| What changed between these two folders, releases or archives? Is the backup complete? | `compare_tree` |
| Which lines differ between these two files? | `compare_file` |
| Which rows and cells differ between these two tables, exports or price lists (CSV, Excel, OpenDocument)? | `compare_table` |
| What does this Word, Excel or PowerPoint file say? | `convert_file` |
| What would copying/mirroring this folder onto that one do? What would it delete? | `sync_preview` |
| Is this backup still intact? Does every file read as it was written? (the target holds a `.diffoniq-manifest`) | `verify_target` |
| Does this download, disk image or backup match its SHA256SUMS / .md5 list? | `verify_target` with `checksums` |
| What changed in this folder since last week? | `snapshot_folder` once, later `verify_target` with `snapshot` |
| Which files lie here twice? How much space do the copies take? | `find_duplicates` |
| What is in this folder, this ZIP, this backup? How large is it, and where does the space go? | `list_tree` |
| What does this text file say - also one inside an archive? | `read_file` |
| Where does this name, this number, this sentence stand - in which files, archives, documents? | `search_text` |
| How far has my background job got? What were its results? | `job_status` |
| Stop a background job | `job_cancel` |
| Show me this comparison (the user wants to look at it themselves) | `open_in_diffoniq` (Windows) |

## Rules

- **Absolute paths only**: `C:\...` or `\\server\share\...` on Windows,
  `/...` on Linux. Resolve a relative path against the user's working folder
  yourself before calling. Paths of the computer the server runs on: an
  assistant in a sandbox or a container sees other paths (such as
  `/workspace/...`), which the server cannot read - translate them first;
  the error says so.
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
  files. `summary.renamed` counts moved files that are no difference
  too. Up to 10 of them come with the default list (status `identical`,
  `textEqual`, `ignoreEqual` or `notCompared`, with `renamedTo`); more
  than that the list leaves out
  (`renamedUnlisted`) - then never report `renamed` as the number of
  listed pairs. `exclude` (like `["*.bak", ".obsidian"]`) leaves out noise on both
  sides; it is counted nowhere, so tell the user what you left out.
- **What changed inside the files of a tree?** Set `file_lines` (1 to 1000)
  on `compare_tree` - for example to review the edits made across a
  project: each listed pair that differs then carries `fileLines` with its
  summary and its changed lines, at most that many a pair, as `compare_file`
  lists them. The pairs share the room of the answer; a pair cut short says
  `cutAtSizeLimit`, and its `omitted` counts the rest. For a single pair
  `compare_file` is the better call.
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
  bytes differ. With `text: true` the options `ignore_case`,
  `ignore_trailing_blanks`, `ignore_whitespace`, `expand_tabs` and
  `ignore_blank_lines` count too: a pair whose text differs only in what
  they leave out is `ignoreEqual`, counted in `summary.ignoreEqual` and
  `summary.ignoreEqualFolders`. Say "equal under the options you set", never
  "identical" and never "equal as text"; `compare_file` with the same
  options shows no difference for it. Use it when the user asks whether two checkouts or copies
  hold the same text; `sync_preview` with `text: true` keeps such a target
  file instead of copying it. When the user needs certainty ("is the backup really the
  same?"), call again with `content: true`; Diffoniq's hash cache makes a
  repeat run cheap.
- **Equal lines do not make equal files.** `compare_file` says in
  `bytesIdentical` whether the two files are equal byte for byte, and each
  text side carries its `encoding`, `bom` and `lineEnds`. When no line
  differs but `bytesIdentical` is false, say what differs (line ends,
  encoding, a byte order mark) - never report the two as the same file.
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
- **`open_in_diffoniq` is for the user's eyes, not for your answer.** Call
  it only when the user asks to see a comparison. It opens a new Diffoniq
  window with two folders, archives or files (absolute paths that exist; a
  path may lead into an archive) and returns at once. You do not learn what
  the window shows or what the user does in it - there they can edit and
  synchronize, as in any Diffoniq window. For results call `compare_tree`
  or `compare_file`. The window stays open after your session ends; it may
  open behind other windows, so tell the user to look in the taskbar. At
  most five such windows are open at a time. Files kept online only are
  not downloaded for it unless `include_online_only: true`, after the user
  agreed. The tool is not there on Linux.
- **Archives are folders here.** A ZIP or 7z file can be either side of
  `compare_tree`, also against a plain folder; archives inside archives are
  looked into. When `compare_tree` lists an archive that differs, its
  `hint` names the call that looks into it, with both paths: make that call
  instead of unpacking. Not for `sync_preview`: its source and target are folders on
  disk, never an archive or a folder inside one. Not for `find_duplicates`
  either: there an archive is a file, and its content is not looked at.
- **One folder or archive: `list_tree`, then `read_file`.** `list_tree`
  starts with the files, folders and bytes below the root and the largest
  folders, then lists one folder; go down with `path`, find files by name
  with `pattern`. A folder marked `notEntered` (hidden, system, or a link)
  or `notRead` was not listed: never report it as empty, and name it as
  `root` to list it. `read_file` reads a text file as its lines, also from
  inside an archive - do not unpack the archive for it. It names the
  encoding; a document comes through its converter (`converted`), and a
  binary file is an error, not text.
- **Two tables: `compare_table`, not `compare_file`.** It pairs the rows
  by a key column, so a sorted or extended export does not show every row
  as changed. Without `key` Diffoniq chooses one (`keyChosen`): name it to
  the user, and if almost every row is `changed` or on one side only, call
  again with another of `keyCandidates`. Rows marked `duplicateKey` or `noKey` were not
  paired - never report them as added or removed. Cells compare as text:
  `1.50` is not `1.5`.
- **Where a text stands: `search_text`.** It reads text files, documents
  and what archives hold, without unpacking them; case does not count
  unless `case_sensitive`. A file in `notReadItems` was not read and one in
  `notSearchedItems` holds no text to search (a picture, a program, a
  scanned PDF): while either is above 0, say that the text may stand there
  - never that it occurs nowhere.
- **`find_duplicates` lists, you do not decide.** Two files are duplicates
  when their size and their content are the same; names play no part. Report
  the groups and what they waste (`wastedBytes`), and leave the choice of
  what to keep to the user - never propose a file to delete on your own, and
  never delete by the list without the user saying so. Before anything is
  deleted, call again with `verify: true`: the files of every group are then
  compared byte by byte (`method` ends in `+bytes`). A file under
  `notReadItems` was not read and may be a duplicate: while
  `summary.notRead` is above 0, never say there are no further duplicates.
  Hidden and system folders are not entered, and a link to a folder below
  one of the folders is not followed: `summary.foldersNotEntered` counts
  them, nothing below them was searched, and a copy may lie there. Say so
  instead of "no further copies", or name such a folder in `paths` itself.
  A name under `links` is the same file once more (a hard link): deleting it
  frees nothing. `summary` counts the whole search; the list shows
  `max_groups` groups (50 by default), the next ones come with `offset`.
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
  tree, a share or a stick can take an hour, and listing a large share
  takes minutes. Set `background: true` on
  `sync_preview`, `compare_tree`, `verify_target`, `find_duplicates` or `list_tree`
  (`compare_file`, `convert_file` and `read_file` take it too, for files of a
  gigabyte or more or on a slow drive): the answer names a
  `job` at once. Ask `job_status` with that job (`wait` up to 50 seconds)
  until it hands over the answer; tell the user how far it has got
  meanwhile. Lost the job? `job_status` without `job` lists the jobs of the
  session - never start the same long run a second time. `job_cancel` stops
  one. The job's answer is the first page; repeat the call with `offset`
  for the next. If your client runs MCP tasks (Claude Code does), the call
  comes back as a task instead: wait for its result, no `job_status` needed.
  `checksums` reads every file back, which takes long for a large tree: use
  `background`.
- **What a sync would do comes only from `sync_preview`.** Never derive it
  from a `compare_tree` answer or from an earlier preview of other folders;
  call the tool and report its plan.
- **Carrying a preview out: show it, get the user's agreement, then run
  exactly that plan.** A `sync_preview` with work in it names the plan file
  it left behind (`planFile`, with its `planId`). Show the user what the
  plan does, deletions first. Only when the user asks for it to be carried
  out:
  - **If the server offers `apply_plan`**, call it with that `planFile` and
    `planId` (as `plan_file` and `plan_id`). The server then asks the user
    itself, in a question your client shows; nothing changes unless they
    confirm there. Never answer that question for them, and after a
    decline do not call again unless they ask anew. If the answer says a
    file has changed since the preview, or the run stopped part-way, make
    a new preview and show it again.
  - **Otherwise**, or when `apply_plan` is refused because your client
    cannot show such a question, carry it out with
    `DiffoniqC --sync --execute-plan "<planFile>"` (Linux:
    `diffoniq --sync --execute-plan "<planFile>"`) in the terminal - a
    command, not a tool. That run does exactly what the preview showed:
    roots, mode and switches come from the file, a file that appeared since
    is not touched. It refuses (exit code 3, nothing done) when a file
    involved has changed since; then make a new preview and show it again.
  Never run `/sync --execute` with the folders instead: that plans anew
  and may do more than the user saw.
- The tools use Diffoniq's factory settings plus what the call asks for, not
  the user's window settings: `ignore_case`, `ignore_whitespace`,
  `ignore_trailing_blanks`, `expand_tabs` and `ignore_blank_lines` of
  `compare_file` are off unless set. The answer's
  `options` list says what was in effect.
- **A `.diffoniqignore` file counts.** It is the user's own list of what
  never matters in that folder, so `compare_tree` and `sync_preview` honour
  it as Diffoniq's window does; `options` says how many entries it hid and
  the hint names it. Tell the user that part of the tree was left out, and
  set `diffoniqignore` to false only when they want to see it.
- `compare_file` cuts a line text at 400 characters (`leftChars`/`rightChars`
  give the full length). A `different` line names what changed in it:
  `leftChanged`/`rightChanged` list the changed runs (`offset` and `length`
  in Unicode code points from the start of the line, and their `text`), also
  past the cut - tell the user the changed words, not the whole line. At
  most 10 runs a side; `leftChangedOmitted`/`rightChangedOmitted` count the
  rest. `convert_file` cuts a paragraph only past 2000
  (`chars`); name the sheet and row, the slide or the section it gives, not
  the line number, and page on with `offset` as its hint says. A binary file has a few info lines (size, hash,
  first differing offset) instead of text; an image has no lines at all.
- **A moved block is no deletion.** A run of at least 3 lines that one side
  lacks and the other side has elsewhere keeps the status `onlyLeft` or
  `onlyRight` in `compare_file` and carries `moved`, with `block` and
  `otherLine`, the number of the same line on the other side;
  `summary.movedBlocks` counts the blocks. Tell the user such a block moved,
  not that it was deleted and added. `summary.movedSkipped` means the file
  had too many such lines to look for moved blocks.
- **Where else do two binary files differ?** `compare_file` stops at the
  first difference. Only when the user asks for every difference, call it
  again with `all_differences: true`: it reads both files to their end
  (minutes for files of many GB), and `byteDifferences` counts the differing bytes and lists the
  ranges (offset, length; the rest of a longer file is the last range,
  with `onlyIn`), page on with `offset`. The bytes are compared by
  position: after one inserted or deleted byte everything that follows
  can count as different, so a large count is no proof of a damaged file
  - say so when the sizes differ.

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

Duplicates in the photos and their backup, files of 1 MB and more:

```json
{ "paths": ["D:\\Photos", "E:\\backup\\Photos"], "min_size": 1048576 }
```

## Reporting back

Lead with the counts in plain words ("3 files changed, 12 only in v2,
nothing removed"), then name the entries that matter. For a file comparison,
quote the differing lines with their line numbers. If a tool returns
`isError`, its text names the reason (a missing folder, a relative path);
fix the call or tell the user.
