<div align="center">

# gitropolis

[![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg)](https://gitropolis.dev/Fengzdadi/gitropolis) &nbsp; [![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg?style=pixel)](https://gitropolis.dev/Fengzdadi/gitropolis) &nbsp; [![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg?style=card)](https://gitropolis.dev/Fengzdadi/gitropolis)

**Your git repo as a pixel-art city.**

Every file is a building. Every directory is a neighbourhood.<br>
Watch the city grow, commit by commit, from empty lots to a skyline.

**[gitropolis.dev](https://gitropolis.dev)** for any public repo · `npx gitropolis` for your own

<img src="docs/media/hero.gif" alt="vite growing from 2020 to 2026 as a pixel-art Tokyo" width="960">

<sub>vite, 2,383 files and 7,419 commits, played back in 10 seconds.</sub>

</div>

## Quick start

**In your browser**, for any public GitHub repo: swap `github.com` for `gitropolis.dev`.

```text
https://github.com/pallets/flask   →   https://gitropolis.dev/pallets/flask
```

The first visit surveys the repo (a minute at most), and the city is kept for everyone after that.

**On your machine**, for any repo, private ones included:

```bash
npx gitropolis /path/to/your/repo
```

Your browser opens on the city. There's nothing to install or build and no dependencies; you only need Node 18+ and git. Your code never leaves your machine. The page itself goes online for two things: its fonts, from Google, and people's faces, from GitHub (their avatars and, for a repo with a GitHub remote, whose account made a commit).

## Every repo gets its own city

gitropolis reads the shape of your code and picks a plan to match it. A big monorepo of separate packages becomes islands in a lagoon. Deep, tightly imported trees become dense wards. Old projects with one famous centre get avenues radiating from it.

<p>
<img src="docs/media/paris.png" alt="flask as Paris" width="49%"> <img src="docs/media/manhattan.png" alt="redis as Manhattan" width="49%">
</p>

- **Paris** (left): flask. Many years of history, buildings of even height, avenues around one centre, a river through town.
- **Manhattan** (right): redis <sup>*</sup>. A flat, gridded layout, with most of the code in a few huge towers and a park in the middle.

<p>
<img src="docs/media/tokyo.png" alt="vite as Tokyo" width="49%"> <img src="docs/media/venice.png" alt="TanStack Query as Venice" width="49%">
</p>

- **Tokyo** (left): vite. Thousands of small buildings, wards inside wards, and everything imports everything.
- **Venice** (right): TanStack Query. A monorepo of packages that rarely import each other, so each one is its own island.

<p>
<img src="docs/media/la.png" alt="shadcn/ui as Los Angeles" width="49%"> <img src="docs/media/hongkong.png" alt="axum as Hong Kong" width="49%">
</p>

- **Los Angeles** (left): shadcn/ui. Low-rise and spread wide, with almost no imports, so everyone drives alone.
- **Hong Kong** (right): axum <sup>*</sup>. Long files packed into crowded directories become towers on a harbour.

<p>
<img src="docs/media/barcelona.png" alt="express as Barcelona" width="49%"> <img src="docs/media/smalltown.png" alt="ky as a small town" width="49%">
</p>

- **Barcelona** (left): express <sup>*</sup>. Directories of about the same size become a grid of identical blocks.
- **Small town** (right): ky <sup>*</sup>. One main street, with a clock tower for the most-imported file.

<p>
<img src="docs/media/port-argocd-example-apps.png" alt="argocd-example-apps as a port city" width="49%"> <img src="docs/media/port-terraform-aws-eks.png" alt="terraform-aws-eks as a port city" width="49%">
</p>

- **Port city** (left): argocd-example-apps. A repo of infrastructure, not code. Kubernetes manifests are container yards on the piers, with ships moored between them.
- **Port city** (right): terraform-aws-eks. Terraform modules become factories and power plants, and the module everything points at is the lighthouse.

<p>
<img src="docs/media/university-ydkjs.png" alt="You Don't Know JS as a university town" width="49%"> <img src="docs/media/university-vuejs-docs.png" alt="close-up of the Vue docs as a university town" width="49%">
</p>

- **University town** (left): You Don't Know JS. A book, not code. Each directory is a quad of colleges round a lawn, with footpaths between them and the library in the middle.
- **University town** (right): the Vue docs, close up. Guides are brick colleges, API pages are domed halls, and the site's own components are a small town on the edge.

<p>
<img src="docs/media/mountain-commons-lang.png" alt="Apache Commons Lang as a mountain city" width="49%"> <img src="docs/media/mountain-petclinic.png" alt="close-up of Spring PetClinic as a mountain city" width="49%">
</p>

- **Mountain city** (left): Apache Commons Lang. Java's deep packages become terraced mountains, one terrace per package. The main code and the tests face each other across a river, with a cable car between their peaks.
- **Mountain city** (right): Spring PetClinic, close up. The empty directories on the way down to `src/main/java/org/springframework/samples/petclinic` are a stone stairway, one step each, up from the river.

<p>
<img src="docs/media/capital-service.png" alt="ardanlabs/service as a planned capital" width="49%"> <img src="docs/media/capital-service-close.png" alt="close-up of the capital's plaza" width="49%">
</p>

- **Planned capital** (left): ardanlabs/service. A strictly layered design: no package depends on one that depends back on it. The foundation layer stands at the head of a monumental axis by a lake, each layer above steps back down the axis, and the biggest layer sweeps out as two wings.
- **Planned capital** (right), close up. The most-depended-on file is the congress, the file that imports the most is the cathedral, and everything else is a white slab on columns in a green superblock.

<p>
<img src="docs/media/desert-openai-agents.png" alt="openai-agents-python as a desert boomtown" width="49%"> <img src="docs/media/desert-flask.png" alt="flask drawn as a desert boomtown" width="49%">
</p>

- **Desert boomtown** (left): openai-agents-python. A big city out of nothing in under two years. The biggest files are supertalls along the coast highway, the newest ones are still cranes, and the tests live in villas on a palm island.
- **Desert boomtown** (right): flask <sup>*</sup>, drawn small enough to see every piece. The needle is the most-depended-on file, with twisting, sail and crowned towers, empty plots of sand, and the palm with its crescent.

<p>
<img src="docs/media/farm-pdsh.png" alt="Python Data Science Handbook as a farm village" width="49%"> <img src="docs/media/farm-538-data.png" alt="close-up of FiveThirtyEight's data repo as a farm village" width="49%">
</p>

- **Farm village** (left): Python Data Science Handbook. Notebooks and data, not code. Notebooks are farmhouses (the biggest are barns), datasets are crop fields sized by their data, and a windmill stands on the village green.
- **Farm village** (right): FiveThirtyEight's data, close up. 635 datasets make a patchwork of fields, each a different crop with its furrows running one way or the other, and hay bales on it.

<p>
<img src="docs/media/factory-redis.png" alt="redis as a factory town" width="49%"> <img src="docs/media/factory-jq.png" alt="jq as a factory town" width="49%">
</p>

- **Factory town** (left): redis. A codebase of C. Source files are saw-tooth works along a canal, some with a tall brick chimney (smoking where the code was edited a lot lately), headers are warehouses, and the most-included file is a pair of cooling towers at the end of the canal.
- **Factory town** (right): jq, small enough to see every piece. The tests and docs are the workers' terraces across the water.

<p>
<img src="docs/media/science-litgpt.png" alt="litgpt as a science park" width="49%"> <img src="docs/media/science-nanogpt.png" alt="close-up of nanoGPT as a science park" width="49%">
</p>

- **Science park** (left): litgpt. Code that trains and runs models. Each district is an institute on a round lawn around a lake, with glass labs, greenhouses for the tests, and footpaths instead of roads. The most-imported file is a glass ring round a courtyard.
- **Science park** (right): nanoGPT, close up. The training script is a data centre with fans along its roof.

<p>
<img src="docs/media/themepark-snkrx.png" alt="SNKRX as a theme park" width="49%"> <img src="docs/media/themepark-godot-demos.png" alt="Godot's demo projects as a theme park" width="49%">
</p>

- **Theme park** (left): SNKRX, a game made with LÖVE. The most-imported file is the castle on an island in a moat, and each district is a land around it. The biggest script is the Ferris wheel, big ones are striped big tops, the rest are carousels, and there are stalls along the paths.
- **Theme park** (right): Godot's demo projects. Hundreds of little games make a crowded park, with a land for each kind of demo.

<p>
<img src="docs/media/resort-flutter-gallery.png" alt="the Flutter gallery as a seaside resort" width="49%"> <img src="docs/media/resort-nowinandroid.png" alt="Now in Android as a seaside resort" width="49%">
</p>

- **Seaside resort** (left): the Flutter gallery, a mobile app. Its code is white hotels with balconies to the sea, and the most-imported file is a sail-shaped hotel on its own island, with a causeway out to it.
- **Seaside resort** (right): Now in Android. Small files are villas under hip roofs, and the tests are striped beach huts.

<sub><sup>*</sup> These were forced with `--city`; left to itself, gitropolis plans axum, express and flask as Paris, ky as Manhattan, and redis as a factory town. Any repo can be drawn as any city.</sub>

The terminal tells you why your repo got its plan:

```text
this repo is Tokyo: mostly small buildings (median 99 lines); 3.3 imports per file, so everything connects
```

Some repos also get a condition on top of their plan. A repo with no recent commits is a ghost town. One where most files haven't been touched in years is ancient ruins. A sudden rush of commits makes a boomtown, and a repo that's mostly tests is a garden city. A repo twenty years old whose first five years still stand is an old walled city: a wall with towers and gates goes round the quarter where those founding files cluster, or round the whole city when they're spread all through it.

## How to read the city

<img src="docs/media/closeup.png" alt="close-up of vite: glass towers, brick houses, cranes" width="960">

| In the city | In your code |
|---|---|
| Footprint and height | lines of code |
| Building type | what the file does: source files are towers, slabs and setbacks; tests and docs are houses; configs and build scripts are sheds; type definitions are steel frames; index files are halls |
| Architectural era | when the file was born: old stone, mid-century, or new glass |
| Materials and roof | the language: Rust, Go, Python, TypeScript, C and others each build in their own vernacular |
| District colour | the directory; a neighbourhood is painted as one |
| Signpost | a folder's name, planted in the middle of its district |
| The tallest spire | the most-imported file |
| City hall · courthouse · clock tower | README · LICENSE · CHANGELOG |
| Port · power plant · airport | lockfile · package manifest · deploy config |
| Field · farmhouse · barn · silo · windmill | a dataset · a notebook · a big notebook · model weights · the most-imported file |
| Supertall · needle · crane · palm villa | one of the biggest files · the most-depended-on file · a file born in the last stretch · a test or doc |
| Axis · superblock · congress · cathedral | a layer of the design · a package · the most-depended-on file · the file that imports the most |
| Terrace · stairway | a package (subpackages are higher terraces) · the empty directories a path climbs through |
| College · chapel · library | docs and books: a page · a table of contents · the most-linked page |
| Container yard · warehouse · tank farm · factory | infrastructure as code: Kubernetes manifests · Helm, Kustomize and Ansible · jsonnet and Nix · Terraform |
| Crane on site | a file that's being edited heavily right now |
| Ruin | a file nobody has touched in over two years |
| Flash on a roof | touched by the commit now playing |

Drag to pan and scroll to zoom. The biggest districts carry signposts with their folder's name, and more appear as you zoom in. Hover a building to see its file and light up its whole district, and click it to light up its imports. The timeline under the city shows how busy each stretch of history was: click or drag it to jump, <kbd>Space</kbd> plays or pauses, <kbd>←</kbd> <kbd>→</kbd> step. The signpost button (or <kbd>L</kbd>) hides the names for a clean view. The builder button (or <kbd>B</kbd>) lists who built the city, each with the number of buildings they put up (a file's builder is whoever added it), and picking one lights up their buildings; the address then carries `?by=` with their name, so the link shows them too. <kbd>Esc</kbd> clears the selection.

## Share your city

The **share** button makes something to post, drawn in your browser:

- **A card**: the finished city with its name, what it's built like and why, its history and its numbers. Landscape for X and LinkedIn, square, or a story; with the details, or full bleed with just a name tag. Every art pixel is a 2×2 block, so it stays sharp after a social network recompresses it.
- **The year in review**, played in the city itself (*2026 in review*, beside *share*): it opens on the city as the year left it, winds the clock back to New Year's Day and runs through the year in one take, hurrying a little through quiet months, buildings going up and coming down as the camera moves from the busiest day to the building of the year, then to what set this repo's year apart and to everyone who was there, and last to what kind of year it was (a boom year, a year of rebuilding, a quiet year…) and why. What sets it apart is the one or two most unusual things in its history: commits made after midnight, months without a day off or without a commit, two files that always change together, people who came for a single commit. The city acts it out where it can: when 38% of the commits came after midnight, night falls and 38% of the buildings have a light on; when nobody committed for three months, it snows, the traffic stops, and it thaws as somebody comes back; when most of the files went to other folders, their buildings fly in from where they were; when somebody committed at every hour of the day, the night goes once across the city and out again; and when a quiet place came back to life, a dark, snowed-in city puts its lights on, one for each building that was worked on, and day breaks. When that's also what the year is named after, the last page keeps it up: *the night shift* ends at night with its lights on, *closed for the season* under snow. In a year with none of that, the last page shows what kind of year it was: cranes stand over what was built, scaffolding and tarpaulins go over what was renovated, and come off again, and in a year when little changed, evening comes with a light on for each building somebody worked on. The most unusual fact gives the city its name for the year, and a year without one goes by its kind: *the night shift*, *change one, get one free*, *closed for the season*, *cranes everywhere*. On the page about everyone who was there, each of them has brought something for what they did: a crown for the most commits, hard hats for the busiest after that, a flag for the first to come, a single brick for a single commit, and for the rest the tool that goes with the file they began at (a net for the tests, a book for the docs, a wrench for the build, a hammer for the code). Many have a title too, for something only they did or did more of than most: the most commits, being the first to come, the oldest building in what's now a whole district, coming back after three years away. What it's called goes with the kind of city (whoever made the most commits is the harbourmaster of a port, the president of a university, the producer in LA), and the reason is always written under it. Everyone has one at most, the strongest they've earned, and each kind of city has three that no other has: a desert's *raiser of a city overnight*, a port's *voice of the control tower*, a small town's *hanger of the welcome sign*. Three of them are introduced as the page plays; tap anyone to have them jump and to see who they are. Titles are on people's own share cards as well (press `b` and pick a name). It's all counted from git by fixed rules, on your machine. (On gitropolis.dev, where only public repos are, Claude thinks the name up from those same counts and the titles of the year's first and last commits, once somebody opens the review. The numbers under it are always the counted ones.) In a browser set to simplified Chinese, or with `?lang=zh`, all of it is in Chinese, as is the rest of the page (`?lang=en` for English). It plays on its own; tap or use the arrow keys to go on or back, hold or press space to pause, and drag the bar at the top to go anywhere in it. It plays with a tune of this repo's own (*♪ mute*, or `m`, turns it off, and it stays off the next time; opened from a link, it waits for your first click, as browsers have it), worked out in your browser by fixed rules. Its name gives the melody, its commits the pace and the beat, the kind of year the mood (a quiet one has no drums, and in a boom year the band comes in one at a time), and the kind of city the instruments: a squeezebox in Paris, marimba at the seaside, anvils in a factory town. The tune goes with the pages; what you save or share has no sound. *Save this page* (or `s`) stops it and shows what's on the screen as a picture, to look at before you download, copy or share it. The pages you've seen so far are there to pick from too, each laid out afresh at its best moment in any of the three shapes, with whoever you tapped last and their name (untick it for one without). The last page is also a card in the share dialog. *Share* has a few lines written for you, counts and link included: pick from two or three, change them as you like, then open X with them, copy them, or hand them to another app. Nothing is posted until you do it. In January and February it looks back on the year before. Add `?year=2024` to a city's address for another year. On gitropolis.dev the front page opens any repo on its year, and the last page asks for the next one. (Every building is drawn at today's size, whatever the year, and those torn down long ago aren't drawn.)
- **A GIF or a video** of the city growing: a GIF of about 800 pixels that fits in a chat, or an MP4 in 1080p, square or vertical. With *who joined* ticked, the film is also the making of a team photo: everyone who has made a commit walks onto the lawn in front of the city as they arrive, a little figure each (with their GitHub avatar for a face, when it's known), to a place they keep: the founders at the front, each row behind them smaller, the year a row came down the side. The busiest are named on a sign over the building where they began. It ends on all of them, and how many they are.
- **A README badge**, in three looks, with the Markdown to copy:

  [![gitropolis](https://gitropolis.dev/pallets/flask/badge.svg)](https://gitropolis.dev/pallets/flask) &nbsp; [![gitropolis](https://gitropolis.dev/pallets/flask/badge.svg?style=pixel)](https://gitropolis.dev/pallets/flask) &nbsp; [![gitropolis](https://gitropolis.dev/pallets/flask/badge.svg?style=card)](https://gitropolis.dev/pallets/flask)

  ```markdown
  [![gitropolis](https://gitropolis.dev/OWNER/REPO/badge.svg)](https://gitropolis.dev/OWNER/REPO)
  ```

A `gitropolis.dev/owner/repo` link shows its city's card when you paste it into X, Slack, Discord or LinkedIn.

## Make a film from the command line

```bash
npx gitropolis . --gif city.gif --static --duration 10
```

This films the city growing along its git history and writes a GIF that fits GitHub's 10 MB limit. Pixel art compresses well, and every GIF pixel is a whole art pixel, so nothing is blurred. Drop `--static` and the camera dives into the busiest junction instead. Add `--people` to have everyone who made a commit gather in front of the city as they join (the camera then stays on the whole city, the history keeps their pace, so they come steadily and not in the calendar's rushes, and the film ends as a team photo is taken; `--faces` asks GitHub whose account made each commit, so more of them have their own face). Use `--video city.mp4` for an MP4, `--still city.png` for a single frame, or `--card card.png` for a share card with the repo's name and what city it's built like. With `--year`, that card is the year in review: `npx gitropolis . --year 2026 --card year.png`.

Filming runs in headless Chrome, so it looks the same on every machine. It needs [ffmpeg](https://ffmpeg.org) and Chrome, Chromium, Edge or Brave.

## Options

| Option | Default | |
|---|---|---|
| `--city <plan>` | `auto` | `farm` `desert` `capital` `mountain` `university` `port` `industrial` `science` `themepark` `resort` `smalltown` `manhattan` `hongkong` `tokyo` `la` `paris` `venice` `barcelona` |
| `--style <look>` | `pixel` | `maquette` `plan` `nocturne` are smooth-shaded alternatives |
| `--pixel <n>` | `1` | size of one art pixel, in screen pixels (`2` for chunkier art) |
| `--zoom <n>` | `1` | close-up factor; `3` frames the city centre |
| `--gif <file>` · `--video <file>` | | film the city's history |
| `--still <file>` | | one frame (`--shot hero\|aerial\|street\|plan`, `--no-hud`) |
| `--card <file>` | | a share card PNG (`--shape landscape\|square\|story`, `--full` for full bleed) |
| `--year [2026]` | this year | the year in review: with `--card`, its card (in any `--shape`); without, your browser opens on it, playing in the city |
| `--lang <en\|zh>` | `en` for a card, else the one picked with the page's *中 / EN* button, else the browser's | the page, the year in review and share cards in English or Chinese (films from the command line are in English) |
| `--static` | | hold the establishing shot while filming |
| `--people` | | films: everyone who made a commit gathers in front of the city as they join (pixel style). Avatars come from GitHub, for the logins the scan can tell |
| `--faces` | | with `--people`: ask GitHub whose account made each commit, so more of the crowd have their own face. Sends the repo's name and commit ids to GitHub; needs `GITHUB_TOKEN`, or `gh` signed in |
| `--duration <s>` · `--fps <n>` · `--size <WxH>` | `20` · `30` · `1920x1080` | |
| `--max-mb <n>` | `9.5` | size cap for GIF and MP4 |
| `--headed` | | film in a visible browser tab |
| `--port <n>` · `--no-open` | `4173` | |
| `--out <file>` | | write the scanned city as JSON and exit |
| `--bench` | | print setup and frame timings |

## How it works

1. **Scan.** `git ls-files`, a regex import pass for JS/TS, Python, Go, Rust, Java, Kotlin, C/C++ and Dart (including workspace packages), and a pass over `git log --raw` that follows renames (including the moves git doesn't pair, like a `foo.js` ported to `foo.ts`) and keeps the files deleted along the way. Infrastructure as code is read too, when a repo has enough of it: Terraform module sources, jsonnet imports, Kustomize resources, Helm values and Ansible roles all count as links. So does prose in a docs site or a book: Markdown links between pages. Notebooks are read cell by cell (their imports count too), and datasets and model weights by their size.
2. **Plan.** gitropolis measures the code: file sizes, directory depth, import density, how much the packages depend on each other, and the project's age. It scores each city archetype on these numbers and lays out the winner's streets, blocks, water and landmarks.
3. **Build.** Every file gets a procedural building. Thousands of them merge into one mesh, so even an 8,600-file repo like svelte keeps a full frame rate.
4. **Draw.** The lit scene renders at a fraction of screen resolution and is quantised to a fixed palette. Edges come from the depth buffer, in ink round what stands well clear and in a darker shade between neighbours, stray pixels are tidied away, and the result is scaled up with hard pixels. Brick courses, roof tiles, glass and water are painted in art pixels, so they stay crisp at every zoom. On a sharp screen, a city of thousands is drawn in finer art pixels, so its houses still have windows.

Streets come from a distance field around the blocks, and cars, buses and boats follow lanes that stay on land or water.

## Known limits

- Imports are found with regexes, not a parser, so some are missed.
- The viewer's fonts come from Google Fonts, but for the pixel one its captions are in, which is in the page. Offline, the city still builds (three.js and d3-hierarchy ship in `web/vendor`), and what's written on cards and films falls back to a system font.
- The view is fixed at one isometric angle; rotation is planned.
- gitropolis.dev draws public repos up to 600 MB; for anything else, run `npx gitropolis` on your own copy.

## The hosted site

gitropolis.dev is this repo's `web/` folder on Cloudflare: a Worker in front, a few containers that clone and scan, and R2 keeping every city by commit. It's all in [`deploy/cloudflare`](deploy/cloudflare).

## Contributing

Bug reports, repos that come out looking wrong, and ideas for new city types are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for running gitropolis from a checkout and checking a change.

## License

[MIT](LICENSE) for the code. The gitropolis name and logo aren't covered by the license: please don't use them for your own copy of the site or the tool.
