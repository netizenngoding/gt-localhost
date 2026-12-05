# MagnoliaPS - agent notes

## Command chat voice (MUST follow)

Growtopia's command feedback is byte-exact; never paraphrase it. The full catalogue
(text, colour codes, line order, GT originals) lives in
`.ccode/skills/gt-command-voice/SKILL.md` - read it before adding or editing any
`OnConsoleMessage` / dialog / error string.

Condensed rules:
1. Results start with `>> ` (`>> Added 3 blocks.`); errors do not (`Enter a world first.`).
2. Usage shape: `Usage: /cmd `$<arg>`o - What it does.` - `$ = gold highlight, `p = muted hint, closed with `o.
3. Two spaces after a sentence period, trailing period at the end.
4. Work-in-progress line first (`Terraforming world...`), result after.
5. Flex counts (`1 block` / `3 blocks`). Keep `>> Removed all items.  You po again.` verbatim.
6. /stats: `Server 1 - S1 Uptime: <d> days, <h> hours, <m> mins, <s> secs`, then the staff
   `key: value` block with no colour codes.
7. Never append `o manually - makeConsoleMessagePacket closes open colours.

## Deploy recipe

`node node_modules\typescript\bin\tsc --noEmit` then esbuild bundle to
`build\server_runtime.next.cjs`, stop node, move it over `server\server_runtime.cjs`,
and let the watchdog restart. One restart per batch - live players are kicked.