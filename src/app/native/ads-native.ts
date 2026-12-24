import { CliProcessorsRegistry_TOKEN } from '@qodalis/cli';
import { ICliCommandProcessorRegistry, ICliExecutionContext, ICliModule } from '@qodalis/cli-core';

import { AD_UNITS } from '../ad-units';
import { Ads } from '../ads';
import { commandName } from '../analytics';
import { isMobileApp, isIos } from './native-shell';

/** The app's ads; the AdMob plugin loads only in the Android and iOS apps, the web app shows none. */
export const ads = new Ads(
  async () => (isMobileApp ? import('@capacitor-community/admob') : undefined),
  document.documentElement,
  isIos ? AD_UNITS.ios : AD_UNITS.android,
  // iOS: App Tracking Transparency, after the consent message and before any ad request.
  { trackingPrompt: isIos },
);

/** Counts the commands the user runs for the full-screen ads (registered commands only, not typos). */
export const adsModule: ICliModule = {
  apiVersion: 2,
  name: 'ads',
  async onAfterBoot(context: ICliExecutionContext): Promise<void> {
    const registry = context.services.get<ICliCommandProcessorRegistry>(CliProcessorsRegistry_TOKEN);
    if (!isMobileApp || !registry || !context.events) {
      return;
    }
    context.events.on('command:executed', ({ data }) => {
      if (commandName(data.command, registry)) {
        ads.commandRun();
      }
    });
  },
};
