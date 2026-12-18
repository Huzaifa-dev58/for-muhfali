# For Muhfali — an interactive birthday experience

A six-chapter vertical journey: a glowing introduction, a memory gallery on a
knot-tied ribbon of photographs, voice messages, a vintage birthday letter with
two cassettes, an annotated digital novel, and a cinematic final message.

- Pure HTML/CSS/JS — no build step, fast on phones
- Mandatory scroll snapping between chapters
- All personal content lives in `media/` and is picked up automatically

## How her content gets in

Everything personal lives in the `media/` folder. Add files, push to `main`,
and GitHub Pages re-publishes automatically (a workflow regenerates
`media/manifest.json` on every push — you never edit it by hand).

| What | Where | Notes |
| --- | --- | --- |
| Photos | `media/photos/` | jpg/png/webp. Optional caption: same-name `.txt` (e.g. `photo-01.txt` = `our first chai`) |
| Voice notes | `media/voice/` | mp3/m4a/ogg/wav. Optional sidecar `.txt`: line 1 = title, line 2 = date/label |
| Satellite cards | `media/satellite/` | 1.jpg, 2.jpg + optional `.txt` (line 1 = title, line 2 = note) |
| Songs (cassettes) | `media/songs/` | `song-a.mp3` (Side A), `song-b.mp3` (Side B) + optional `.txt` title |
| The letter | `media/letter/` | any `.txt` — blank line between paragraphs |
| The novel | `media/novel/` | any `.txt`/`.md` — `#`/`##` headings, blank line between paragraphs |
| Final message | `media/final/` | any `.txt` — one line per reveal, blank line = a pause, `~text` = small italic line |

## The Memory Gallery (Section II)

A single chain of small photographs strung edge-to-edge along a wavy line
that ties a loop-knot in the middle — the photos themselves are the string.

- **Tap a photo** — it is held closer (grows, lifts, shows its caption);
  the rest of the chain steps back. Tap again, tap the background, or press
  `Esc` to release
- **Every tap sends a ripple** travelling through the whole chain
- On desktop the chain is **magnetic** — frames lean toward the cursor
- The chain **breathes** softly while idle, and dissolves towards both
  screen edges
- Until photos are added, the ribbon shows elegant empty frames
  (each one is tappable and says what it is waiting for)

## Reading features (The Novel)

- Swipe or use ‹ › to turn pages; progress is remembered
- Select any passage → highlight (3 colours), underline, or write a margin comment
- `bookmark` pins the page with a ribbon; `notes` lists everything you kept
- All annotations persist on the device (localStorage)

## Local preview

```bash
node scripts/serve.mjs   # → http://localhost:3000
```

Regenerate the media manifest manually (optional — the deploy workflow does it):

```bash
node scripts/build-manifest.mjs
```
