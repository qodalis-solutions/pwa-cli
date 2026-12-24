import { GOOGLE_TEST_AD_UNITS } from './google-test-ad-units';

/**
 * The ads every build except the store production bundles shows: Google's
 * sample units, which serve test ads that are safe to tap. Internal-testing
 * bundles (`play-internal`, `appstore-internal`) keep it too, so testers never
 * tap a real unit. `npm run android:bundle` and the CI production build use the
 * `play` configuration, which swaps in ad-units.play.ts; the App Store build
 * uses `appstore` (ad-units.appstore.ts), see angular.json.
 */
export const AD_UNITS = GOOGLE_TEST_AD_UNITS;
