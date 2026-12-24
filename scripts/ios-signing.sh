#!/usr/bin/env bash
# Signing for iOS builds on a CI runner: `install` puts the distribution certificate into a temporary keychain and
# the App Store provisioning profile where Xcode looks for it; `remove` undoes exactly that. It touches nothing else,
# so it is also safe on a self-hosted Mac that is somebody's own machine: `install` remembers the keychain search
# list and the profile files it wrote (in a state file under $RUNNER_TEMP), `remove` deletes only those and the
# temporary keychain and puts the search list back. A profile that was already installed is left alone.
# Values come from the environment (GitHub secrets, never printed): IOS_DIST_CERT_P12 and IOS_APPSTORE_PROFILE
# (both base64), and IOS_DIST_CERT_PASSWORD (may be empty).
set -euo pipefail
TMP="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
KEYCHAIN="$TMP/ios-signing.keychain-db"
STATE="$TMP/ios-signing.state"
PROFILES=("$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles")

case "${1:-}" in
  install)
    if [[ -z "${IOS_DIST_CERT_P12:-}" || -z "${IOS_APPSTORE_PROFILE:-}" ]]; then
      echo "::error::IOS_DIST_CERT_P12 and IOS_APPSTORE_PROFILE must be set; see APP_STORE.md"
      exit 1
    fi
    if [[ -e "$STATE" ]]; then
      echo "::error::$STATE exists: a previous run did not clean up; run '$0 remove' first"
      exit 1
    fi
    # Remember what to undo before changing anything: the search list, then each file written.
    : > "$STATE"
    security list-keychains -d user | tr -d '"' | sed 's/^ *//' | while IFS= read -r line; do
      [[ -n "$line" ]] && echo "keychain	$line" >> "$STATE"
    done
    echo "temp	$KEYCHAIN" >> "$STATE"
    password="$(openssl rand -hex 24)"
    echo "::add-mask::$password"
    security create-keychain -p "$password" "$KEYCHAIN"
    # Keep it unlocked for the whole build (6 hours).
    security set-keychain-settings -lut 21600 "$KEYCHAIN"
    security unlock-keychain -p "$password" "$KEYCHAIN"
    echo "$IOS_DIST_CERT_P12" | base64 --decode > "$TMP/dist.p12"
    security import "$TMP/dist.p12" -P "${IOS_DIST_CERT_PASSWORD:-}" -A -t cert -f pkcs12 -k "$KEYCHAIN"
    rm -f "$TMP/dist.p12"
    # Lets codesign use the key without a prompt.
    security set-key-partition-list -S apple-tool:,apple: -k "$password" "$KEYCHAIN" > /dev/null
    # Search list: the temporary keychain first, then the ones that were there.
    existing=()
    while IFS=$'\t' read -r kind path; do
      [[ "$kind" == keychain ]] && existing+=("$path")
    done < "$STATE"
    security list-keychains -d user -s "$KEYCHAIN" ${existing[@]+"${existing[@]}"}
    security find-identity -v -p codesigning "$KEYCHAIN" | grep -q "Apple Distribution" \
      || { echo "::error::The certificate in IOS_DIST_CERT_P12 is not an Apple Distribution identity"; exit 1; }
    # The file name is the profile's UUID.
    echo "$IOS_APPSTORE_PROFILE" | base64 --decode > "$TMP/app.mobileprovision"
    security cms -D -i "$TMP/app.mobileprovision" > "$TMP/app.plist"
    uuid="$(/usr/libexec/PlistBuddy -c 'Print UUID' "$TMP/app.plist")"
    for dir in "${PROFILES[@]}"; do
      mkdir -p "$dir"
      target="$dir/$uuid.mobileprovision"
      if [[ -e "$target" ]]; then continue; fi
      cp "$TMP/app.mobileprovision" "$target"
      echo "profile	$target" >> "$STATE"
    done
    rm -f "$TMP/app.mobileprovision" "$TMP/app.plist"
    echo "Installed the distribution certificate and profile $uuid"
    ;;
  remove)
    [[ -e "$STATE" ]] || { security delete-keychain "$KEYCHAIN" 2> /dev/null || true; exit 0; }
    restore=()
    while IFS=$'\t' read -r kind path; do
      case "$kind" in
        keychain) [[ -e "$path" ]] && restore+=("$path") ;;
        profile) rm -f "$path" ;;
      esac
    done < "$STATE"
    if [[ ${#restore[@]} -gt 0 ]]; then
      security list-keychains -d user -s "${restore[@]}"
    fi
    security delete-keychain "$KEYCHAIN" 2> /dev/null || true
    rm -f "$STATE" "$TMP/dist.p12" "$TMP/app.mobileprovision" "$TMP/app.plist"
    ;;
  *)
    echo "usage: $0 install|remove" >&2
    exit 2
    ;;
esac
