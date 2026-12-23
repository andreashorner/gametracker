# GameTracker

A private, local-first scorekeeper for game night. Scorepad (Punkteblock in German) and Wizard, in English and German. No accounts or backend.

## Development

Use Node.js 22.12+ (Node 24 LTS recommended).

```sh
npm install
npm run dev
```

Open the Vite URL at `/gametracker/`. Navigation uses hashes so deep links work on GitHub Pages.

```sh
npm test         # scoring rules and local persistence
npm run check   # strict TypeScript
npm run build   # production bundle and PWA service worker
npm run preview # serve the production build
```

## Deployment

The GitHub Actions workflow runs tests and builds every PR. Pushes to `main` also deploy the tested static artifact to https://andreashorner.github.io/gametracker/ using GitHub Pages. In repository **Settings → Pages → Build and deployment**, the source must be **GitHub Actions**. No secrets are required.

## Data and offline use

Settings, the ten most recent unique player sets, unfinished games (one per game type, including draft entries), and past games are stored under `gametracker.v1` in local storage. Everything stays on the current browser/device. Clearing site data deletes it; there is no cloud sync or backup in v1. If browser storage is unavailable or full, a visible warning appears.

The production service worker precaches the app, fonts, and icons. After one successful online load, it works offline. Install using the browser’s install option, or **Share → Add to Home Screen** on iOS. The app also has an install button with platform guidance.

## Adding games

Pure scoring and validation live in `src/games/`, separated from React. Each module implements the `GameModule` rules contract; register it in `src/games/index.ts`, add its game kind and translations, and supply any game-specific setup/round controls. Shared persistence, player sets, history, score sheets, round editing, and preferences remain reusable. The source of product requirements is [docs/spec.md](docs/spec.md).

Wizard uses 60 / player count rounds, a random first starter, and rotating bidding order. Each bid must be a whole number between zero and the number of cards dealt per player, but the bids can add up to any total. Actual tricks must add up to the number of cards dealt per player. An exact bid earns 20 + 10 × tricks; a miss loses 10 × the absolute difference. Previous rounds can be corrected, with totals recomputed from the round scores.
