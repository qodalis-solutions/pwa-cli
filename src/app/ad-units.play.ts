import { GOOGLE_TEST_AD_UNITS } from './google-test-ad-units';

/** The real Android ad units, only in the bundle uploaded to Play production (see ad-units.ts). */
export const AD_UNITS = {
  android: {
    live: true,
    banner: 'ca-app-pub-5597997223302010/5044408612',
    interstitial: 'ca-app-pub-5597997223302010/1483517686',
  },
  // The Play bundle never runs on iOS.
  ios: GOOGLE_TEST_AD_UNITS.ios,
};
