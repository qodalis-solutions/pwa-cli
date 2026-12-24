# App Store notes (iOS)

Working notes for the App Store and TestFlight releases (CI: see Releases and CI). Android's counterpart is [PLAY_STORE.md](PLAY_STORE.md).

## What exists

- `ios/`: the Capacitor iOS project (`ios/App/App.xcodeproj`, Swift Package Manager through `ios/App/CapApp-SPM`).
  Bundle ID `com.qodalis.cli`, deployment target iOS 15, iPhone and iPad.
- Version: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` are written from `package.json` by
  `scripts/ios-version.mjs` (run by every `ios:sync` and `cap:sync:appstore*`). The build number is derived like
  Android's versionCode (`1.2.3` becomes `10203`); CI should pass `IOS_BUILD_NUMBER` (App Store Connect wants a higher
  number for every upload of a version).
- Angular configurations: `appstore` (swaps in `src/app/ad-units.appstore.ts`) and `appstore-internal` (version tagged
  `internal`, test ads), like `play` and `play-internal`.
- `PrivacyInfo.xcprivacy`: tracking on (AdMob, after App Tracking Transparency). The collected data types are copied from
  the Google Mobile Ads SDK's own manifest and Google's data disclosure (device ID, advertising data, coarse location,
  product interaction, performance, crash and other diagnostic data). The app's own code collects nothing and uses no
  required-reason API; the SDKs' manifests declare theirs. Keep it in step with the answers below.
- `Info.plist`: `ITSAppUsesNonExemptEncryption` false (the app only uses HTTPS and the OS crypto), `UIUserInterfaceStyle`
  Dark (the terminal is dark; keeps the status bar text light), `NSUserTrackingUsageDescription`, `SKAdNetworkItems`.
  No camera, microphone, photo, location or contacts usage strings: the app does not use those permissions.

## Needs a value from an account

| What | Where | Source |
| --- | --- | --- |
| Apple Developer team and signing | Xcode target "App" (Signing & Capabilities), later CI | Apple Developer account |
| App record, SKU, category | App Store Connect | Apple |
| iOS AdMob app ID | `GADApplicationIdentifier` in `ios/App/App/Info.plist` (now Google's sample `ca-app-pub-3940256099942544~1458002511`) | AdMob: add an iOS app |
| iOS banner and interstitial units | `src/app/ad-units.appstore.ts` (now Google's test units, `live: false`) | AdMob |
| `GoogleService-Info.plist` | `ios/App/App/` (a build phase copies it into the app when it exists; Firebase is not started without it) | Firebase: add an iOS app with bundle ID `com.qodalis.cli` |
| SKAdNetwork list | `SKAdNetworkItems` in `Info.plist`: the 50 ids of https://developers.google.com/admob/ios/3p-skadnetworks (page dated 30 January 2026); refresh before each release | Google |
| Privacy policy | `public/privacy.html` covers iOS (24 December 2026); keep web-cli `apps/docs/src/static/privacy` in sync | us |
| Listing text, screenshots (6.9" and 13" iPad), review notes | done, see Listing below (`fastlane/metadata/ios`, `fastlane/screenshots/ios`); contact name, phone and email for App Review are still to fill | us |

## Privacy answers (App Store Connect)

Published on 2026-12-24, matching the Play *Data safety* form (PLAY_STORE.md): Device ID (linked, used to track), Coarse
Location, Product Interaction and Advertising Data (linked), Crash Data, Performance Data and Other Diagnostic Data (not
linked), for third-party advertising and analytics.

- Data used to track you: device ID (the advertising identifier, third-party advertising). The tracking prompt comes
  after Google's consent message (UMP) and before the first ad request.
- Data collected by the Google Mobile Ads SDK, as declared in its own manifest (`GoogleMobileAds.framework`) and in
  Google's disclosure (https://developers.google.com/admob/ios/privacy/data-disclosure): coarse location (derived from
  the IP address), advertising data, product interaction, performance data, crash data and other diagnostic data, for
  third-party advertising and analytics. Answer these in App Store Connect the way the manifest marks them.
- Firebase Analytics (only with `GoogleService-Info.plist`): app-instance ID (device ID), product interaction (command
  names) and coarse location derived from the masked IP address, for analytics (source: Google's Analytics data
  collection article, https://support.google.com/analytics/answer/11582702). With the default Swift trait it may also
  use the IDFA when tracking is allowed.
- Nothing else: no account, contacts, precise location, user content or diagnostics of our own. The app has no crash
  reporter; crash and diagnostic data come only from Google's ad SDK.
- Tracking in the manifest: `NSPrivacyTracking` and `NSPrivacyTrackingDomains` are left out, as in the Google Mobile Ads
  SDK's own manifest. Apple rejects "tracking true" with an empty domain list (ITMS-91064, build 10301), and Google
  documents no tracking domains; listing guessed ones would make iOS block them when tracking is refused. Tracking is
  declared on the Device ID data type.

## Behaviour worth knowing for review

- The app is a terminal: it runs commands from a fixed bundle of plugins on the device; `pkg add` downloads further
  plugins (JavaScript) from npm CDNs at the user's request. Guideline 2.5.2 forbids apps that download executable code
  that changes the app's features; plugins added this way are the likely question, so be ready to explain it or turn
  `pkg add` off on iOS.
- Ads: a banner after one minute and a full-screen ad between commands, with the same timing rules as Android
  (`src/app/ads.ts`).

## Listing

Everything is in the repo, in fastlane `deliver` layout:

- Texts: `fastlane/metadata/ios/<locale>/` (`name`, `subtitle`, `description`, `keywords`, `promotional_text`,
  `release_notes`, `support_url`, `marketing_url`, `privacy_url`) for 16 locales (en-US, de-DE, es-ES, fr-FR, it, ja, ko,
  pl, pt-BR, pt-PT, ro, ru, tr, uk, zh-Hans, zh-Hant), adapted from the Play listing: no Android wording, no "coming soon"
  games, no prices. Limits: name and subtitle 30, keywords 100, promotional text 170, description 4000 characters.
  Non-localized: `copyright.txt`, `primary_category.txt` (DEVELOPER_TOOLS), `secondary_category.txt` (UTILITIES).
- App Review: `fastlane/metadata/ios/review_information/notes.txt` (from the draft below). The contact first and last
  name, phone and email files are left out: a person adds them (`first_name.txt`, `last_name.txt`, `phone_number.txt`,
  `email_address.txt`).
- Screenshots: `fastlane/screenshots/ios/en-US/` (`iphone69-1..7.png` 1320x2868, `ipad13-1..7.png` 2064x2752), English
  only. `npm run build && npm run screenshots:ios` regenerates them from the production web build (needs the network:
  `pkg browse` reads the plugin store); it is `e2e/store.screenshots.ts` with `STORE_PLATFORM=ios`. The PNGs have no alpha
  channel, as App Store Connect requires. iPad shots are included because the project targets iPhone and iPad.
- Upload (a person, with the App Store Connect API key; the `ios production` lane does not upload them):
  `fastlane deliver --metadata_path fastlane/metadata/ios --screenshots_path fastlane/screenshots/ios --skip_binary_upload --force`
  (deliver does not submit for review unless `--submit_for_review` is passed; do not pass it).

## Releases and CI

| Event | Job | Result |
| --- | --- | --- |
| Merge into `develop` | `ios-testers` in `ci.yml` | Builds with `cap:sync:appstore-internal` (test ads, version tagged `internal`) and uploads to TestFlight; internal testers get it automatically |
| Merge into `main` | `ios-production` in `release.yml` | Builds with `cap:sync:appstore` (real ad units), uploads, waits for processing, attaches the build to the version, sets the release type to "after approval" and submits for App Review |

Pull requests run no iOS job (macOS minutes); the simulator build is `npm run ios:sim`. Both jobs run on `macos-latest` with
the newest stable Xcode (`maxim-lobanov/setup-xcode`), or on the runner named by the repository variable `IOS_RUNNER`
(e.g. a self-hosted Mac). They share the concurrency group `app-store-upload` and never cancel a running upload.

- **Self-hosted Mac** (`IOS_RUNNER`): the Xcode and Ruby setup steps run only on GitHub-hosted runners, so the Mac needs
  Xcode 27 or newer selected (`xcode-select`) and Ruby 3.2+ with Bundler (the job runs `bundle install` into
  `vendor/bundle`); Node comes from the setup-node step. The runner's user must be able to create keychains.
  `scripts/ios-signing.sh remove` deletes only the profile files `install` wrote and the temporary keychain, and restores
  the keychain search list, so it is safe on a Mac that is somebody's own machine. This repository is public: use a
  self-hosted runner only while fork pull-request workflows require approval.

- **Build numbers**: the larger of the derived number (`1.3.0` becomes `10300`) and the latest TestFlight build of that
  version plus one, so every upload is accepted and a production build always follows the internal ones.
- **Skips**: `fastlane ios production` exits 0 without building when `package.json`'s version exists on the App Store in any
  state other than editable (`PREPARE_FOR_SUBMISSION`, `READY_FOR_REVIEW`, `DEVELOPER_REJECTED`, `REJECTED`,
  `METADATA_REJECTED`, `INVALID_BINARY`): waiting for review, in review, pending release, live, replaced and so on. A
  rejected version is built and submitted again. `fastlane ios internal` skips when the version is live or gone, because
  Apple takes no more builds for it. A rerun after an interrupted run reuses the open review submission.
- **Submission**: through the App Store Connect API (create or reuse the `READY_FOR_REVIEW` review submission, add the
  version, submit), without `deliver`. The version is created when missing. Listing text and screenshots are not uploaded;
  only empty "What's New" texts of the version are filled from `fastlane/metadata/ios/<locale>/release_notes.txt`.
  Export compliance comes from `ITSAppUsesNonExemptEncryption` in `Info.plist`; the advertising identifier (AdMob) is
  declared in the App Privacy answers and `PrivacyInfo.xcprivacy`, which the API does not ask again at submission.
- **Signing**: manual, with the Apple Distribution certificate and the profile `com.qodalis.cli AppStore` (team
  `DU85NVSPY3`; cloud signing does not work with the API key's App Manager role). The lanes switch the `App` target to
  manual signing for the archive and put `project.pbxproj` back afterwards, so development keeps automatic signing.
  `scripts/ios-signing.sh` installs the certificate into a temporary keychain and the profile into both Xcode profile
  folders; a final `if: always()` step removes them.

Repository secrets (Settings, Secrets and variables, Actions); never print them:

| Secret | Value |
| --- | --- |
| `APP_STORE_CONNECT_KEY_ID` | Key ID of the App Store Connect API key |
| `APP_STORE_CONNECT_ISSUER_ID` | Issuer ID of the account |
| `APP_STORE_CONNECT_KEY_P8` | The `.p8` file, base64 (`base64 -i AuthKey_XXXX.p8`) |
| `IOS_DIST_CERT_P12` | The Apple Distribution certificate with its private key, as `.p12`, base64 |
| `IOS_DIST_CERT_PASSWORD` | The `.p12` password (may be empty) |
| `IOS_APPSTORE_PROFILE` | The App Store provisioning profile `com.qodalis.cli AppStore`, `.mobileprovision`, base64 |

As on Android, a job fails with a clear message when a signing secret is missing. The profile expires after a year and
when the certificate is revoked: renew both and update the two secrets.

### Lanes from the command line

`bundle install` once. Keep the API key at `~/.appstoreconnect/AuthKey_<key id>.p8` (or set
`APP_STORE_CONNECT_KEY_FILE`) and export `APP_STORE_CONNECT_KEY_ID` and `APP_STORE_CONNECT_ISSUER_ID`. The build lanes
also need the certificate in the login keychain and the profile installed.

| Command | What it does |
| --- | --- |
| `bundle exec fastlane ios status` | TestFlight's latest build of this version, every App Store version with its state, the next build number |
| `bundle exec fastlane ios internal` | Build with test ads and upload to TestFlight |
| `bundle exec fastlane ios production` | Build with real ads, upload and submit for review (skips as described above). Talks to Apple: use it only on purpose |

`npm run appstore:status`, `appstore:internal` and `appstore:production` call the same lanes.

## Later

- Rename: the app name appears in the places listed in the task report; change them in one pass.

## App Review notes (draft)

Paste into App Store Connect > App Review Information > Notes.

> Qodalis CLI is a terminal. No account or sign-in is needed.
>
> The `pkg add` command: the app includes a fixed set of commands. `pkg add <name>` lets the user install additional
> commands (command plugins) on request, for example `pkg add cron`. A plugin is a JavaScript file from the public
> npm registry, fetched from the npm CDNs (unpkg, jsDelivr) and run inside the app's web view JavaScript sandbox, the same sandbox as the
> built-in commands. A plugin is ordinary JavaScript in the web view, so it can do what the built-in commands can
> do: print to the terminal, make network requests, use the web view's local storage, and call the Capacitor plugins
> the app already includes (App, Device, Haptics, Keyboard, Network, Share, Splash Screen, Toast, AdMob and Firebase
> Analytics). The app has no native code of its own that is exposed to the web view, and a plugin cannot add any or
> change the app's binary. The app loads its pages from the bundle, not from a server. The
> user starts every install by typing the command; nothing is installed automatically. `pkg browse` lists the available
> plugins and `pkg remove <name>` removes one.
>
> To try it: open the app, type `pkg add cron`, press Return, then run `cron` to see the new command. `pkg browse` lists the other plugins.
>
> Ads: a banner and an occasional full-screen ad from Google AdMob. On first launch Google's consent message may
> appear, then Apple's tracking prompt. Both can be refused and the app works the same. `privacy choices` reopens the
> consent message; `analytics off` turns usage statistics off.
