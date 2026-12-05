---
name: gt-command-voice
description: Authentic Growtopia command feedback voice for MagnoliaPS - byte-exact text, colour codes and line ordering for /edit, /setbit, /dropall and /stats. Load this before adding, editing or debugging any command chat output, dialog text or error string on the server, so new messages match Growtopia instead of being paraphrased.
---

# GT command voice (MagnoliaPS)

Growtopia command feedback is terse, casual and colours words instead of punctuating them.
These are the real, shipped strings - copy them byte-for-byte. Never paraphrase, never
'fix' the grammar, never invent a synonym.

Source of truth files:
- `server/commands/growtopia_dev.ts` - EDIT_USAGE, /setbit, /dropall, /help list
- `server/commands/world_edit.ts` - every /edit and /unsafeedit result line
- `server/commands/player_commands.ts` - /stats (and /status alias)
- `server/onVariant/OnConsoleMessage.ts` - how chat lines are packed and colour-terminated

## 1. Golden rules

1. Colour codes are literal text inside the message. `2 green, `4 red, `$ gold highlight, `p muted grey, `w white, `o reset, `0 black (dialogs only).
2. Reports and results start with `>> ` (two greater-than signs + one space): `>> Added 3 blocks.` / `>> Removed 1 dropped object.`
3. Errors do NOT get the `>> ` prefix. They state the reason first: `Enter a world first.` / `You cannot manage this world.` / `Bad flag.  Example: ...`
4. Usage strings follow one shape: `Usage: /cmd `$<arg>`o - What it does.` - angle brackets, dash surrounded by single spaces, capital first letter, trailing period.
5. A secondary/optional hint is wrapped in `p and closed with `o: `(or `pclearobject`o for floating stuff)`.
6. Two spaces after a sentence period. This is GT's own spacing and shows up everywhere (e.g. `Example:` lines, `Removed all items.  You po again.`).
7. Work-in-progress lines end with an ellipsis and no colour: `Terraforming world...` - send it BEFORE the loop, then the result line.
8. Counts are flexed: `1 block` vs `3 blocks`, `1 dropped object` vs `4 dropped objects`.
9. Never leave a colour open: any message containing a backtick is automatically closed with `o by makeConsoleMessagePacket, so do not append `o yourself.
10. If Growtopia or AstroVerse already has the line, reuse it verbatim instead of writing a new one.

## 2. Colour palette in practice

| Code | Meaning | Live example |
|---|---|---|
| `2 | green = success / positive | `Your home world is `wHOME`2.` |
| `4 | red = error / denial | `You cannot manage this world.` (plain), `You don't have a home world yet. Enter one and type `2/sethome``4.`` |
| `$ | gold = argument or number highlight | `Bad flag.  Example: /setbit `$<nolocks, immune, norank, noevents, nogo>`o` |
| `p | muted grey = optional hint | `Usage: /edit clearobject `p<1-1000>`o - Removes dropped items around you.` |
| `9 / `5 | purple = player or world names | `Magically warping to your home world `5HOME``...` |
| `w | white = names inside a coloured sentence | `Your home world is `wHOME`2.` |
| `o | reset to default colour | always the closing code |
| `0 | black - dialog body text only (dialogs are light), never in chat | dialog body, e.g. `0Are you sure...` |

Chat lines with no backtick at all are plain default white - that is correct for /stats output.

## 3. /edit and /unsafeedit

Permission: `debug`. Both require a world you control or own. Same handler, so both share every string.

Help / usage line (sent for `/edit`, `/edit help`, wrong action, or bad count/block):

```
Edit usage: /edit add 3 lava, or /edit replace 3 dirt or /edit addobject 3 <optional objectname> or /edit clear 5 (or `pclearobject`o for floating stuff).  Use /unsafeedit to work on locked areas too.
```

Gate errors:

```
Enter a world first.
You cannot manage this world.
```

Sub-commands (each with its own usage line, then the report):

```
Usage: /edit clearobject `p<1-1000>`o - Removes dropped items around you.
>> No dropped items nearby.
Terraforming world...
>> Removed 5 dropped objects.

Usage: /edit addobject `$<1-1000> [object name or id]`o - Drops items around you.
>> Unknown object name or ID.  Example: /edit addobject 3 dirt.
Terraforming world...
>> Dropped 3 <item name> object(s).   (item name arrives already coloured)

Usage: /edit clear `$<1-1000>`o - Clears blocks around you.
Terraforming world...
>> Cleared 12 blocks.
>> No blocks could be cleared here.

Terraforming world...
>> Added 3 blocks.
>> Replaced 4 blocks.
>> No empty tiles nearby.  Try moving or using /edit replace.
>> No matching tiles nearby.  Try /edit add instead.
```

Notes:
- `Terraforming world...` is always printed before the work, even when the result turns out to be zero.
- The addobject report embeds the item's own coloured name (`def.name`), so partial colour inside the sentence is intentional.
- A successful edit broadcasts `audio/terraform.wav` at the edited spot.

## 4. /setbit

Permission: `debug`. Valid flags: nolocks, immune, norank, noevents, nogo.

```
Bad flag.  Example: /setbit `$<nolocks, immune, norank, noevents, nogo>`o
>> /setbit is not available on this server yet.
```

The Bad flag line is the template for any flag/enum validation: reason, two spaces, `Example:`, then the coloured accepted list.

## 5. /dropall

Permission: `debug`.

```
>> Removed all items.  You po again.
```

Keeps item 18 (Fist), 32 (Wrench) and anything equipped; everything else is deleted. The odd
`You po again.` is authentic GT phrasing - keep it, do not correct it to `You can pick again`.

## 6. /stats (and /status)

Public. Everyone gets the uptime line:

```
Server 1 - S1 Uptime: 1 days, 2 hours, 3 mins, 4 secs
```

Time text = `<days> days, ` (days only when > 0) + `<hours> hours, <mins> mins, <secs> secs`.
Only `moderate`+ gets the block below, in this order, with no colour codes at all
(sample numbers; labels, order and spacing are byte-exact):

```
Total players: 120 local players on now: 7 - Active worlds: 55
UserCountMapWrlds: 3
Total NPCs: 0 Ghosts: 0 HGhosts: 0
Ratings buffered: 0 Worldmaints queued: 0 User maints queued: 0
World Balancing is Enabled - Local World Balancing is Enabled
Server Load: 0.42 0.38 0.31 Mem data: 512MB Clients: 7 - Next event in 1439 mins, 12 secs
Game latency: 1 Total loop latency: 1
Biggest game latency since last /stats: 1 Biggest loop latency: 1 ms, avg: 1
Biggest CPU hits: HOME used 1 (0) ...
OnlineManager stats: Users tracked: 120 Update Speed MS:10000 Users per check: 6000 Current last user: 0 Passcounter: 121 Last row count:7
Worlds loaded since last check: 0 Worlds unloaded: 0 Saves: 0 Saves ignored: 0
World stats: Ghosts: 0 HGhosts: 0 Total NPCS: 0
```

Followed by sendLoginEventMessages(session). Keep this key: value / Run-together-with-capitals
style - it is machine-report prose copied from GT, not normal English sentences.

## 7. Authentic GT originals (for reference)

GTPS3 `World.h:8934`:

```
S1 Uptime: 1 day, 8 hours, 6 mins, 17 secs - `$12`` players on.  Stats for this node: `$12`` players. (44 Android, 4 iOS) and `$129`` Worlds active. Server Load: 25.82 ...
```

AstroVerse `Commands.h:892`:

```
S1 Uptime: <playmod> - `$N`` players on.  Stats for this node: `$N`` players. (X PC, Y iOS, Z Android) and `$N`` Worlds active. Server Load: ...
```

AstroVerse `Commands.h:3802` for /edit:

```
Terraforming world...
```

## 8. Known gaps vs GT (do not silently 'fix' without the owner asking)

- `/stats` line 1 prefix `Server 1 - ` is ours, not GT's (GT starts at `S1 Uptime: ` and colours the counts with `$).
- `/setbit` is a stub on this server; GT actually toggles the world flag.
- `/dropall` drops immediately; AstroVerse opens a confirm dialog titled `wDrop All items`.

## 9. Adding or changing a command message

1. Look for an existing GT/Astro line first (this file, gtps3_ref/, AstroVerse AstroSource/). Reuse it exactly.
2. Result lines: `>> Verb <count> noun.` - errors: plain reason, no `>> `.
3. Place argument placeholders inside `$...``o`; put optional hints inside `p...``o`.
4. Keep the two-space sentence separator and the trailing period.
5. Never append `o manually; the packet builder does it.
6. Typecheck, bundle and restart once, then verify in-game chat (the client shows these lines in the chat log).

## 10. Code map

| What | Where |
|---|---|
| /edit + /unsafeedit | `server/commands/world_edit.ts` (runWorldEdit), usage const in `server/commands/growtopia_dev.ts` |
| /setbit, /dropall | `server/commands/growtopia_dev.ts` (handleGrowtopiaDevCommand) |
| /stats, /status | `server/commands/player_commands.ts` (cmd === `status` / `stats`) |
| chat packing + colour close | `server/onVariant/OnConsoleMessage.ts` (makeConsoleMessagePacket) |
| /help ordering | `server/commands/growtopia_dev.ts` (GROWTOPIA_HELP_ITEMS) |