import type { AdUnits } from './ads';

/**
 * Google's public sample ad units per platform: they serve test ads that are
 * safe to tap. Every build uses them except the store production builds.
 * https://developers.google.com/admob/android/test-ads and
 * https://developers.google.com/admob/ios/test-ads
 */
export const GOOGLE_TEST_AD_UNITS: { android: AdUnits; ios: AdUnits } = {
  android: {
    live: false,
    banner: 'ca-app-pub-3940256099942544/9214589741',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
  },
  ios: {
    live: false,
    banner: 'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
  },
};
