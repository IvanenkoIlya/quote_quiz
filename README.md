# Quote Recap

An end-of-year party game for a Discord server: guess who said each quote, then watch a recap of the
year. Everyone plays on one screen, with one host.

**[Open the app](https://ivanenkoilya.github.io/quote_recap/)**, and choose "Use the sample files" to
try it without your own quotes.

The quotes come from a JSON file exported by a Discord bot (`/quote file format:quiz_json year:<year>`).
The file is read in the browser and never uploaded.

**This repo is public, so never commit a real export.** Keep them in `data/`, which is gitignored.
The samples in `public/` are fake.

## How it works

1. **Files:** choose or drop the quotes file, and optionally a [customization](#customization) file.
2. **Settings:** pick who's in the quiz (at least 4 people), how many questions there are, whether
   everyone comes up about equally often, the order of the quotes, and whether there are hints.
   You can also skip straight to the recap.
3. **Quiz:** each question has a quote and four people to choose from. The hints show when it was
   said, then who quoted it.
4. **Recap:** a slideshow that reveals the busiest times, the longest streak and silence, the words of
   the year, the shortest and longest quotes, and the top 3 of who quoted whom, who quoted themselves,
   who added the most quotes and who was quoted the most.
5. **Summary:** all of the results on one page. Open a card for its full rankings, charts and quotes.
6. **Quotes:** browse everyone's quotes from oldest to newest, or one person's.

The whole app works with the keyboard: the arrow keys move between buttons, and Enter presses one.
While browsing quotes, left and right go to the previous and next quote.

## Customization

A second, optional JSON file changes people's colors on the detail pages, and the titles and subtitles
of the recap. See `public/sample-customization.json`. It has real names in it, so it belongs in
`data/` too.

```json
{
  "colors": { "Alex": "#ef4444" },
  "slides": { "quoted": { "title": "Hall of Shame", "subtitle": "Who said the worst things?" } }
}
```

- Anything that's empty or left out stays as it normally is.
- Colors go by name or alias, and look like `#ef4444` or `#e44`. Everyone else gets colors that don't
  look too similar to those.
- The slides are `intro`, `totals`, `month` (or `year`, if the quotes cover several), `day`,
  `weekday`, `hour`, `streaks`, `words`, `lengths`, `pairs`, `self`, `added` and
  `quoted`. `times` is the shared title of the stats about time, and has no subtitle.
- The first page lists anything that can't be used.

## Development

Built with Vue, TypeScript and Vite. There is no backend. It needs the Node version in `.nvmrc`.

```sh
npm install
npm run dev        # then open the URL it prints
npm test
npm run build      # type-checks, then builds to dist/
```

## Deployment

Every push to `main` is tested, built and deployed by `.github/workflows/deploy.yml`.
In the repo settings, Pages > Source must be set to "GitHub Actions".
