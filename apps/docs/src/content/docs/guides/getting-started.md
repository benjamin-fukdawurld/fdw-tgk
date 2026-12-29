---
title: Getting started
description: Clone the repositories side by side, build, run the checks.
sidebar:
  order: 1
---

The packages are not on npm yet: this repository takes those of `fdw-kit` from the clones beside it. With Node 24:

```sh
git clone https://github.com/benjamin-fukdawurld/fdw-kit.git
git clone https://github.com/benjamin-fukdawurld/fdw-tgk.git
cd fdw-tgk
npm run siblings
npm ci
npm run build
```

`npm run siblings` installs and builds the repositories beside this one. Run it again after a change in one of them.

## Everyday commands

| Command                   | What it does                                        |
| ------------------------- | --------------------------------------------------- |
| `npm test`                | Runs the unit tests                                 |
| `npm run coverage`        | Runs the unit tests, then prints the coverage table |
| `npm run coverage:update` | Writes that table into `specs/qa/test-plan.md`      |
| `npm run docs`            | Serves this documentation                           |
| `npm run ci`              | Runs everything the CI checks                       |
