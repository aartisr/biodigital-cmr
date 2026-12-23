# Pinned electro-physiology packages

The three `.tgz` files are first-party npm package artifacts built from the independent [electro-physiology repository](https://github.com/aartisr/electro-physiology) at the exact commit in [manifest.json](manifest.json). They contain compiled code, declarations, styles, package manifests, READMEs and licenses. They contain no raw EMIDEC, PTB-XL or MUSIC data.

BD-CMR uses `file:vendor/...` dependencies so a clean checkout and Vercel build do not need access to the electro-physiology checkout or permission to publish to a package registry. All third-party dependencies are installed through the corporate JFrog mirror during local development. The checked-in tarballs are an explicit exception for these first-party packages because registry publication is unavailable.

To prepare a future EP update, build and test the electro-physiology repo at a recorded commit, run `npm pack` for `@aartisr/research-theme`, `@aartisr/ep-core`, and `@aartisr/ep-react`, copy the versioned tarballs here, update `package.json` and `manifest.json`, then refresh `package-lock.json` using the corporate mirror. Run `npm run verify:ep-vendor`, `npm ci`, `npm run lint`, `npm test`, and `npm run build` in BD-CMR. Retain the prior tarballs and lockfile in Git for rollback.
