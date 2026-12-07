# Plainly

## URL: https://plainly-murex.vercel.app/

A plain-language checker for the documents that affect people's lives: contracts, tenancy letters, clinic notices, benefits forms and insurance terms.

Paste text and Plainly highlights sentences that are too long, words that have simpler alternatives, and possible passive voice. It scores overall readability, lists what to fix first, and can swap complex words for plain ones in one click.

## How it works

- **Readability** uses the LIX index (average sentence length plus the share of long words), which is language-neutral, so sentence length and readability work for most spaced languages. For English it also reports Flesch-Kincaid grade level and reading ease.
- **Long sentences** are those over 25 words, with hints about where to split them.
- **Complex words** come from a list in `src/analyse.ts` of about 45 legal and bureaucratic words and phrases with plainer replacements.
- **Passive voice** is a simple pattern check and will sometimes be wrong. Marked text is clearly labelled "possible".

The analysis is in `src/analyse.ts` with tests in `src/analyse.test.ts`.

## Limits

The word list and passive check are English only. For legal or medical text, someone qualified should confirm that the plain version means the same thing.

## Stack

React, TypeScript and Vite. Text never leaves the browser.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for the core logic
npm run build      # type-check and production build
```

## Deploy to Vercel

Push this folder to its own GitHub repository, then import it at [vercel.com/new](https://vercel.com/new). Vercel detects Vite automatically (build command `npm run build`, output directory `dist`), so no configuration is needed.

## Licence

MIT
