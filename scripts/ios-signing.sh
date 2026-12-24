#!/usr/bin/env bash
# Signing for iOS builds on a CI runner: `install` puts the distribution certificate into a temporary keychain and
# the App Store provisioning profile where Xcode looks for it; `remove` deletes both again. Values come from the
# environment (GitHub secrets, never printed): IOS_DIST_CERT_P12 and IOS_APPSTORE_PROFILE (both base64), and
# IOS_DIST_CERT_PASSWORD (may be empty).
set -euo pipefail
KEYCHAIN="${RUNNER_TEMP:-/tmp}/ios-signing.keychain-db"
PROFILES=("$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles")

case "${1:-}" in
  install)
    if [[ -z "${IOS_DIST_CERT_P12:-}" || -z "${IOS_APPSTORE_PROFILE:-}" ]]; then
      echo "::error::IOS_DIST_CERT_P12 and IOS_APPSTORE_PROFILE must be set; see APP_STORE.md"
      exit 1
    fi
    password="$(openssl rand -hex 24)"
    echo "::add-mask::$password"
    security create-keychain -p "$password" "$KEYCHAIN"
    # Keep it unlocked for the whole build (6 hours).
    security set-keychain-settings -lut 21600 "$KEYCHAIN"
    security unlock-keychain -p "$password" "$KEYCHAIN"
    echo "$IOS_DIST_CERT_P12" | base64 --decode > "${RUNNER_TEMP:-/tmp}/dist.p12"
    security import "${RUNNER_TEMP:-/tmp}/dist.p12" -P "${IOS_DIST_CERT_PASSWORD:-}" -A -t cert -f pkcs12 -k "$KEYCHAIN"
    rm -f "${RUNNER_TEMP:-/tmp}/dist.p12"
    # Lets codesign use the key without a prompt.
    security set-key-partition-list -S apple-tool:,apple: -k "$password" "$KEYCHAIN" > /dev/null
    # Search list: the temporary keychain first, then the ones that were there.
    # shellcheck disable=SC2046
    security list-keychains -d user -s "$KEYCHAIN" $(security list-keychains -d user | tr -d '"')
    security find-identity -v -p codesigning "$KEYCHAIN" | grep -q "Apple Distribution" \
      || { echo "::error::The certificate in IOS_DIST_CERT_P12 is not an Apple Distribution identity"; exit 1; }
    # The file name is the profile's UUID.
    echo "$IOS_APPSTORE_PROFILE" | base64 --decode > "${RUNNER_TEMP:-/tmp}/app.mobileprovision"
    security cms -D -i "${RUNNER_TEMP:-/tmp}/app.mobileprovision" > "${RUNNER_TEMP:-/tmp}/app.plist"
    uuid="$(/usr/libexec/PlistBuddy -c 'Print UUID' "${RUNNER_TEMP:-/tmp}/app.plist")"
    for dir in "${PROFILES[@]}"; do
      mkdir -p "$dir"
      cp "${RUNNER_TEMP:-/tmp}/app.mobileprovision" "$dir/$uuid.mobileprovision"
    done
    rm -f "${RUNNER_TEMP:-/tmp}/app.mobileprovision" "${RUNNER_TEMP:-/tmp}/app.plist"
    echo "Installed the distribution certificate and profile $uuid"
    ;;
  remove)
    security delete-keychain "$KEYCHAIN" 2> /dev/null || true
    # Only on a CI runner: a developer's Mac keeps its own profiles in these folders.
    if [[ -n "${CI:-}" ]]; then
      for dir in "${PROFILES[@]}"; do rm -f "$dir"/*.mobileprovision; done
    fi
    ;;
  *)
    echo "usage: $0 install|remove" >&2
    exit 2
    ;;
esac
