# Diffoniq extension for Claude Desktop

This folder is the source of `diffoniq.mcpb`, the Claude Desktop extension for
Diffoniq: the files here are the files of the published extension 2.8.1, one for
one. It lets Claude compare folders, archives and files on Windows. It holds no
comparison code: it finds the installed Diffoniq (version 2.7 or later; tables,
pictures, snapshots and text search need 2.8) and starts its MCP server. Without
Diffoniq, every tool answers with the download address.

Download the built extension from <https://diffoniq.com/download/> and open it
with Claude Desktop.

## Requirements

- Windows
- Diffoniq 2.7 or later, from <https://diffoniq.com/download/>. Diffoniq is
  commercial software, free to evaluate for 30 days, without an account.
- Diffoniq 2.8 or later for tables by a key column, pictures, snapshots and
  text search.

## Try it

Sample files: <https://diffoniq.com/files/diffoniq-samples.zip>. Unpack them to
`C:\` (they unpack into `C:\diffoniq-samples`), then ask Claude, for example:

1. "Compare C:\diffoniq-samples\1-folders\website-old with
   C:\diffoniq-samples\1-folders\website-new. What changed, and was anything
   renamed?"
2. "Is my backup C:\diffoniq-samples\2-backup\website-backup.zip still the same
   as the folder C:\diffoniq-samples\2-backup\website-data?"
3. "Which prices changed between C:\diffoniq-samples\3-office\prices-v1.xlsx and
   prices-v2.xlsx in the same folder?"
4. "Are there duplicate files below C:\diffoniq-samples?"
5. "Where do C:\diffoniq-samples\10-binary\bed-photo-v1.png and
   bed-photo-v2.png differ? Show me."
6. "Which files below C:\diffoniq-samples mention "Raised bed kit"?"

## Ready-made requests

In Claude Desktop, the **+** menu lists Diffoniq's ready-made requests: compare
folders, check a backup, find duplicate files, what changed, preview a sync,
changes since a snapshot and find text. Pick one, fill in the paths, and it goes
to Claude as if you had typed it.

## Privacy

The extension sends nothing anywhere. Diffoniq works on files on this computer
only; a snapshot you ask for is kept in Diffoniq's own folder, not in yours.
Privacy policy: <https://diffoniq.com/privacy/>

## Support

support@diffoniq.com, <https://diffoniq.com/support/>. Guide:
<https://diffoniq.com/guides/mcp-server/#claude-desktop>

## License

MIT for the files in this folder. Diffoniq itself is not open source.
