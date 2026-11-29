# TsTetrisArcade

TsTetrisArcade is a browser-based Tetris arcade game built with TypeScript and Vite. It includes keyboard and touch controls, level and score tracking, and a high-score table. It is used with [stockfleth.eu](https://stockfleth.eu/) and linked from the portal's Games page at `/tetrisarcade/`.

## Playing

Choose **New Game** to start. Use the arrow keys to move and rotate pieces; touch players can use the on-screen arrow controls or drag a piece. The high-score table is loaded from `/api/tstetris/highscore`; after a qualifying game, enter a name to submit a score.

## Development

Use Node.js 24. Run `npm ci` to install dependencies and `npm start` to start the Vite development server on port 8080. The `/api` requests are proxied to `http://localhost:5000`; start the API server there when developing with live high scores.

Run `npm run typecheck` to type-check the source and `npm run build` to generate the static site in `dist`. The build includes the bundled high-score data at `dist/api/tstetris/highscore`. Deploy the contents of `dist` so the game is served at `/tetrisarcade/` on stockfleth.eu, keeping the `/api/tstetris/highscore` path available to the client.

The **Build Tetris** GitHub Actions workflow can be run manually to build the application and download the `dist` artifact.

## License and third-party notices

Copyright (c) 2024-2026 Niels Stockfleth. Licensed under GPL-3.0-only; see [`LICENSE`](LICENSE) and [third-party notices](docs/third-party-notices.md) for the principal software libraries and build tools used by the project.
