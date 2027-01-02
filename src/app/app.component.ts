import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { CliComponent, CliModule } from '@qodalis/angular-cli';
import { CliEngine, CliEngineOptions } from '@qodalis/cli';
import { CliLogLevel } from '@qodalis/cli-core';
import { filter } from 'rxjs';

import { BUILD_CHANNEL } from './build-channel';
import { CLI_MODULES } from './cli-modules';
import { applyDeviceLanguage } from './device-language';
import { ctrlLetter, EXTRA_KEYS, ExtraKey } from './extra-keys/extra-keys';
import { ExtraKeysComponent } from './extra-keys/extra-keys.component';
import { sendKey, sendPress } from './extra-keys/send-key';
import { StickyModifier } from './extra-keys/sticky-modifier';
import { CommandControls, commandPad, CommandPad, swipeKey } from './command-keys/command-keys';
import { deviceIntroLocale, introRequest, introSeen, markIntroSeen } from './intro/intro';
import { IntroComponent } from './intro/intro.component';
import { ads } from './native/ads-native';
import { disableTextAssist, hideSplash, initNativeShell, isAndroid, isIos, isMobileApp } from './native/native-shell';
import { enableTouchScroll } from './touch-scroll';
import { hasTouchKeyboard, trackVisualViewport, watchTouchKeyboard } from './viewport';

const ESCAPE = EXTRA_KEYS.find((k) => k.name === 'Escape')!;
const BACK_TWICE_MS = 1500;

@Component({
  selector: 'app-root',
  imports: [CliModule, ExtraKeysComponent, IntroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.sass',
})
export class AppComponent {
  readonly options: CliEngineOptions = {
    logLevel: CliLogLevel.ERROR,
    // touch-scroll.ts scrolls the terminal, holding the keyboard back and pausing for game boards.
    touchScroll: false,
    terminalOptions: {
      allowTransparency: false,
      scrollback: 5000,
    },
  };
  readonly modules = CLI_MODULES;
  /** Tagged in a corner on builds other than the store's (Play internal testing), so testers know which they run. */
  readonly channel = BUILD_CHANNEL;
  readonly showKeys = signal(hasTouchKeyboard());
  readonly updateReady = signal(false);
  /** The sticky CTRL key of the extra-keys rows. */
  readonly ctrl = new StickyModifier();
  /** The keys of the full-screen command running (a game, nano), shown on touch screens. */
  readonly pad = signal<CommandPad | undefined>(undefined);
  gesture?: { x: number; y: number; time: number };
  /** The controls of the running full-screen command, on any screen (its pad shows on touch screens only). */
  private controls?: CommandControls;
  private command?: CommandPad;
  readonly playing = signal(false);
  /** The introduction, shown over the terminal on the first launch and by the `intro` command. */
  readonly intro = introRequest;

  /** Set once boot is done: commands from the introduction's "Try it" wait for it. */
  private engine?: CliEngine;
  private pendingCommand?: string;
  /** On the first launch, ads (the consent message, then the banner) wait for the introduction to close. */
  private adsPending = false;

  private readonly cli = viewChild.required(CliComponent);
  private readonly introView = viewChild(IntroComponent);
  private background = '';
  private lastBack = 0;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const destroyRef = this.destroyRef;
    if (isAndroid) {
      // The WebView itself shrinks above the keyboard (adjustResize); see styles.sass.
      document.documentElement.classList.add('android');
    } else {
      if (isIos) {
        document.documentElement.classList.add('ios');
      }
      destroyRef.onDestroy(trackVisualViewport());
    }
    destroyRef.onDestroy(watchTouchKeyboard((touch) => this.showKeys.set(touch)));
    if (!introSeen()) {
      introRequest.set({ trigger: 'first_run', locale: deviceIntroLocale() });
    }
    // The banner gives the introduction the whole screen, and comes back after it.
    effect(() => {
      const open = !!introRequest();
      untracked(() => void ads.setWanted(!open && !this.controls));
    });
    initNativeShell(() => this.onBack());
    // The terminal draws within a frame or two of the first render; engineReady
    // only fires after the welcome animation, which is too late for the splash.
    afterNextRender(() => setTimeout(hideSplash, 300));

    const updates = inject(SwUpdate);
    if (updates.isEnabled) {
      updates.versionUpdates
        .pipe(
          filter((e) => e.type === 'VERSION_READY'),
          takeUntilDestroyed(destroyRef),
        )
        .subscribe(() => this.updateReady.set(true));
      // A broken cache (e.g. files evicted by the browser) cannot be served: start fresh.
      updates.unrecoverable
        .pipe(takeUntilDestroyed(destroyRef))
        .subscribe(() => document.location.reload());
      // An installed app is resumed far more often than started: look for a
      // new version whenever it comes back to the foreground.
      const checkOnResume = () => {
        if (document.visibilityState === 'visible') {
          updates.checkForUpdate().catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', checkOnResume);
      destroyRef.onDestroy(() => document.removeEventListener('visibilitychange', checkOnResume));
    }
  }

  onEngineReady(engine: CliEngine): void {
    applyDeviceLanguage(engine);
    const terminal = engine.getTerminal();
    disableTextAssist(terminal.textarea);
    this.destroyRef.onDestroy(this.applyCtrlToKeyboard(terminal));
    this.destroyRef.onDestroy(enableTouchScroll(terminal, () => this.playing()));
    // Full-screen commands run as the context processor; their keys replace the extra keys.
    terminal.onRender(() => this.syncCommandPad(engine));
    this.syncBackground(terminal.options.theme);
    // `theme` commands change the terminal colours at any time.
    terminal.onRender(() => this.syncBackground(terminal.options.theme));
    // Boot and the welcome message are done; end-to-end tests wait for this.
    (window as unknown as { qodalisCli?: CliEngine }).qodalisCli = engine;
    this.engine = engine;
    // The consent message and the banner come once the terminal is on screen
    // and the introduction has closed (Android and iOS apps only).
    if (isMobileApp) {
      if (introRequest()) {
        this.adsPending = true;
      } else {
        this.startAds();
      }
    }
    if (this.pendingCommand) {
      this.runCommand(engine, this.pendingCommand);
      this.pendingCommand = undefined;
    }
  }

  /** The introduction closed: the terminal gets the focus, or runs the command of its "Try it". */
  onIntroClosed(command: string | undefined): void {
    markIntroSeen();
    introRequest.set(undefined);
    if (this.adsPending) {
      this.adsPending = false;
      this.startAds();
    }
    // The terminal is inert until the introduction is gone.
    setTimeout(() => {
      if (command && this.engine) {
        this.runCommand(this.engine, command);
      } else if (command) {
        // Still booting (or the first-run account setup): runs once the prompt is ready.
        this.pendingCommand = command;
      }
      this.cli().getEngine()?.focus();
    });
  }

  private startAds(): void {
    ads.init();
    // A full-screen ad waits for a pause: any key or touch puts it off.
    const active = () => ads.userActive();
    for (const event of ['keydown', 'pointerdown'] as const) {
      document.addEventListener(event, active, { capture: true, passive: true });
      this.destroyRef.onDestroy(() => document.removeEventListener(event, active, { capture: true }));
    }
  }

  /** Types a command at the prompt and presses Enter, as the user would. */
  private runCommand(engine: CliEngine, command: string): void {
    const context = engine.getContext();
    if (!context || context.isExecuting || context.contextProcessor) {
      return;
    }
    if (context.currentLine) {
      context.clearCurrentLine();
    }
    const terminal = engine.getTerminal();
    terminal.input(command, true);
    terminal.input('\r', true);
  }

  onExtraKey(key: ExtraKey): void {
    if (key.modifier === 'ctrl') {
      this.ctrl.tap();
      return;
    }
    const terminal = this.cli().getEngine()?.getTerminal();
    if (!terminal) {
      return;
    }
    // CTRL then a letter key sends Ctrl+<letter>; on any other key it is dropped.
    const ctrlPress = this.ctrl.consume() && key.text ? ctrlLetter(key.text) : undefined;
    if (ctrlPress) {
      sendPress(terminal, ctrlPress);
    } else {
      sendKey(terminal, key);
    }
  }

  onGameKey(key: ExtraKey): void {
    const terminal = this.cli().getEngine()?.getTerminal();
    if (terminal) {
      sendKey(terminal, key);
    }
  }

  /** On the board of a game, a touch starts a swipe (or a tap). */
  gestureStart(event: PointerEvent): void {
    const pad = this.command;
    const touch = event.pointerType !== 'mouse' || !!this.pad();
    if (!pad || !(pad.swipe || pad.tap) || !touch || !(event.target as Element).closest('.terminal')) {
      return;
    }
    // Keeps the board from scrolling, and the focus where it is.
    event.preventDefault();
    this.gesture = { x: event.clientX, y: event.clientY, time: Date.now() };
  }

  /** A swipe sends the arrow in its direction; a quick tap sends the game's tap key. */
  gestureEnd(event: PointerEvent): void {
    const start = this.gesture;
    const pad = this.command;
    this.gesture = undefined;
    if (!start || !pad) {
      return;
    }
    const swipe = pad.swipe ? swipeKey(event.clientX - start.x, event.clientY - start.y) : undefined;
    const key = swipe ?? (Date.now() - start.time < 300 ? pad.tap : undefined);
    if (key) {
      this.onGameKey(key);
    }
  }

  /**
   * While a full-screen command runs, shows the keys it declares (its
   * `controls`) on touch screens. Games get big buttons and the on-screen
   * keyboard closes so the board gets the screen; commands that read typed
   * text (nano) keep it, with a compact row. The terminal keeps focus either
   * way (inputmode none only hides the soft keyboard), so a hardware
   * keyboard still works.
   */
  private syncCommandPad(engine: CliEngine): void {
    const processor = engine.getContext()?.contextProcessor as { controls?: CommandControls } | undefined;
    const controls = processor?.controls;
    if (controls !== this.controls) {
      this.controls = controls;
      this.command = controls ? commandPad(controls) : undefined;
      const board = !!controls && !controls.textInput;
      this.playing.set(board);
      // Games and nano get the whole screen: the banner comes back when they exit.
      ads.setWanted(!controls);
      const textarea = engine.getTerminal().textarea;
      if (board) {
        textarea?.setAttribute('inputmode', 'none');
      } else {
        textarea?.removeAttribute('inputmode');
      }
    }
    const pad = this.showKeys() ? this.command : undefined;
    if (pad !== this.pad()) {
      this.pad.set(pad);
    }
  }

  /**
   * While CTRL is on, a letter typed on the on-screen keyboard becomes
   * Ctrl+<letter> (Ctrl+A/E line start and end, Ctrl+U/K/W delete, Ctrl+L
   * clear). Keyboards send letters as a keydown or, without a key code, as
   * an input event; both are caught on the window, before xterm's own
   * listeners (on an ancestor of its textarea) see them.
   */
  private applyCtrlToKeyboard(terminal: ReturnType<CliEngine['getTerminal']>): () => void {
    const target = terminal.textarea;
    if (!target) {
      return () => {};
    }
    // The keypress and input events that follow a cancelled keydown would
    // still type the letter: they are dropped too.
    let swallow: string | undefined;
    const block = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const intercept = (char: string | null | undefined, event: Event): boolean => {
      const press = this.ctrl.active && char && char.length === 1 ? ctrlLetter(char) : undefined;
      if (!press) {
        return false;
      }
      this.ctrl.consume();
      block(event);
      sendPress(terminal, press);
      return true;
    };
    const onKeydown = (e: KeyboardEvent) => {
      swallow = undefined;
      if (!e.ctrlKey && !e.altKey && !e.metaKey && intercept(e.key, e)) {
        swallow = e.key;
      }
    };
    const onKeypress = (e: KeyboardEvent) => {
      if (swallow !== undefined && e.key === swallow) block(e);
    };
    const onBeforeInput = (e: InputEvent) => {
      if (swallow !== undefined && e.data === swallow) {
        swallow = undefined;
        block(e);
      } else if (e.inputType === 'insertText') {
        intercept(e.data, e);
      }
    };
    const onInput = (e: Event) => {
      const data = (e as InputEvent).data;
      if (swallow !== undefined && data === swallow) {
        swallow = undefined;
        block(e);
      }
    };
    const fromTerminal =
      (listener: (e: never) => void) =>
      (e: Event): void => {
        if (e.target === target) listener(e as never);
      };
    const listeners: [string, (e: never) => void][] = [
      ['keydown', onKeydown],
      ['keypress', onKeypress],
      ['beforeinput', onBeforeInput],
      ['input', onInput],
    ];
    const bound = listeners.map(([type, listener]) => [type, fromTerminal(listener)] as const);
    for (const [type, listener] of bound) window.addEventListener(type, listener, true);
    return () => {
      for (const [type, listener] of bound) window.removeEventListener(type, listener, true);
    };
  }

  /**
   * The Android back button leaves what is on screen first: it skips the
   * introduction; in a game, a
   * full-screen app or a prompt it presses Escape. A second press within
   * {@link BACK_TWICE_MS} still sends the app to the background, for screens
   * that Escape does not close (nano exits with Ctrl+X).
   */
  private onBack(): boolean {
    const intro = this.introView();
    if (intro) {
      intro.skip();
      return true;
    }
    const context = this.cli().getEngine()?.getContext();
    const busy = !!context && (context.isExecuting || !!context.contextProcessor);
    const now = Date.now();
    if (!busy || now - this.lastBack < BACK_TWICE_MS) {
      return false;
    }
    this.lastBack = now;
    sendKey(this.cli().getEngine()!.getTerminal(), ESCAPE);
    return true;
  }

  /**
   * Paints the safe areas, the system bars and the extra keys row in the terminal's colours
   * (its theme: the new look has a dark `default` and a light `light` palette).
   */
  private syncBackground(theme: { background?: string; foreground?: string; cursor?: string } | undefined): void {
    const color = theme?.background;
    if (!color || `${color}|${theme?.foreground}|${theme?.cursor}` === this.background) {
      return;
    }
    this.background = `${color}|${theme?.foreground}|${theme?.cursor}`;
    const root = document.documentElement.style;
    root.setProperty('--app-bg', color);
    if (theme?.foreground) root.setProperty('--app-fg', theme.foreground);
    if (theme?.cursor) root.setProperty('--app-accent', theme.cursor);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }

  reload(): void {
    document.location.reload();
  }
}
