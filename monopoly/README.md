# Monopoly by the Numbers

An interactive adaptation of Andrew Bauer’s `~/Code/Monopoly/Monopoly.ipynb`. The site presents the notebook’s notes, equations, and results without displaying source code. It is built with React and TypeScript; D3 provides the chart scales and color mapping.

## Run locally

Use Node 20.19+ or 22.12+ (or a newer supported release).

- `npm ci` installs the dependencies.
- `npm run dev` starts the local Vite server.
- `npm test` checks the probability model.
- `npm run build` emits a static site in `dist/`; `npm run preview` serves that build locally.

## Publish on GitHub Pages

The workflow at `.github/workflows/pages.yml` in the repository root tests the app, builds `monopoly/dist`, and publishes that folder as the Pages site. Vite uses relative asset paths, so the build works under a repository URL as well as at the root of a GitHub Pages domain.

1. Push the repository to GitHub on the `main` branch.
2. In the GitHub repository, open **Settings → Pages** and select **GitHub Actions** as the source.
3. In **Actions**, run **Deploy Monopoly to GitHub Pages**, or push another commit to `main`. The deployment job shows the live URL. For a repository named `resume-site`, it is normally `https://<owner>.github.io/resume-site/`.

## Model differences

This is a simplified end-of-turn movement model, not a full implementation of the game’s rules. It retains the notebook’s reshuffled decks, doubles sequence, and simplified jail transitions. Relative Chance destinations are computed from the Chance tile, not the starting space. The third Community Chest is tile 33, and a Chance card that sends you there triggers a draw. These corrections change some of the notebook’s reported probabilities.
