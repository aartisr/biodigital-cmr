# Pinned electro-physiology packages

The three `.tgz` files are immutable first-party npm package artifacts from release `v0.1.0`. Their SHA-256 hashes exactly match the published release assets. [manifest.json](manifest.json) records the release tag, source commit, package versions, local filenames, and hashes. The archives contain compiled code, declarations, styles, package manifests, READMEs and licenses. They contain no raw EMIDEC, PTB-XL or MUSIC data.

BD-CMR uses `file:vendor/...` dependencies so a clean checkout and Vercel build do not need access to the upstream checkout, GitHub, or a package registry for these three packages. Third-party dependencies install from public npm. The checked-in release tarballs need no package-registry publication.

To prepare a future EP update, verify a tagged release and its package hashes, copy the versioned tarballs here, update `package.json` and `manifest.json`, then refresh `package-lock.json` using public npm. Run `npm run verify:ep-vendor`, `npm ci`, `npm run lint`, `npm test`, and `npm run build` in BD-CMR. Retain the prior tarballs and lockfile in Git for rollback.
