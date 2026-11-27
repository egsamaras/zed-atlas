# Security

## Reporting a vulnerability

Report a vulnerability privately, not in an issue. Use GitHub's private vulnerability reporting: if the repository's **Security** tab offers **Report a vulnerability**, choose it.

If that option is not shown, open an issue that asks for a private way to report, and leave out every detail of the problem.

## What to include

- what is affected: the offline file, the page fragment, a build or test tool, or another file in this repository;
- the version (the tag or the commit);
- the steps to reproduce it, with your browser and its version;
- what someone could do with it.

## What the page is

The page runs in the browser, with no server of its own. The offline file `dist/zed-atlas-offline.html` makes no network request. The fragment `dist/index.html` loads two libraries from pinned CDNs and its fonts from Google Fonts.
