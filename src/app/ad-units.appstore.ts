import { GOOGLE_TEST_AD_UNITS } from './google-test-ad-units';

/** The real iOS ad units, only in the bundle uploaded to the App Store (see ad-units.ts). */
export const AD_UNITS = {
  // The App Store build never runs on Android.
  android: GOOGLE_TEST_AD_UNITS.android,
  ios: {
    live: true,
    banner: 'ca-app-pub-5597997223302010/7852122471',
    interstitial: 'ca-app-pub-5597997223302010/6806954916',
  },
};
