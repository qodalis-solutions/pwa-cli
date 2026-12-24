import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNative = Capacitor.isNativePlatform();

/** 'web', 'android', 'ios', and later 'electron'. */
export const platform = Capacitor.getPlatform();

export const isAndroid = platform === 'android';
export const isIos = platform === 'ios';

/** Whether this is a store app (ads, analytics and the consent flow exist there; the web app has none). */
export const isMobileApp = isAndroid || isIos;

/** The store app's platform as users read it ("the Android app"), for texts. */
export const platformLabel = isIos ? 'iOS' : isAndroid ? 'Android' : 'web';

/**
 * Per-platform integration for the native shells.
 *
 * @param onBack handles the Android back button first (e.g. leaving a game
 *               or prompt); returns false to send the app to the background.
 *               iOS has no back button.
 */
export function initNativeShell(onBack: () => boolean = () => false): void {
  if (isAndroid) {
    // Otherwise the back button sends the app to the background, keeping the session.
    App.addListener('backButton', () => {
      if (!onBack()) {
        App.minimizeApp();
      }
    });
  }
  if (isIos) {
    void initIosKeyboard();
  }
}

/**
 * iOS shows an accessory bar (arrows, Done) above the keyboard and lets the
 * page scroll when the keyboard opens. The extra-keys row must sit directly on
 * the keyboard, so the bar is hidden and scrolling is off; the web view itself
 * resizes above the keyboard (Keyboard.resize in capacitor.config.ts).
 */
async function initIosKeyboard(): Promise<void> {
  try {
    const { Keyboard } = await import('@capacitor/keyboard');
    await Keyboard.setAccessoryBarVisible({ isVisible: false });
    await Keyboard.setScroll({ isDisabled: true });
  } catch (e) {
    console.error('Keyboard setup failed', e);
  }
}

/**
 * Keeps iOS from "helping" with what is typed into the terminal: autocorrect,
 * autocapitalisation, smart quotes and dashes, spell checking, predictions and
 * password autofill. xterm.js sets some of these already; the rest is set here.
 * (The Android equivalent is `android.captureInput` in capacitor.config.ts.)
 */
export function disableTextAssist(textarea: HTMLTextAreaElement | undefined): void {
  if (!isIos || !textarea) {
    return;
  }
  textarea.setAttribute('autocorrect', 'off');
  textarea.setAttribute('autocapitalize', 'none');
  textarea.setAttribute('autocomplete', 'off');
  textarea.setAttribute('spellcheck', 'false');
  textarea.setAttribute('enterkeyhint', 'enter');
  textarea.setAttribute('data-form-type', 'other');
  textarea.setAttribute('data-lpignore', 'true');
}

/** Hides the launch splash once the terminal has drawn its first prompt. */
export function hideSplash(): void {
  if (isNative) {
    SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
  }
}
