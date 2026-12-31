# Contributing to gitropolis

Thanks for wanting to help build the city. This page covers how to run gitropolis from a checkout, how the code is laid out, how to check a change, and what a good issue or pull request looks like.

## Before you start

- **Small fixes** (a typo, a crash, an import pattern that's missed, a building that renders wrong) can go straight to a pull request.
- **Bigger changes** need an issue first: a new city type, a change to how repos are classified, a new building form, a new option, or anything that changes how every city looks. gitropolis has a strong look, and it's much easier to agree on the idea before the code.
- **A repo drawn wrong** is worth reporting even if you don't plan to fix it. Use the *"My repo looks wrong"* issue form and include the repo's link.

## Running it from a checkout

You need Node 18 or newer and git. There are no dependencies to install and nothing to build.

```bash
git clone https://github.com/Fengzdadi/gitropolis.git
cd gitropolis
node bin/cli.mjs /path/to/some/repo
```

Edit a file under `web/`, then reload the browser tab. A change under `src/` (the scanner) needs a fresh run of the command.

Useful while working:

| Command | What it's for |
|---|---|
| `node bin/cli.mjs <repo> --out city.json` | See what the scanner found, and which city it chose and why (`identity`) |
| `node bin/cli.mjs <repo> --city <plan>` | Draw a repo as any of the 18 city plans |
| `node bin/cli.mjs <repo> --still before.png` | A frame to compare before and after a visual change |
| `node bin/cli.mjs <repo> --bench` | Setup and frame timings, for anything that might slow things down |
| `http://localhost:4173/gallery.html` (while the CLI runs) | Every building form side by side |
| `http://localhost:4173/?debug=1` | Exposes `window.__city` in the console for poking at the scene |

Filming (`--gif`, `--video`, `--still`, `--card`) also needs Chrome, Chromium, Edge or Brave, and ffmpeg for GIF and MP4.

## How the code is laid out

| Path | What lives there |
|---|---|
| `bin/cli.mjs` | The command line: options, the local server, headless filming |
| `src/scan.mjs` | Reads a repo: files, imports, links, and history from `git log` |
| `src/classify.mjs` | Measures the code and picks the city type, with the reasons it prints |
| `src/anatomy.mjs` | What each file is (source, test, config, docs, data...) |
| `web/layouts.js` | The 18 city planners: streets, blocks, water, landmarks |
| `web/buildings.js` · `web/architecture.js` | Building forms, and which file gets which form |
| `web/studio.js` · `web/surfaces.js` · `web/streets.js` · `web/trees.js` | Terrain, materials, roads and traffic, trees |
| `web/pixel.js` | The pixel-art pass: palette, outlines, tidying stray pixels |
| `web/main.js` | The page: camera, timeline, labels, hover, recording |
| `web/card.js` · `web/waiting.js` | Share cards, GIFs and videos; the waiting screen |
| `web/people.js` | Who joined when, for films and the year in review: the figures gathering in front of the city, what each has brought for what they did, what they get up to, and the name signs |
| `web/titles.js` · `web/nth.js` | What people are called: what earns a title, worked out from the scan, and its names in every kind of city, in English and Chinese |
| `web/specials.js` | The three titles that only each kind of city has, and how they're earned |
| `web/year.js` | A year in review: what a year did to the city, what kind of year that makes it, what set it apart (`traitsOf`: how unusual each fact is, and the name it gives), and the pages it's told in |
| `web/story.js` | Those pages, played as one take in the live city (`main.js`'s `yearStage` moves it; `card.js` draws the pictures to save) |
| `web/tune.js` · `web/band.js` | The music of a year in review: the notes, worked out from the repo's counts a step at a time as the pages go by, and the voices that play them. Fetched once a review is open and may be heard |
| `web/cranes.js` | The tower cranes on the last page of a year when a lot was built (`main.js`'s `lastView` picks what that page shows) |
| `web/post.js` · `web/share.js` | What's written for whoever posts a city, a year or somebody's buildings, a few ways each; and the panel where it's picked, changed and sent on its way |
| `web/pace.js` | The clock the page plays a city's growth by: quicker through the quiet stretches, slower through the busy ones |
| `web/png.js` | Palette PNGs for cards and stills (a quarter of the browser's own PNG) |
| `web/front-*.webp` | The pictures on gitropolis.dev's front page, from `--still` with `--no-hud` (the big one with its grass cut away). Not in the npm package |
| `web/vendor/` | three.js, d3-hierarchy, gifenc and mp4-muxer, vendored unmodified |
| `deploy/cloudflare/` | The hosted site at gitropolis.dev |

## Checking a change

gitropolis is checked against real repos. `npm test` scans eleven public repos, each pinned to a commit in `test/repos.json`, and compares what the scanner found (every file, its imports and history, and which city it chose and why) with the snapshots in `test/snapshots/`. The first run clones the repos into `test/.repos` (about 90 MB); after that it takes a few seconds. When a repo no longer matches, it says what moved: the city type, the file count, and which files changed and how.

If your change is meant to move a repo, run `npm test -- --update`, read the snapshot diff, and commit it with your change. Say in the pull request why each repo moved. CI runs the same test on Node 18, 22 and 24.

`npm test` first checks that `web/index.html` preloads every module the page imports. If you add or remove an import, `node test/preload.mjs --print` gives the list to paste in.

`test/classify.mjs` tries the marks a young repo has to reach to be an overnight city or a desert boomtown. Move one in `src/classify.mjs` and it moves here too.

`test/layout.mjs` plans every snapshot city as each kind of city, with the deleted files the page would add, and checks that they get lots of their own and take nothing from the files that are there: no deleted README becomes the city hall, no landmark moves, no district named only for deleted files. A planner change that fails it is handing a deleted file something only a living one should have.

`test/buildings.mjs` puts up every form in every language's style, every kind of house, the studios, the corner shops, the building sites, and the shops and rooftops of the bigger blocks on a few shapes of lot, and checks that each is whole, stays on its lot and isn't too many triangles.

`test/people.mjs` checks that a film's name signs stay clear of each other, of the districts' signs and of the title, and that everyone in the crowd carries what goes with what they did. `test/specials.mjs` gives every one of the cities' own titles its mark, and one short of it: a title added there needs its line in the test.

Then `test/history.mjs` builds a few small repos on the spot (merges, moves git doesn't pair, deleted files, a history read only in part) and checks what the scanner makes of each file's birth and of the files deleted along the way. A change to how the scanner reads history should add a case there. `test/naming.mjs` checks which of Claude's names for a year the hosted site would use; it never asks for one.

`test/music.mjs` plays the year in review's music without a sound: every kind of city has a band, the notes keep in range and in tune whatever the repo's called, and they follow the pages. How it sounds is for ears: play a few repos with the sound on.

`test/post.mjs` checks what *share* writes (`web/post.js`): the counts as they're on the card, no `@` that would mention a stranger, and short enough for X with the link.

The page is in English and Chinese. Words written by code are `tr(English, Chinese)` (`web/words.js`), those in the markup have theirs in `data-zh`, and a page of the year in review has its own `zh` (`web/year.js`). Every line there has a number, a date or a name of the repo's own: leave out any that would do for another repo as well. `test/words.mjs` fails when one of the review's pages, a reason in `src/classify.mjs` or a label in the markup has no Chinese.

Before opening a pull request:

1. **Run `npm test`.** Most changes shouldn't move any of the pinned repos, and none should change city type unless that's the point of the change.
2. **Pick repos that exercise your change.** The pinned repos are small to medium: also run at least one large repo (over 1,000 files), plus any repo your change is about. Good public ones to try: `vitejs/vite`, `TanStack/query`. For scanner or classifier changes, diff the `identity` from `--out city.json` against `main`. For visual changes, take `--still` frames before and after.
3. **Watch the city grow.** Play the timeline once from the start, and check that land, buildings, names and traffic appear in order.
4. **Keep it fast.** For anything in the render loop or the building merge, compare `--bench` on a big repo before and after.
5. **Check the other styles still load** if you touched shared code: `--style maquette`, `--style plan`, `--style nocturne`.

## Code style

- **Match the code around you**: its naming, its density, its way of doing things.
- **Comments say why**, not what. A comment that explains a choice ("the isometric view has no near and far, so names don't fade") is worth more than one that restates the code.
- **No runtime dependencies.** `npx gitropolis` works offline with nothing to install. If you need a library, vendor it unmodified under `web/vendor/` with its license, and say why in the pull request.
- **Treat repo content as data.** File names and paths come from someone else's repo: never put them into HTML as markup.
- **Pixel art stays pixel art.** New visuals use the palette in `web/pixel.js` and whole art pixels.

## Commit messages

A short summary line in the imperative or descriptive voice ("District signs stand in the middle of their district"), a blank line, then a few lines on what changed and why. Explain the reason for a change rather than listing every edit.

## Pull requests

- One change per pull request. Two unrelated fixes are two pull requests.
- Fill in the template: what changed, why, how you checked it, and **before and after screenshots** for anything visible.
- Keep the diff focused. Renames, reformatting and drive-by refactors make a change hard to review.
- It's fine to open a draft early and ask for direction.

Pull requests are reviewed as time allows. A pull request that isn't merged isn't a judgement on you: sometimes an idea doesn't fit the look or the scope, and we'll say why.

## The hosted site

`deploy/cloudflare/` is what runs gitropolis.dev. You can run it with `npx wrangler dev` there to work on the Worker, but deploying is done by the maintainer (`npm run deploy` there, which only goes ahead from a clean checkout of what `main` is on GitHub). A deploy replaces the scan containers whatever they're doing, so the Worker asks again when one goes away in the middle of a scan (`worker/scanner.js`, checked by `test/scanner.mjs`).

The hosted site can have Claude name a year in review (`worker/naming.js`: what it's told, the rules it's given, and the checks a name has to pass). That needs the secret `ANTHROPIC_API_KEY`; without it, or when no name passes, the year goes by the name `web/year.js` gives it. After changing the rules, read what comes of them with `node try-names.mjs` there, and bump `NAMING` if every year should be named again. A new fact in `traitsOf` needs its name and proof in both languages, and the proof has to make sense under any name.

## Security

Please don't report security problems in a public issue. See [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
