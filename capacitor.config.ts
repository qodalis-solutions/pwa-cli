import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // The Play Store package name: it can never change once published.
  appId: 'com.qodalis.cli',
  // The display name of the Android launcher and the iOS home screen is set per platform:
  // android/app/src/main/res/values/strings.xml and ios/App/App/Info.plist.
  appName: 'Qodalis CLI',
  webDir: 'dist/pwa-cli/browser',
  backgroundColor: '#000000',
  android: {
    // Left unset so Chrome DevTools can inspect debug builds only.
    allowMixedContent: false,
    // Keyboards send plain key events instead of predictive composition,
    // which xterm.js garbles ("guid new" arrived as "cuidnew" with Gboard).
    // It also keeps keyboards from learning what is typed, passwords included.
    captureInput: true,
  },
  ios: {
    // The terminal draws behind the notch and home indicator (viewport-fit=cover)
    // and reads the safe area from env(); no native content inset.
    contentInset: 'never',
    backgroundColor: '#000000',
  },
  plugins: {
    Keyboard: {
      // The web view shrinks above the keyboard (like Android's adjustResize), so the
      // extra-keys row sits directly on top of it. The dark keyboard matches the terminal.
      resize: 'native',
      style: 'DARK',
      resizeOnFullScreen: true,
    },
    SystemBars: {
      // Light icons on the black terminal; content draws edge to edge and
      // reads the --safe-area-inset-* CSS variables.
      style: 'DARK',
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      // The app hides the splash as soon as the terminal is ready; this is
      // only the upper bound.
      launchAutoHide: true,
      launchShowDuration: 3000,
      backgroundColor: '#142231',
      showSpinner: false,
    },
  },
};

export default config;
