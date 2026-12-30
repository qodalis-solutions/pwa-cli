<div align="center">

<img src="fastlane/metadata/android/en-US/images/icon.png" width="112" alt="Qodalis CLI icon">

# Qodalis CLI for phones

The Qodalis CLI terminal as an installable PWA and an Android app: commands, a file system, an editor and games
that run on the device, with no online account and only anonymous usage statistics (Android, `analytics off` stops them).

[![CI](https://github.com/qodalis-solutions/pwa-cli/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/qodalis-solutions/pwa-cli/actions/workflows/ci.yml)
[![Release](https://github.com/qodalis-solutions/pwa-cli/actions/workflows/release.yml/badge.svg)](https://github.com/qodalis-solutions/pwa-cli/actions/workflows/release.yml)
[![Version](https://img.shields.io/github/package-json/v/qodalis-solutions/pwa-cli/main?label=version)](package.json)
[![Google Play](https://img.shields.io/badge/Google_Play-com.qodalis.cli-3DDC84?logo=googleplay&logoColor=white)](https://play.google.com/store/apps/details?id=com.qodalis.cli)
![Android](https://img.shields.io/badge/Android-7.0%2B-3DDC84?logo=android&logoColor=white)

[Google Play](https://play.google.com/store/apps/details?id=com.qodalis.cli) ·
[Open in the browser](https://qodalis-solutions.github.io/pwa-cli/) ·
[Docs](https://cli.qodalis.com/docs) ·
[Privacy](https://cli.qodalis.com/privacy/)

<img src="public/screenshots/phone-2.png" width="200" alt="Everyday tools: strings, Base64, hashes, GUIDs, passwords, QR codes">&nbsp;
<img src="public/screenshots/phone-4.png" width="200" alt="Files and the nano editor">&nbsp;
<img src="public/screenshots/phone-5.png" width="200" alt="Charts and Markdown">&nbsp;
<img src="public/screenshots/phone-3.png" width="200" alt="2048 in the terminal">

</div>

## What it is

A thin mobile shell around the [Qodalis CLI](https://cli.qodalis.com) engine. It consumes the published `@qodalis/*`
npm packages, not a local web-cli build, so engine fixes reach the app after a web-cli npm release and a dependency
bump here.

| Repository | Role |
| --- | --- |
| [web-cli](https://github.com/qodalis-solutions/web-cli) | The terminal engine, its Angular/React/Vue wrappers and the plugins bundled here |
| [server-node](https://github.com/qodalis-solutions/server-node), [server-dotnet](https://github.com/qodalis-solutions/server-dotnet), [server-python](https://github.com/qodalis-solutions/server-python) | Optional servers for remote commands; this app does not need one |
| [qodalis-console](https://github.com/qodalis-solutions/qodalis-console) | Qodalis Console: the web interface of the servers |
| [cli-games](https://github.com/qodalis-solutions/cli-games) | The game plugins |
| [mcp-cli](https://github.com/qodalis-solutions/mcp-cli) | Connects Claude Code to a server |
| **pwa-cli** | This repository |

## Platforms

One Angular codebase, wrapped per platform with [Capacitor](https://capacitorjs.com).

| Platform | Status | Ships through | Code |
| --- | --- | --- | --- |
| Web (PWA) | Live | GitHub Pages, installable from the browser | `src/` |
| Android | Live | Google Play (`com.qodalis.cli`, target SDK 36) | `android/` |
| iOS | In development: builds and runs in the simulator, not on the App Store yet | App Store / TestFlight (planned) | `ios/` |
| Desktop | Planned | Electron | `electron/` |

Platform code stays in its own folder, npm scripts are prefixed by platform (`android:*`, `ios:*`, later
`electron:*`), and each platform gets its own tester and production jobs in CI. Per-platform behaviour in the app goes
through [`src/app/native/native-shell.ts`](src/app/native/native-shell.ts).

## What is inside

The CLI engine with every plugin that runs on the device; none needs a server. The list is in
[`src/app/cli-modules.ts`](src/app/cli-modules.ts).

| Area | Commands |
| --- | --- |
| Developer tools | `guid`, `hash`, `base64`, `jwt`, `regex`, `json`, string tools, password generator (`csv`, `cron` and `text-to-image` with `pkg add`) |
| File system | `ls`, `cd`, `cat`, `grep`, `sed`, `awk`, `find`, `tree`, pipes, aliases and the `nano` editor; files persist on the device |
| Network | `curl`, `wget`, `speed-test`: the only commands that go online, and only to the URLs you give |
| Productivity | To-do list, stopwatch, QR codes, Markdown, charts |
| Users | First launch creates your account and keeps you signed in; `whoami`, `adduser`, `su`, `passwd`, `login`/`logout`, groups and permissions |
| Phone | `device`, `battery`, `network`, `share` (text or piped output, to any app), `vibrate`, `toast` |
| Games | 2048, Tetris, Snake, Minesweeper, Sudoku, Wordle; play by touch (pads, swipes, taps) or keyboard |
| Languages | English plus 10 translations; starts in the device language when one matches |
| More packages | `pkg browse` lists the published plugins, `pkg add <name>` installs one from the npm CDNs (unpkg, jsDelivr) and keeps it across launches, `pkg remove` drops it. Games that are not bundled come this way |

The users plugin is included: the first launch asks for the owner's account (user name, email, password) and signs it
in; later launches restore the session. Accounts stay on the device.

## Made for touch screens

| Feature | Details |
| --- | --- |
| Introduction | On the first launch, seven slides (swipe, dots, Next, arrow keys) show what the app can do before the terminal; each slide shows a screenshot of the real app (`npm run intro-images`) and its "Try it" runs that command. `intro` opens it again. Translated into the CLI's languages; the Android consent message and banner wait until it closes (`src/app/intro/`) |
| Extra keys | Two rows: Esc, Tab, Ctrl+C, Home, End, Del, arrows and `/ \| -`, sent as real key presses (`src/app/extra-keys/`). CTRL is sticky: tap it, then a key (also on the keyboard: Ctrl+A/E/U/K/W/L); double-tap locks it. Held arrows and Del repeat |
| Command keys | Full-screen commands declare the keys they read (`controls` in `@qodalis/cli-core`), shown in place of the extra keys (`src/app/command-keys/`). Games get big buttons, swipes send arrows and a tap rotates (Tetris) or reveals (Minesweeper), and the on-screen keyboard closes while a hardware keyboard keeps working. `nano` (Save, Exit, Find, Cut, Paste, PgUp/PgDn), Wordle and other text commands keep the keyboard with a compact row |
| Keyboard-aware layout | The terminal stays above the on-screen keyboard (`src/app/viewport.ts`); on iOS the web view itself shrinks above it, with no accessory bar (`@capacitor/keyboard`) |
| No autocorrect | Android: `android.captureInput` in `capacitor.config.ts` makes keyboards send plain keys. iOS: `disableTextAssist` in `native-shell.ts` turns off autocorrect, capitalisation, smart punctuation and predictions on the terminal's input. Commands arrive exactly as typed |
| Edge to edge | Respects notches, the Dynamic Island, the home indicator and the navigation bar; the system bars follow the terminal theme (iOS is always dark) |
| Back button (Android; iOS has none) | Closes the keyboard; in a game or prompt presses Escape; otherwise (or pressed twice) backgrounds the app with the session kept |
| Installed copy | The PWA is cached by a service worker; the Android and iOS apps ship everything inside |

## Development

Requires Node.js `^22.22.3`, `^24.15.0` or `>=26` (see `engines`).

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm start` | Dev server on http://localhost:4310 |
| `npm run build` | Production build into `dist/pwa-cli/browser` |
| `npm run serve:dist` | Serve the production build, service worker on, at http://localhost:8080 |
| `npm test` | Playwright against the production build (run `npm run build` first) |
| `npm run intro-images` | Screenshot the real app running each introduction slide's command into `public/intro/` (after a build) |

Playwright runs on an emulated Pixel 7 and on desktop Chrome: boot, plugin commands, file persistence, the extra keys,
the layout with the keyboard open, the web manifest, offline use and the privacy page. Install the browser once with
`npx playwright install chromium`.

### Android

Needs JDK 21 (or 17) and the Android SDK. `scripts/gradlew.sh` picks a supported JDK even when a newer one is the
default.

| Command | What it does |
| --- | --- |
| `npm run android:apk` | Build, `cap sync`, debug APK |
| `npm run android:bundle` | Build, `cap sync`, signed release bundle with real ads (upload key from the git-ignored `android/keystore.properties`) |
| `npm run cap:sync:play-internal` | Build like the Play internal-testing bundle (test ads, version tagged `internal`) and `cap sync` |
| `npm run android:open` | Open the project in Android Studio |
| `npm run cap:sync` | Build and copy the web app into `android/` |

### iOS

Needs macOS with Xcode (27.3 was used) and an iOS simulator runtime (`xcodebuild -downloadPlatform iOS`). The project
uses **Swift Package Manager**, not CocoaPods: every Capacitor plugin in the app ships a `Package.swift`, so there is
nothing else to install. No Apple account is needed to run in the simulator.

Trackpad and mouse-wheel scrolling (iPad with a pointer, the app on a Mac as "Designed for iPad") sends neither touch nor
`wheel` events to the web view, because the page never scrolls. `TerminalViewController.swift` catches it with a pan
recognizer for scroll input only and dispatches the window event `nativescroll` (`dy` in points, positive towards older
output); `src/app/touch-scroll.ts` scrolls the terminal with it.

| Command | What it does |
| --- | --- |
| `npm run ios:sim` | Build, `cap sync`, build for the simulator without signing, install and launch on the booted (or first available) iPhone simulator |
| `npm run ios:sync` | Build and copy the web app into `ios/`; also writes `package.json`'s version into the Xcode project (`scripts/ios-version.mjs`: `1.2.3` is build `10203`, or `IOS_BUILD_NUMBER`) |
| `npm run ios:open` | Open the project in Xcode |
| `npm run cap:sync:appstore` | Build like the App Store bundle (the real iOS ad units, once they exist) and `cap sync ios` |
| `npm run cap:sync:appstore-internal` | Build like the TestFlight bundle (test ads, version tagged `internal`) and `cap sync ios` |

Still placeholders, until the Apple, AdMob and Firebase accounts are set up (details in [APP_STORE.md](APP_STORE.md)):

- **Signing**: none; builds use `CODE_SIGNING_ALLOWED=NO`. No team, certificates or provisioning profiles.
- **Ads**: Google's sample app ID (`GADApplicationIdentifier` in `ios/App/App/Info.plist`) and Google's public iOS test ad
  units (`src/app/ad-units.appstore.ts`), so the simulator and TestFlight show test ads only.
- **Analytics**: without `ios/App/App/GoogleService-Info.plist` Firebase is never started and every analytics call does
  nothing; add the file from the Firebase console and rebuild.
- **Releases**: `develop` uploads to TestFlight and `main` submits to the App Store from CI (`ios-testers` in `ci.yml`, `ios-production` in `release.yml`), see [APP_STORE.md](APP_STORE.md). The iOS jobs run on `macos-latest` unless the repository variable `IOS_RUNNER` names another runner (a self-hosted Mac).

## Releases

```mermaid
flowchart LR
  F[feature/*] -- PR --> D[develop]
  D -- CI: signed build, test ads --> T[Play internal testing]
  D -- PR --> M[main]
  M -- CI: rebuild with real ads --> P[Play production]
  M -- CI --> W[PWA on GitHub Pages]
```

| Event | CI job | Result |
| --- | --- | --- |
| Pull request into `develop` or `main` | `ci.yml` | Build, Playwright tests, Android debug APK |
| Merge into `develop` | `ci.yml` | Build, Playwright tests, signed bundle rolled out to Play internal testers and an iOS build uploaded to TestFlight: Google's test ads, version tagged `· internal` |
| Merge into `main` | `release.yml` | Publishes the PWA, rebuilds the version testers had with the real ads and uploads it to production under a new versionCode; the iOS build is submitted for App Review (skipped when that version is already submitted or live) |

To release:

1. Bump `version` in `package.json`.
2. Add release notes in `fastlane/metadata/android/en-US/changelogs/<derived>.txt` (`1.2.3` becomes `10203.txt`). CI
   picks the next free versionCode from Play, so several builds of one version can reach testers.
3. Merge into `develop`, test the internal build, then merge `develop` into `main`. The repository variable
   `PLAY_PRODUCTION_ROLLOUT` (for example `0.2`) stages the production rollout.

Secrets, Play Console answers, testers and API notes are in [PLAY_STORE.md](PLAY_STORE.md).

Google Play from the command line with [fastlane](https://fastlane.tools) (`bundle install` once):

| Command | What it does |
| --- | --- |
| `bundle exec fastlane status` | Versions on each track and the next versionCode |
| `bundle exec fastlane internal` | Build the signed bundle with test ads and upload it to internal testing |
| `bundle exec fastlane rollout` | Roll out a draft release on a track to its testers |
| `bundle exec fastlane production` | Rebuild `package.json`'s version (once testers have it) with real ads and upload it to production (`rollout:0.2` for a staged rollout) |
| `bundle exec fastlane listing` | Upload the listing text in every language, icon, feature graphic and screenshots (`validate:true` for a dry run, `images_only:true` for images only) |

`npm run play:status`, `play:internal`, `play:promote` and `play:listing` call the matching lanes.

## Store assets

| Command | What it does |
| --- | --- |
| `npm run assets` | Every icon and splash screen from the SVGs in `resources/`, for the PWA, Android and iOS (App Store icon without alpha) |
| `npm run screenshots` | 8 phone, 8 7-inch and 8 10-inch tablet screenshots and the feature graphic into `fastlane/metadata`, the phone ones also into `public/screenshots` (needs a production build and the network, for `pkg browse`) |

Listing text lives in [`fastlane/metadata/android`](fastlane/metadata/android), one folder per Play locale: en-US,
de-DE, es-ES, es-419, fr-FR, it-IT, ja-JP, ko-KR, pl-PL, pt-BR, pt-PT, ro, ru-RU, tr-TR, uk, zh-CN and zh-TW (title at
most 30 characters, short description 80, full description 4000; command names stay in English). Images and release
notes are in en-US only; the other languages show the English images. The privacy
policy is served at https://cli.qodalis.com/privacy/ (source in web-cli, `apps/docs/src/static/privacy`);
[`public/privacy.html`](public/privacy.html) is the copy shipped with the app and shown by the `privacy` command. Keep
the two in sync.

## Built with

[Angular 22](https://angular.dev), [`@qodalis/angular-cli`](https://www.npmjs.com/package/@qodalis/angular-cli),
[xterm.js](https://xtermjs.org), [Capacitor 8](https://capacitorjs.com), [Playwright](https://playwright.dev) and
[fastlane](https://fastlane.tools).
