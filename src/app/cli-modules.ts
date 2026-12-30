import { ICliModule } from '@qodalis/cli-core';
import { game2048Module } from '@qodalis/cli-2048';
import { chartModule } from '@qodalis/cli-chart';
import { curlModule } from '@qodalis/cli-curl';
import { encodeModule } from '@qodalis/cli-encode';
import { filesModule } from '@qodalis/cli-files';
import { guidModule } from '@qodalis/cli-guid';
import { usersModule } from '@qodalis/cli-users';
import { langDeModule } from '@qodalis/cli-lang-de';
import { langEsModule } from '@qodalis/cli-lang-es';
import { langFrModule } from '@qodalis/cli-lang-fr';
import { langItModule } from '@qodalis/cli-lang-it';
import { langJaModule } from '@qodalis/cli-lang-ja';
import { langKoModule } from '@qodalis/cli-lang-ko';
import { langPtModule } from '@qodalis/cli-lang-pt';
import { langRoModule } from '@qodalis/cli-lang-ro';
import { langRuModule } from '@qodalis/cli-lang-ru';
import { langZhModule } from '@qodalis/cli-lang-zh';
import { markdownModule } from '@qodalis/cli-markdown';
import { minesweeperModule } from '@qodalis/cli-minesweeper';
import { passwordGeneratorModule } from '@qodalis/cli-password-generator';
import { qrModule } from '@qodalis/cli-qr';
import { regexModule } from '@qodalis/cli-regex';
import { snakeModule } from '@qodalis/cli-snake';
import { speedTestModule } from '@qodalis/cli-speed-test';
import { stopwatchModule } from '@qodalis/cli-stopwatch';
import { standardPreset } from '@qodalis/cli-preset-standard';
import { sudokuModule } from '@qodalis/cli-sudoku';
import { tetrisModule } from '@qodalis/cli-tetris';
import { todoModule } from '@qodalis/cli-todo';
import { wgetModule } from '@qodalis/cli-wget';
import { wordleModule } from '@qodalis/cli-wordle';
import { yesnoModule } from '@qodalis/cli-yesno';

import { analyticsModule } from './analytics';
import { deviceModule } from './device-commands';
import { adsModule } from './native/ads-native';
import { appModule } from './privacy-command';

/**
 * Plugins bundled with the app. All of them run on the device; none needs a
 * Qodalis CLI server (curl, wget and speed-test only reach the URLs the user
 * gives them). Plugins rarely used on a phone (csv, cron, text-to-image,
 * browser-storage) are not bundled: `pkg add <name>` installs them, like the
 * games that are not bundled.
 */
export const CLI_MODULES: ICliModule[] = [
  // App commands (privacy policy, analytics opt-out) and the ads' command count
  appModule,
  analyticsModule,
  adsModule,
  // Local user accounts: first launch asks for the owner's account, who
  // stays signed in on their phone until they sign out
  usersModule.configure({ maxSessionLifetime: 0 }),
  deviceModule,
  // The standard preset: nano, htop, text (json, diff, ...), datetime, convert,
  // browser, system and debug
  ...standardPreset,
  // More tools
  guidModule,
  regexModule,
  encodeModule,
  passwordGeneratorModule,
  qrModule,
  markdownModule,
  chartModule,
  stopwatchModule,
  todoModule,
  yesnoModule,
  // Files kept on the device
  filesModule,
  // Network
  curlModule,
  wgetModule,
  speedTestModule,
  // Games
  game2048Module,
  minesweeperModule,
  snakeModule,
  sudokuModule,
  tetrisModule,
  wordleModule,
  // Languages
  langDeModule,
  langEsModule,
  langFrModule,
  langItModule,
  langJaModule,
  langKoModule,
  langPtModule,
  langRoModule,
  langRuModule,
  langZhModule,
];
