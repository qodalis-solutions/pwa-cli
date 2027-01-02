import {
  CliForegroundColor,
  CliProcessCommand,
  ICliCommandProcessor,
  ICliExecutionContext,
  ICliModule,
  writeWrapped,
} from '@qodalis/cli-core';

import { IntroCommandProcessor } from './intro/intro';
import { ads } from './native/ads-native';
import { isIos, isMobileApp, platformLabel } from './native/native-shell';

/** The published policy; Google Play requires the app to link to it. */
export const PRIVACY_POLICY_URL = 'https://cli.qodalis.com/privacy/';

/** `privacy`: the privacy policy in brief, with a link to the full text. */
export class PrivacyCommandProcessor implements ICliCommandProcessor {
  command = 'privacy';
  description = 'Show the privacy policy, or change your ad consent (privacy choices)';
  metadata = { icon: '🔒', module: 'app' };
  acceptsRawInput = true;
  valueRequired = false;
  parameters = [
    {
      name: 'open',
      description: 'Open the full policy in the browser',
      required: false,
      type: 'boolean',
    },
  ];

  async processCommand(command: CliProcessCommand, context: ICliExecutionContext): Promise<void> {
    const { writer, view } = context;
    const action = command.value?.trim().toLowerCase();
    if (action === 'choices') {
      await this.showChoices(context);
      return;
    } else if (action) {
      await view.error(`Unknown option "${action}"`, { hint: 'Use: privacy [choices] [--open]' });
      return;
    }
    if (command.args['open']) {
      window.open(PRIVACY_POLICY_URL, '_blank');
    }
    const cyan = (text: string) => writer.wrapInColor(text, CliForegroundColor.Cyan);
    const items = [
      `The ${platformLabel} app sends usage statistics: app use and command names, never arguments, output or files. Turn them off with analytics off. The web app sends none.`,
      `The ${platformLabel} app shows a Google AdMob banner. Google may use the advertising ID and approximate location (from the IP) to show and measure ads; in the EEA, UK and Switzerland it asks for your consent first. The web app has no ads.${
        ads.privacyOptionsRequired ? ` Change your choice with privacy choices.` : ''
      }`,
      'No online accounts; nothing else tracks you.',
      `Your user account, history, settings, files and to-dos stay on this device (and in your ${isIos ? 'iCloud or iTunes' : 'Android'} backup, if you use one); passwords are stored only as a hash.`,
      'Apart from ads and analytics, the network is used only by commands you run (curl, wget, speed-test).',
      'The keyboard is asked not to learn what you type.',
    ];
    await view.section('Privacy policy');
    items.forEach((item) => writeWrapped(context, `• ${item}`));
    writer.writeln('');
    writer.writeLink(`Full policy: ${PRIVACY_POLICY_URL}`, PRIVACY_POLICY_URL);
    if (!command.args['open']) {
      await view.hint(`Run ${cyan('privacy --open')} to open it.`);
    }
  }

  private async showChoices(context: ICliExecutionContext): Promise<void> {
    const { writer } = context;
    if (!isMobileApp) {
      writeWrapped(context, 'The web app shows no ads, so there is no ad consent to change.');
      return;
    }
    if (!(await ads.showPrivacyOptions())) {
      writeWrapped(context, 'Ad consent choices are only needed in the EEA, the UK and Switzerland.');
      return;
    }
    writer.writeSuccess('Your ad consent choices are saved.');
  }
}

export const appModule: ICliModule = {
  apiVersion: 3,
  name: 'app',
  processors: [new PrivacyCommandProcessor(), new IntroCommandProcessor()],
};
