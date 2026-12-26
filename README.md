# Quote Quiz

An end-of-year party game: guess who said each quote. Everyone plays on one screen, with one host.

The quotes come from a JSON file exported by a Discord bot (`/quote file format:quiz_json year:<year>`).
The file is read in the browser and never uploaded.

**This repo is public, so never commit a real export.** Keep them in `data/`, which is gitignored.
`public/sample-quotes.json` is fake.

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
