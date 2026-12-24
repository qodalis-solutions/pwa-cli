#!/usr/bin/env bash
# Builds the iOS app for the simulator (no signing), installs it and launches it.
# Uses the iPhone simulator that is already booted, else the first available iPhone.
# Run `npm run ios:sync` first (`npm run ios:sim` does both). Needs Xcode.
set -euo pipefail
cd "$(dirname "$0")/.."

BUNDLE_ID=com.qodalis.cli
DERIVED=ios/DerivedData

udid=$(xcrun simctl list devices booted -j | node -e '
  const d = JSON.parse(require("fs").readFileSync(0, "utf8")).devices;
  const phone = Object.values(d).flat().find((x) => /iPhone/.test(x.name));
  if (phone) console.log(phone.udid);')
if [ -z "$udid" ]; then
  udid=$(xcrun simctl list devices available -j | node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8")).devices;
    const phone = Object.values(d).flat().find((x) => /iPhone/.test(x.name));
    if (phone) console.log(phone.udid);')
fi
if [ -z "$udid" ]; then
  echo "No iPhone simulator found. Install an iOS runtime (xcodebuild -downloadPlatform iOS) and create one in Xcode." >&2
  exit 1
fi

xcrun simctl boot "$udid" 2>/dev/null || true
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination "id=$udid" -derivedDataPath "$DERIVED" CODE_SIGNING_ALLOWED=NO build
xcrun simctl install "$udid" "$DERIVED/Build/Products/Debug-iphonesimulator/App.app"
xcrun simctl launch "$udid" "$BUNDLE_ID"
open -a Simulator
