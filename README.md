<div align="center">

# gitropolis

[![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg)](https://gitropolis.dev/Fengzdadi/gitropolis) &nbsp; [![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg?style=pixel)](https://gitropolis.dev/Fengzdadi/gitropolis) &nbsp; [![gitropolis](https://gitropolis.dev/Fengzdadi/gitropolis/badge.svg?style=card)](https://gitropolis.dev/Fengzdadi/gitropolis)

**Your git repo as a pixel-art city.**

Every file is a building. Every directory is a neighbourhood.<br>
Watch the city grow, commit by commit, from empty lots to a skyline.

**[gitropolis.dev](https://gitropolis.dev)** for any public repo · `npx gitropolis` for your own · [its year in review](#the-year-in-review)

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

## The year in review

A repo's year, played in its own city: back to New Year's Day, through the year in one take, and on to what set it apart from the others.

<img src="docs/media/year.gif" alt="SNKRX's 2021 in review: the camera pulls back from main.lua, the most changed file, night falls, and 46% of the buildings have a light on" width="960">

<sub>SNKRX in 2021. 46% of its commits came after midnight, so night falls and 46% of the buildings have a light on.</sub>

On gitropolis.dev, press *2026 in review* on any city, or add the year to its address: [gitropolis.dev/a327ex/SNKRX?year=2021](https://gitropolis.dev/a327ex/SNKRX?year=2021). On your machine:

```bash
npx gitropolis . --year
```

**Each year gets a name**, from the most unusual thing in its history, with the count that earned it written underneath.

<p>
<a href="https://gitropolis.dev/jqlang/jq?year=2020"><img src="docs/media/year-jq-2020.png" alt="jq in 2020: closed for the season, 192 days went by without a commit" width="49%"></a> <a href="https://gitropolis.dev/pallets/flask?year=2010"><img src="docs/media/year-flask-2010.png" alt="flask in 2010: the spelling police, 51 commits to fix a typo" width="49%"></a>
</p>

- **jq, 2020** (left): *closed for the season*. Nobody committed for 192 days, so it snows, the traffic stops, and it thaws when somebody comes back.
- **flask, 2010** (right): *the spelling police*. 51 commits to fix a typo, in the year it went from an empty lot to 60 buildings.

**Everyone who was there turns up**, each with what they did: a crown for the most commits, a flag for the first to come, a net for whoever began at the tests. Many have a title that goes with the kind of city, so whoever made the most commits is the harbourmaster of a port or the president of a university. Tap anyone to see who they are, and why.

**It has a tune of its own**, worked out from the repo: its name gives the melody, its commits the beat, and its city the instruments (a squeezebox in Paris, anvils in a factory town). `m` turns it off.

**Any page can be saved or shared.** *Save this page* gives you a picture in any of three shapes, to look at first. *Share* has a few lines written for you to pick from and change, then opens X with them or copies them. Nothing is posted until you do it.

It's all counted from git by fixed rules, on your own machine when you run it there. It's in English and Chinese (the *中 / EN* button, or `--lang zh`).

<details>
<summary>More about it</summary>

- It plays on its own. Tap or use the arrow keys to go on or back, hold or press <kbd>Space</kbd> to pause, and drag the bar at the top to go anywhere.
- In January and February it looks back on the year before. `--year 2024`, or `?year=2024`, picks another.
- `npx gitropolis . --year 2026 --card year.png` makes its card without opening a browser window.
- People's titles are on their own share cards too: press <kbd>B</kbd> and pick a name.
- What you save or share has no sound, and opened from a link, the tune waits for your first click, as browsers have it.
- Every building is drawn at today's size, whatever the year, and those torn down long ago aren't drawn.
- The hosted site can have Claude think up the year's name, from the same counts and the titles of the year's first and last commits, when it's given an API key. For now gitropolis.dev isn't, so its names come from the same rules as yours.

</details>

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
<img src="docs/media/overnight-powercontext.png" alt="PowerContext as an overnight city" width="49%"> <img src="docs/media/overnight-flask.png" alt="flask drawn as an overnight city" width="49%">
</p>

- **Overnight city** (left): PowerContext. Young like the desert boomtown but faster still: at least 20 new buildings a week, on average, since its first commit. The biggest files are the towers along the avenue, and the ones worked on lately are still open at the top, with a crane. The newest files are building sites on red earth by the water, and between them is the fishing village it started from: the oldest of the small files.
- **Overnight city** (right): flask <sup>*</sup>, drawn small enough to see every piece. The most-depended-on file is the tallest tower, at the head of a park that runs down to the village and its boats, and the tests and docs are the tiled blocks beside it.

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

- **Seaside resort** (left): the Flutter gallery, a mobile app. Its code is white hotels with balconies to the sea, and the most-imported file is a sail-shaped hotel on its own island, with a boardwalk out to it.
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
| Building type | what the file does: source files are towers, slabs and setbacks, and a very short one is a corner shop; stylesheets are painters' studios, with more colours on the wall the longer they are; tests are houses with a workshop or a garage, docs are houses with a porch, a bay window or dormers, and a big one of either is a terrace; configs and build scripts are sheds; type definitions are steel frames; index files are halls |
| Architectural era | when the file was born: old stone, mid-century, or new glass |
| Materials and roof | the language: Rust, Go, Python, TypeScript, Swift, C# and others each build in their own vernacular |
| Shops at street level | what the file exports: the more, the more shops; one that exports nothing only has a door |
| Rooftops | air conditioning for its functions, and a garden where nobody has changed the file for a year |
| Fire escape | a function of 150 lines or more: the longer it is, the higher the stairs go |
| Footbridge | two files that import each other, where they stand next door or across the street |
| Stone bridge between islands (Venice) | packages that import each other; where a third island lies between them, the way goes over it |
| Painted ground floor, sign up the corner | somebody other than who added the file makes most of its commits now; each new owner has a colour |
| The trees' season | the date on the timeline: blossom in spring, gold in autumn |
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
| Building site | one of the newest files: a pit, a frame or walls going up, by how much of it is written |
| Crane on site | a file that's being edited heavily right now |
| Ruin | a file nobody has touched in over two years |
| Flash on a roof | touched by the commit now playing |

The open land is only scenery: the woods, ponds, kitchen gardens and footpaths round a city, the beaches, and the boats tied up at the landing stages stand for nothing in the repository.

Drag to pan and scroll to zoom. The biggest districts carry signposts with their folder's name, and more appear as you zoom in. Hover a building to see its file and light up its whole district, and click it to light up its imports. The timeline under the city shows how busy each stretch of history was: click or drag it to jump, <kbd>Space</kbd> plays or pauses, <kbd>←</kbd> <kbd>→</kbd> step. The signpost button (or <kbd>L</kbd>) hides the names for a clean view. The builder button (or <kbd>B</kbd>) lists who built the city, each with the number of buildings they put up (a file's builder is whoever added it), and picking one lights up their buildings; the address then carries `?by=` with their name, so the link shows them too. <kbd>Esc</kbd> clears the selection.

## Share your city

The **share** button makes something to post, drawn in your browser:

- **A card**: the finished city with its name, what it's built like and why, its history and its numbers. Landscape for X and LinkedIn, square, or a story; with the details, or full bleed with just a name tag. Every art pixel is a 2×2 block, so it stays sharp after a social network recompresses it.
- **[The year in review](#the-year-in-review)**: the page you're on, or its last one as a card.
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
| `--city <plan>` | `auto` | `farm` `desert` `shenzhen` `capital` `mountain` `university` `port` `industrial` `science` `themepark` `resort` `smalltown` `manhattan` `hongkong` `tokyo` `la` `paris` `venice` `barcelona` |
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
