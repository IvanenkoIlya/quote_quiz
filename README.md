# Quote Quiz

An end-of-year party game: guess who said each quote. Everyone plays on one screen, with one host.

The quotes come from a JSON file exported by a Discord bot (`/quote file format:quiz_json year:<year>`).
The file is read in the browser and never uploaded.

**This repo is public, so never commit a real export.** Keep them in `data/`, which is gitignored.
The samples in `public/` are fake.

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

```sh
npm install
npm run dev        # then open http://localhost:5173/quote_quiz/
npm test
npm run build      # type-checks, then builds to dist/
```

## Deployment

Every push to `main` is tested, built and deployed by `.github/workflows/deploy.yml`.
In the repo settings, Pages > Source must be set to "GitHub Actions".
