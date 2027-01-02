# TsTetrisArcade

TsTetrisArcade is a browser-based Tetris arcade game built with TypeScript, Bootstrap, and Vite. It includes keyboard and touch controls, level and score tracking, and a high-score table. It is used with [stockfleth.eu](https://stockfleth.eu/) and linked from the portal's Games page at `/tetrisarcade/`.

## Playing

Choose **New Game** to start. Use the left and right arrows to move, up or `a` to rotate, and down or space to start a fast drop. Press a different key to stop the drop. Touch players can use the on-screen arrows, tap near a piece to rotate, touch to either side to move, or swipe down on it to drop.

Press `p` to pause or resume and `h` to open the built-in help, or select the help button below the board. Pressing `l` advances to the next level and resets the score and line count. The high-score table is loaded from `/api/tstetris/highscore`; after a qualifying game, enter a name and press Enter to submit a score.

Standard gamepads use the D-pad or left stick for movement, A / Cross or up to rotate once per press and start the first game, down for fast drop, and Start / Options to pause. Fast drop continues until another direction or rotation is pressed. Press a controller button to make it visible to the browser. Open Help to configure a standard or nonstandard controller; release and repeat each selected control to confirm it. Custom mappings are stored per device in this browser and can be removed in Help. Starting another game and entering high scores still use the on-screen or keyboard controls.

The game supports English and German using the portal's saved language, or the browser language when none is saved.

## Development

Use Node.js 24. Run `npm ci` to install dependencies and `npm start` to start the Vite development server on port 8080. Localization and high scores require the live API server at `http://localhost:5000`; Vite proxies `/api` and `/locale` requests there.

Run `npm test` for localization and help checks, `npm run typecheck` to type-check the source, and `npm run build` to generate the static site in `dist`. Deploy the contents of `dist` so the game is served at `/tetrisarcade/` on stockfleth.eu, and ensure the live API server handles `/api/tstetris/highscore`, `/api/pwdman/locale/url/{locale}`, and `/locale` for high scores and localization.

The **Build TsTetrisArcade** GitHub Actions workflow can be run manually to build the application and download the `dist` artifact.

## License and third-party notices

Copyright (c) 2024-2027 Niels Stockfleth. Licensed under GPL-3.0-only; see [`LICENSE`](LICENSE) and [third-party notices](docs/third-party-notices.md) for the principal software libraries and build tools used by the project.
