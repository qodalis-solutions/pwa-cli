/**
 * The release channel tagged onto the app version (`device`): none in
 * production and the PWA. The Play internal-testing bundle (`play-internal`) and the
 * TestFlight one (`appstore-internal`) build with a configuration that swaps
 * in build-channel.internal.ts (angular.json), so testers can tell their build from the store one.
 */
export const BUILD_CHANNEL: string = '';
