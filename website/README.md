# CentralBank project site

Static project introduction, architecture explorer, implementation status and lab onboarding. No runtime dependencies or settlement connections.

Build with `node website/build.mjs` from the repository root. Serve `website/dist` using any static web server. The modular architecture diagram and FAQ work without JavaScript; JavaScript is used only for copying the lab commands.

Keep content aligned with `README.md`, `AGENTS.md`, the reference profile and the MVP checklist. Deployment of this information site does not deploy the API or closed settlement plane.


## GitHub Pages

Published URL: https://codedriverepeat.github.io/CentralBank/

Pages serves the root of the `gh-pages` branch. That branch contains only generated website assets and `.nojekyll`; the application source and draft changes are separate. Publication does not require merging application changes.

To update the site, build the intended source commit with `node website/build.mjs`, copy the four generated files into a clean checkout of `gh-pages`, retain `.nojekyll`, then commit and push that branch. Record the source commit in the publication commit message. Verify the GitHub Pages build and the live HTML/CSS/JavaScript responses after publication. Source changes on `main` or a draft PR do not automatically publish to this branch.

Assets use relative URLs so they load beneath `/CentralBank/`. No custom domain or API credentials are required.
