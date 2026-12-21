<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/img/Frame%2024.png">
  <img src="src/img/stanza%200103.png" alt="Stanza" height="64">
</picture>

### Screenwriting and songwriting, free and open source

[![Version](https://img.shields.io/badge/version-0.10.0--beta-b22c2c)](https://github.com/nrvaa/terra-script/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-web%20%7C%20Windows-lightgrey)](#download)
[![Languages](https://img.shields.io/badge/UI-English%20%7C%20Indonesian-green)](#translations)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-support-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/varreladitya)

[Website](https://stanza-terra.vercel.app) · [Download](#download) · [Features](#features) · [Development](#development) · [Contributing](#contributing) · [Support the project](#support-the-project)

</div>

---

**Stanza** is a writing app for scripts and songs, made by **Terra Interactive**. It formats your screenplay to industry standard as you type, takes it through to the shoot with cards, storyboards and a production planner, and gives songwriters a separate editor for lyrics, chords and albums.

It runs in the browser or as a Windows desktop app. There is no account and no server: your work stays on your own computer.

> [!NOTE]
> Stanza is in **beta** (0.9.x). It is usable day to day, but things may still change between releases. Keep a `.terra` backup of work you care about.

## Contents

- [Features](#features)
- [Download](#download)
- [Development](#development)
- [Project structure](#project-structure)
- [Translations](#translations)
- [Contributing](#contributing)
- [Support the project](#support-the-project)
- [Credits](#credits)
- [License](#license)

## Features

### Screenwriting

- **Industry-standard pages.** Courier 12pt, correct margins and indents, and real page breaks with (MORE) and (CONT'D). The editor shows pages exactly as they will appear in the PDF.
- **Smart dropdowns.** INT./EXT., locations, times of day and every character you have already written are one keystroke away.
- **Find and replace.** <kbd>Ctrl</kbd>+<kbd>F</kbd> searches the whole script; replacing can keep the capitalisation of each match.
- **Index cards.** Every scene becomes a card with a synopsis and a colour. Drag the cards to restructure the story and the script follows.
- **Storyboard.** Draw each shot with pencil, brush, marker and arrows (stylus pressure supported), or drop in a photo, then add shot size, angle, movement and duration. Export the storyboard as a PDF.
- **Pre-production.** Locations, cast and crew filled in from the script, a stripboard schedule, call sheets, wardrobe, a budget that follows the schedule, and moodboards.
- **Take log.** Slate, take, camera and roll for each scene, with every take rated Good, Maybe or Skip.
- **Import and export.** PDF, [Fountain](https://fountain.io) and plain text out; `.terra`, Fountain, plain text, screenplay PDFs and screenplay JSON in.

### Songwriting

- **Lyrics with chords.** Write in sections (verse, chorus, bridge…) and place chords above the syllables. Transpose the whole song up or down.
- **Syllables and rhymes.** Syllable counts per line and rhyme highlighting as you write, for English and Indonesian lyrics.
- **Singles and albums.** Write a single, or keep a whole album or EP in one file and scroll from song to song. Singles can be copied or moved into an album.
- **Cover art.** Add a cover and preview it on mockups; it is also printed on the PDF.
- **Credits.** Any number of writers per song, each with a role (lyricist, composer, producer… or your own).
- **Sticky notes.** Drag notes from the tray onto the space around the page.
- **Export.** PDF, plain text and `.terra`.

### Everywhere

- **Works offline**, with no sign-up. Projects are stored locally, and a `.terra` file opens the same way on any other device.
- **Light and dark themes**, and an English or Indonesian interface.

## Download

**Windows 10 and 11:** use the "Download for Windows" button on [the website](https://stanza-terra.vercel.app), or get the installer from [GitHub releases](https://github.com/nrvaa/terra-script/releases). It is about 4 MB.

The installer is not code-signed yet, so Windows SmartScreen may show "Windows protected your PC". Choose **More info**, then **Run anyway**.

**Browser:** open [stanza-terra.vercel.app](https://stanza-terra.vercel.app) and start writing. Browser storage is limited and is lost if the browser's site data is cleared, so download a `.terra` copy now and then, or use the desktop app.

Projects in the browser and in the desktop app are stored separately. To move a project, use **Download .terra** in one and **Import file** in the other.

## Development

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/nrvaa/terra-script.git
cd terra-script
npm install
npm run dev
```

The site runs at `http://localhost:4321`.

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run desktop:dev` | Run the desktop app with live reload |
| `npm run desktop:build` | Build the Windows installer and copy it to `public/downloads/` |
| `npm run licenses` | Regenerate `public/licenses.txt` after changing dependencies |

### Building the desktop app

The desktop app is built with [Tauri 2](https://tauri.app). Besides Node.js you need:

- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Microsoft C++ Build Tools ("Desktop development with C++")
- WebView2, which is already part of Windows 10 and 11

`npm run desktop:build` writes the installer to `src-tauri/target/release/bundle/nsis/` and copies it to `public/downloads/Stanza-Setup.exe`, where the website's download button serves it from. The version number comes from `src-tauri/tauri.conf.json`. The first build takes several minutes.

## Project structure

```text
src/
  pages/          index (landing), projects, write (script editor), song (song editor)
  components/     shared Astro components: logo, loader, dialogs, find bar
  scripts/        the app itself, in TypeScript
    editor.ts       screenplay editing and element types
    page-view.ts    the page view, broken where the PDF breaks
    pdf.ts          pagination rules and PDF export
    song*.ts        song model, song editor and song PDF
    find.ts         find and replace
    i18n.ts         English and Indonesian strings
    save-file.ts    downloads in the browser, Save dialog in the desktop app
  styles/         global and feature CSS (Tailwind CSS 4)
  img/            logos and images
src-tauri/        desktop app (Tauri)
scripts/          build helpers (installer copy, license list)
public/           static files, including the installer download
```

## Translations

All interface text lives in `src/scripts/i18n.ts`, with one dictionary per language. To add a language, copy the `en` dictionary, translate the values, add the language code to `Lang` and `LANGS` in the same file, and add it to the language menus in `src/pages/index.astro` and `src/pages/projects.astro`.

## Contributing

Bug reports, ideas and pull requests are welcome. Please [open an issue](https://github.com/nrvaa/terra-script/issues) first for larger changes, so we can agree on the approach before you put time into it.

When you send a pull request:

- Keep it focused on one change.
- Run `npx tsc --noEmit` and `npm run build`; both should finish without errors.
- Add any new interface text to both the English and the Indonesian dictionaries.
- If you add a dependency, run `npm run licenses`.

## Support the project

Stanza is free and will stay free. If it helps your writing and you would like to chip in, it is completely optional, and thank you!

**From anywhere:** donate on Ko-fi with a card or PayPal.

[![Support Stanza on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/varreladitya)

**In Indonesia:** scan this QRIS with any e-wallet or banking app (GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, BNI, BRI and others).

<p align="center">
  <img src="src/img/qris.png" alt="QRIS for donations to Stanza" width="280">
</p>

Donations currently go to the developer's personal account, as Terra Interactive does not have its own account yet.

Prefer not to donate? Starring the repository, reporting bugs and telling other writers about Stanza help just as much.

## Credits

Built with [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com), [Tauri](https://tauri.app) and [PDF.js](https://mozilla.github.io/pdf.js/).

Several UI elements are adapted from [Uiverse.io](https://uiverse.io) (MIT licensed), by Smit-Prajapati, mobinkakei, Galahhad, JustCode14, TamaniPhiri, alexruix and Amine-maker.

The fonts Courier Prime, Inter, Space Grotesk and Caveat are licensed under the SIL Open Font License and bundled through [Fontsource](https://fontsource.org).

The full list of third-party licenses is in the app under **Help → About Stanza**, and in [`public/licenses.txt`](public/licenses.txt).

## License

Stanza is released under the [MIT License](LICENSE).

© 2026 Terra Interactive
