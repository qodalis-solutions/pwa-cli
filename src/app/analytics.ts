import { FirebaseAnalytics } from '@capacitor-firebase/analytics';
import { CliProcessorsRegistry_TOKEN } from '@qodalis/cli';
import {
  CliForegroundColor,
  CliProcessCommand,
  ICliCommandProcessor,
  ICliCommandProcessorRegistry,
  ICliExecutionContext,
  ICliModule,
  writeWrapped,
} from '@qodalis/cli-core';

import { isIos, isMobileApp } from './native/native-shell';

/**
 * Usage analytics, Android and iOS apps only (Firebase Analytics, configured by
 * android/app/google-services.json and ios/App/App/GoogleService-Info.plist,
 * which an Xcode build phase copies into the app when it exists. Without the
 * iOS file the plugin never configures Firebase and the calls below do nothing). Firebase records installs, sessions,
 * app version, device model, OS and country by itself; the app adds one
 * event per command run with the command's name, never its arguments or
 * output. Analytics does not collect the advertising ID
 * (google_analytics_adid_collection_enabled in AndroidManifest.xml); only the
 * AdMob banner uses it (ads.ts). The PWA sends nothing.
 */
export const analyticsAvailable = isMobileApp;

/** iOS cannot read Firebase's setting back (the plugin's isEnabled is Android and web only), so the choice is kept here. */
const IOS_ANALYTICS_KEY = 'qcli.analytics';

async function isAnalyticsEnabled(): Promise<boolean> {
  if (isIos) {
    try {
      return localStorage.getItem(IOS_ANALYTICS_KEY) !== 'off';
    } catch {
      return true;
    }
  }
  return (await FirebaseAnalytics.isEnabled()).enabled;
}

async function setAnalyticsEnabled(enabled: boolean): Promise<void> {
  if (isIos) {
    try {
      localStorage.setItem(IOS_ANALYTICS_KEY, enabled ? 'on' : 'off');
    } catch {
      /* the choice then lasts until the app closes */
    }
  }
  // Firebase keeps this setting across app restarts on Android.
  await FirebaseAnalytics.setEnabled({ enabled });
}

/**
 * Sends an app event (the introduction's steps). In the apps only, like
 * `command_run`; the web app sends nothing, but end-to-end tests can collect
 * the events in a `window.qodalisAnalyticsLog` array they create.
 */
export function logEvent(name: string, params: Record<string, string | number> = {}): void {
  if (analyticsAvailable) {
    FirebaseAnalytics.logEvent({ name, params }).catch(() => {});
    return;
  }
  (window as unknown as { qodalisAnalyticsLog?: unknown[] }).qodalisAnalyticsLog?.push({ name, params });
}

/**
 * The command a line runs, if it is a registered command: its first word,
 * resolved to the processor's own name (so aliases count once). Anything
 * else (a typo, text typed at the prompt by mistake) is not reported.
 */
export function commandName(line: string, registry: ICliCommandProcessorRegistry): string | undefined {
  const first = line.trim().split(/\s+/)[0];
  if (!first) return undefined;
  return registry.findProcessor(first, [])?.command;
}

/** `analytics`: whether usage analytics is on, and turning it on or off. */
export class AnalyticsCommandProcessor implements ICliCommandProcessor {
  command = 'analytics';
  description = 'Show or change whether anonymous usage analytics is sent';
  metadata = { icon: '📊', module: 'app' };
  acceptsRawInput = true;
  valueRequired = false;

  async processCommand(command: CliProcessCommand, context: ICliExecutionContext): Promise<void> {
    const { writer, view } = context;
    if (!analyticsAvailable) {
      writeWrapped(context, 'The web app sends no analytics. Usage analytics is only in the Android and iOS apps.');
      return;
    }
    const action = command.value?.trim().toLowerCase();
    if (action === 'on' || action === 'off') {
      await setAnalyticsEnabled(action === 'on');
    } else if (action) {
      await view.error(`Unknown option "${action}"`, { hint: 'Use: analytics [on|off]' });
      return;
    }
    const enabled = await isAnalyticsEnabled();
    const state = enabled
      ? writer.wrapInColor('on', CliForegroundColor.Green)
      : writer.wrapInColor('off', CliForegroundColor.Yellow);
    writer.writeln(`Usage analytics is ${state}.`);
    writeWrapped(context, 'It counts app use and the names of the commands you run, never their arguments, output or your files. It has no advertising ID and is not linked to your account.');
    await view.hint(
      `Run ${writer.wrapInColor(enabled ? 'analytics off' : 'analytics on', CliForegroundColor.Cyan)} to turn it ${enabled ? 'off' : 'on'}.`,
    );
  }
}

export const analyticsModule: ICliModule = {
  apiVersion: 3,
  name: 'analytics',
  processors: [new AnalyticsCommandProcessor()],
  async onAfterBoot(context: ICliExecutionContext): Promise<void> {
    const registry = context.services.get<ICliCommandProcessorRegistry>(CliProcessorsRegistry_TOKEN);
    if (!analyticsAvailable || !registry || !context.events) {
      return;
    }
    if (isIos && !(await isAnalyticsEnabled())) {
      // iOS forgets nothing in Firebase, but the plugin cannot confirm it: apply the saved choice at start.
      FirebaseAnalytics.setEnabled({ enabled: false }).catch(() => {});
    }
    context.events.on('command:executed', ({ data }) => {
      const command = commandName(data.command, registry);
      if (command) {
        FirebaseAnalytics.logEvent({
          name: 'command_run',
          params: { command, success: data.exitCode === 0 ? 1 : 0 },
        }).catch(() => {});
      }
    });
  },
};
