/**
 * Process and web-contents security (owner: C2, then plan E2).
 *
 * Web contents (C2, moved unchanged from index.ts): IPC and navigation only for the app's own page, <webview> refused,
 * new windows denied (https links open in the system browser), every permission request denied but a clipboard
 * write from the app's own page (an instrument's Copy as text).
 *
 * Launch policy (plan E2 item 4, D30). The release build's fuses (electron-builder.yml) turn off ELECTRON_RUN_AS_NODE,
 * NODE_OPTIONS and the Node inspector switches, and make the app load only its integrity-checked app.asar; the
 * hardened runtime blocks DYLD_* injection. Together they keep another program of the same user from running its code
 * inside the installed, unmodified app, i.e. under the code identity the Keychain trusts with the library key, through
 * a command-line switch, an environment variable or an edited app.asar. No fuse covers the switches of Chromium and
 * V8, which number in the hundreds, and a list of the dangerous ones has already missed one (`--js-flags`, E2 fix
 * round 2). So a packaged build accepts only the switches it needs and refuses to start (`app.exit(1)`, before
 * `ready`, before any window, the library or the Keychain is touched) with any other:
 * - accepted (`RELEASE_ALLOWED_SWITCHES`): `--user-data-dir`, another library folder (a program that can name one can
 *   already read and write the default one), and `--no-sandbox`, which turns off Chromium's process sandbox, a defence
 *   against hostile web content the app never loads; it runs no other code and opens nothing to another program, and
 *   check:packaged needs it to start the app inside sandbox-exec (which keeps that run from the Keychain), where
 *   Chromium's own sandbox cannot start. A smoke run also accepts `--use-mock-keychain` (`acceptedSwitches`; below);
 * - not switches to the policy (`isMacOsArgument`): macOS's own arguments, LaunchServices' `-psn_0_…` and a key of the
 *   NSUserDefaults argument domain (`-AppleLanguages (de)`, `-NSDocumentRevisionsDebugMode YES`). Chromium, V8 and Node
 *   spell every switch in lower case, so none passes for one of these, and the argument domain gives no more than
 *   `defaults write` on the app's own domain, which any program of the user can do. Positional arguments are ignored
 *   too: a packaged app reads none.
 * The switches that matter most are named in `REFUSED_SWITCHES`, so the check also asks Chromium itself about them
 * (`app.commandLine.hasSwitch`) and the refusal names them however they were spelled:
 * - the DevTools protocol (`--remote-debugging-port`, `--remote-debugging-pipe`): through it a program could drive the
 *   page and call its bridge, i.e. read the decrypted library;
 * - V8's flags (`--js-flags`): `--js-flags=--trace` prints every call of the main process with its arguments and
 *   results, the decrypted charts among them as the library is read, to stdout;
 * - the Node inspector (`--inspect`, `--inspect-brk`, ...): already inert under the fuse, refused as well;
 * - the launch wrappers (`--renderer-cmd-prefix`, `--utility-cmd-prefix`, `--gpu-launcher`,
 *   `--browser-subprocess-path`): they start another program in place of the app's own helper processes;
 * - `--use-mock-keychain`: it replaces the library key with Chromium's public test key.
 * A switch is what Chromium reads as one (`commandLineSwitches`): an argument with one dash or two
 * (`-remote-debugging-port=0` too), named up to its `=`, up to a bare `--`, after which neither Chromium nor Node reads
 * switches. A switch that takes effect as the process starts (`--js-flags` turns V8's tracing on before any script
 * runs) still finds the app refusing before it reads anything of the user's. Development builds are never refused: the
 * e2e harness (Playwright) launches them with `--inspect=0 --remote-debugging-port=0`.
 *
 * Packaged or not. Electron derives `app.isPackaged` from the executable's file name alone (false when it is
 * `electron`), and a copy of the bundle whose executable is renamed or hard-linked to `electron` keeps the same code
 * identity (same CDHash and identifier, which is what an ad-hoc Keychain ACL names). The policy therefore also counts
 * as packaged every process whose app is an `.asar` archive (`appFromAsar`; the OnlyLoadAppFromAsar fuse makes a
 * release load nothing else, and the source build loads out/ from the project folder), and refuses outright to start a
 * bundled app under a name that makes Electron call it unpackaged: index.ts and menu.ts key the dev server, Reload and
 * DevTools on `app.isPackaged`, and must never see that value from a release bundle.
 *
 * What this does not stop (until a Developer ID signature with library validation exists, plan-fixes §7 item 16):
 * the signature is ad hoc, so the hardened runtime has to accept libraries signed by anyone
 * (`com.apple.security.cs.disable-library-validation`; without it dyld refuses Electron Framework). A program that
 * can write to the app bundle can therefore turn the fuses back on in Electron Framework and re-sign only the
 * framework: the main executable's CDHash, the identity an ad-hoc Keychain ACL pins, stays the same, and macOS starts
 * the edited app (`codesign --verify --deep --strict` reports the change; nothing at launch does). Whether the Keychain
 * then still hands the library key to the edited app was not tested. Write access to the installed bundle is the
 * remaining boundary; the README and release notes say so (E-INT, plan-fixes E2 item 7).
 *
 * The e2e artifact (D30): `electron-builder.e2e.yml` builds the app to dist-e2e/ with no fuses and with
 * `jyotishE2E: true` in its package.json, inside app.asar. Only a packaged build that carries the flag skips the
 * refusal, because Playwright needs both debugging switches. A release build cannot gain the flag: its app.asar is
 * integrity-checked (the EnableEmbeddedAsarIntegrityValidation and OnlyLoadAppFromAsar fuses), so an edited
 * package.json stops it from starting; environment variables, which any caller can set, are never trusted for this.
 *
 * Test runs never use the user's Keychain. Chromium's `--use-mock-keychain` (honoured by safeStorage: what it encrypts
 * then decrypts with the test key derived from "mock_password") is switched on, before `ready`, for runs whose data
 * is thrown away: the e2e artifact, smoke runs (JYOTISH_SMOKE=1, whose userData is a fresh temporary folder, see
 * index.ts) and development builds under the e2e harness (JYOTISH_E2E=1). The e2e artifact also gets a fresh temporary
 * userData folder when it is started without `--user-data-dir` (say, double-clicked), so it never opens the library of
 * the installed app, which shares its name; its own bundle id (app.jyotish.desktop.e2e) keeps LaunchServices and
 * Spotlight from opening it in place of the installed app in the first place.
 *
 * Packaged builds also close DevTools should anything open them; the menu (src/main/menu.ts) offers none.
 *
 * Renderer location: ELECTRON_RENDERER_URL (the electron-vite dev server) is honoured only by development builds (a
 * bundled app under a renamed executable is refused before the window exists, see "Packaged or not") and only for a
 * loopback http(s) origin. A packaged build always loads its own index.html: before this guard, a packaged build
 * started with that variable loaded an arbitrary URL and gave it the bridge (`trustedUrlChecker` trusts the dev
 * origin).
 *
 * The pure parts (`rendererLocation`, `commandLineSwitches`, `isMacOsArgument`, `acceptedSwitches`, `isAsarAppPath`,
 * `launchDecision`, `refusalMessage`, `readE2eFlag`, `trustedUrlChecker`) are unit-tested in test/integration/main-security.test.ts; the packaged behaviour in
 * scripts/check-packaged.mjs (release artifact, child processes, a renamed copy included) and
 * test/e2e/steps/security.mjs (e2e artifact).
 */
import { app, session, shell, type WebContents } from 'electron'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

export interface RendererLocation {
  /** The electron-vite dev server in development (ELECTRON_RENDERER_URL, `rendererLocation`); undefined in builds. */
  devUrl: string | undefined
  /** The built renderer's index.html. */
  indexFile: string
}

const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * Where the main window's page comes from: the dev server named by ELECTRON_RENDERER_URL only in a development build
 * and only when it is a loopback http(s) URL; otherwise the built index.html. A value that is ignored is reported
 * through `warn`.
 */
export function rendererLocation(o: { isPackaged: boolean; devServerUrl: string | undefined; indexFile: string; warn: (message: string) => void }): RendererLocation {
  const raw = o.devServerUrl
  const loc: RendererLocation = { devUrl: undefined, indexFile: o.indexFile }
  if (raw === undefined || raw === '') return loc
  if (o.isPackaged) {
    o.warn('ELECTRON_RENDERER_URL is ignored by a packaged build; loading the bundled page')
    return loc
  }
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    o.warn(`ELECTRON_RENDERER_URL is not a URL (${JSON.stringify(raw)}); loading the built page`)
    return loc
  }
  if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !LOOPBACK_HOSTS.has(u.hostname)) {
    o.warn(`ELECTRON_RENDERER_URL must be a loopback http(s) dev server, not ${u.origin}; loading the built page`)
    return loc
  }
  return { ...loc, devUrl: raw }
}

/**
 * Only the app's own page may call the bridge or be navigated to: the dev server's origin in development, otherwise
 * the built index.html (any query, such as `?theme=`, is allowed; the path must match).
 */
export function trustedUrlChecker(loc: RendererLocation): (url: string) => boolean {
  const indexPath = new URL(pathToFileURL(loc.indexFile).href).pathname
  return (url) => {
    try {
      const u = new URL(url)
      if (loc.devUrl !== undefined) return u.origin === new URL(loc.devUrl).origin
      return u.protocol === 'file:' && u.pathname === indexPath
    } catch {
      return false
    }
  }
}

/** Navigation, <webview> and window.open rules for every web contents the app creates. */
export function hardenWebContents(isTrustedUrl: (url: string) => boolean): void {
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-navigate', (ev, url) => {
      if (!isTrustedUrl(url)) ev.preventDefault()
    })
    contents.on('will-attach-webview', (ev) => ev.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
      // Only https links (e.g. GeoNames / source citations) open, and only in the system browser.
      if (url.startsWith('https://')) void shell.openExternal(url)
      return { action: 'deny' }
    })
  })
}

/** The one permission the app grants: writing plain text to the clipboard (an instrument's Copy as text). */
export const GRANTED_PERMISSION = 'clipboard-sanitized-write'

/**
 * Whether a permission request or check is granted: only `GRANTED_PERMISSION`, only for the app's own page in its main
 * frame. Everything else (camera, geolocation, notifications, clipboard reads, ...) is denied: the app needs none.
 */
export function permissionGranted(
  permission: string,
  frame: { requestingUrl: string | undefined; isMainFrame: boolean },
  isTrustedUrl: (url: string) => boolean,
): boolean {
  return permission === GRANTED_PERMISSION && frame.isMainFrame && frame.requestingUrl !== undefined && isTrustedUrl(frame.requestingUrl)
}

/** Installs `permissionGranted` as the session's permission request and check handlers. */
export function restrictPermissions(isTrustedUrl: (url: string) => boolean): void {
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb, details) =>
    cb(permissionGranted(perm, { requestingUrl: details.requestingUrl, isMainFrame: details.isMainFrame }, isTrustedUrl)),
  )
  session.defaultSession.setPermissionCheckHandler((_wc, perm, _origin, details) =>
    permissionGranted(perm, { requestingUrl: details.requestingUrl, isMainFrame: details.isMainFrame }, isTrustedUrl),
  )
}

/**
 * The switches a packaged release build accepts (see the header), without their leading dashes, exactly as spelled
 * here; it refuses to start with any other.
 */
export const RELEASE_ALLOWED_SWITCHES: readonly string[] = ['user-data-dir', 'no-sandbox']

/**
 * The switches a release build accepts: `RELEASE_ALLOWED_SWITCHES`, and in a smoke run (JYOTISH_SMOKE=1, whose
 * library is a fresh temporary folder, see index.ts) Chromium's test keychain, which the app switches on for it anyway.
 */
export function acceptedSwitches(smoke: boolean): readonly string[] {
  return smoke ? [...RELEASE_ALLOWED_SWITCHES, 'use-mock-keychain'] : RELEASE_ALLOWED_SWITCHES
}

/**
 * The switches named for what they expose (see the header), without their leading dashes: refused like every switch
 * not accepted, and also looked up through Chromium (`app.commandLine.hasSwitch`).
 */
export const REFUSED_SWITCHES = {
  devtoolsProtocol: ['remote-debugging-port', 'remote-debugging-pipe'],
  engineFlags: ['js-flags'],
  nodeInspector: ['inspect', 'inspect-brk', 'inspect-wait', 'inspect-port', 'debug-port', 'inspect-brk-node'],
  launchWrappers: ['renderer-cmd-prefix', 'utility-cmd-prefix', 'gpu-launcher', 'browser-subprocess-path'],
  testKeychain: ['use-mock-keychain'],
} as const satisfies Record<string, readonly string[]>

/** Every named refused switch. */
export const ALL_REFUSED_SWITCHES: readonly string[] = Object.values(REFUSED_SWITCHES).flat()

/** A switch name as compared with the named ones: lower case, `_` read as `-` (Node accepts both spellings). */
function normalSwitch(name: string): string {
  return name.toLowerCase().replace(/_/g, '-')
}

const NAMED_BY_SPELLING: ReadonlyMap<string, string> = new Map(ALL_REFUSED_SWITCHES.map((n) => [normalSwitch(n), n]))

/**
 * macOS's own arguments: LaunchServices' process serial number (`-psn_0_123456`, still passed on some launches) and a
 * key of the NSUserDefaults argument domain (`-AppleLanguages`, `-NSDocumentRevisionsDebugMode`; its value is the next
 * argument, which Chromium reads as a positional one). One dash, exactly this shape, upper case after the prefix.
 */
const MACOS_ARGUMENT = /^-(?:psn_\d+_\d+|(?:NS|Apple)[A-Z][A-Za-z0-9]*)$/

/** An argument macOS itself passes or reads (`MACOS_ARGUMENT`): not a switch to the launch policy (see the header). */
export function isMacOsArgument(arg: string): boolean {
  return MACOS_ARGUMENT.test(arg)
}

/**
 * The switches of a command line (the arguments after the executable) as Chromium reads them: every argument that
 * starts with one dash or two, other than `-` alone, named by what follows the dashes up to the first `=` (`--x=1` and
 * `-x` are the switch `x`, `---x` the switch `-x`, `--=x` the switch with no name), up to a bare `--`, after which
 * neither Chromium nor Node reads switches. Positional arguments and macOS's own (`isMacOsArgument`) are left out.
 * Each name once, in the order it first appears.
 */
export function commandLineSwitches(args: readonly string[]): string[] {
  const names: string[] = []
  for (const a of args) {
    if (a === '--') break
    if (a.length < 2 || !a.startsWith('-') || isMacOsArgument(a)) continue
    const body = a.slice(a.startsWith('--') ? 2 : 1)
    const eq = body.indexOf('=')
    const name = eq === -1 ? body : body.slice(0, eq)
    if (!names.includes(name)) names.push(name)
  }
  return names
}

/** A switch as a refusal names it: a `REFUSED_SWITCHES` name however it was spelled (case, `_`), otherwise as written. */
function refusalName(name: string): string {
  return NAMED_BY_SPELLING.get(normalSwitch(name)) ?? name
}

/** `--name` for a message; a name that is empty or holds characters no switch has is quoted, so it reads as one item. */
function displaySwitch(name: string): string {
  return /^[A-Za-z0-9][\w.-]*$/.test(name) ? `--${name}` : `--${JSON.stringify(name)}`
}

/** The D30 flag: `jyotishE2E: true` in the packaged app's package.json (null when it cannot be read: no flag). */
export function readE2eFlag(packageJson: string | null): boolean {
  if (packageJson === null) return false
  try {
    const pkg: unknown = JSON.parse(packageJson)
    return typeof pkg === 'object' && pkg !== null && (pkg as Record<string, unknown>)['jyotishE2E'] === true
  } catch {
    return false
  }
}

/**
 * The app (`app.getAppPath()`) is an .asar archive, i.e. a built bundle whatever the executable is called (see
 * "Packaged or not" in the header); the source build's app is the project folder.
 */
export function isAsarAppPath(appPath: string): boolean {
  return /\.asar$/i.test(appPath)
}

export interface LaunchFacts {
  /** `app.isPackaged`: Electron's reading of the executable's file name (false for `electron`). */
  isPackaged: boolean
  /** The app is an .asar archive (`isAsarAppPath(app.getAppPath())`): packaged, whatever `isPackaged` says. */
  appFromAsar: boolean
  /** The packaged app's package.json carries `jyotishE2E: true` (D30). */
  e2eArtifact: boolean
  /** JYOTISH_SMOKE=1: index.ts runs on a fresh temporary userData folder. */
  smoke: boolean
  /** JYOTISH_E2E=1: set by the e2e harness. Trusted only by development builds. */
  e2eHarness: boolean
  /**
   * Every switch on the command line (`commandLineSwitches`), plus the named refused switches Chromium itself reports
   * (`hasSwitch`).
   */
  switches: readonly string[]
  /** `--user-data-dir` was given. */
  userDataDirGiven: boolean
}

export interface LaunchDecision {
  /**
   * A bundled app (`appFromAsar`) under an executable name that makes Electron call it unpackaged (`electron`): the app
   * exits with code 1 before `ready`, whatever else the command line says.
   */
  misnamedExecutable: boolean
  /**
   * The switches the build refuses (a packaged build that is not the e2e artifact: every one it does not accept,
   * `acceptedSwitches`), each once, named switches under their own spelling (`REFUSED_SWITCHES`): when any, the app
   * exits with code 1 before `ready`.
   */
  refused: string[]
  /** Switch on Chromium's test keychain: the run's data is thrown away, so it never reads the user's Keychain. */
  mockKeychain: boolean
  /** Use a fresh temporary userData folder (the e2e artifact started without `--user-data-dir`). */
  tempUserData: boolean
  /** Close DevTools whenever they open (packaged builds). */
  closeDevTools: boolean
}

/** The launch policy (pure; see the header). */
export function launchDecision(f: LaunchFacts): LaunchDecision {
  const packaged = f.isPackaged || f.appFromAsar
  const misnamedExecutable = f.appFromAsar && !f.isPackaged
  const testRun = f.smoke || (packaged ? f.e2eArtifact : f.e2eHarness)
  const refused: string[] = []
  if (packaged && !f.e2eArtifact) {
    const accepted = acceptedSwitches(f.smoke)
    for (const s of f.switches) {
      const name = refusalName(s)
      if (!accepted.includes(s) && !refused.includes(name)) refused.push(name)
    }
  }
  const starts = !misnamedExecutable && refused.length === 0
  return {
    misnamedExecutable,
    refused,
    mockKeychain: starts && testRun,
    tempUserData: starts && packaged && f.e2eArtifact && !f.smoke && !f.userDataDirGiven,
    closeDevTools: packaged,
  }
}

/**
 * The line a refused start prints on stderr: the refused switches (`launchDecision`) and the ones the build accepts.
 * scripts/check-packaged.mjs (`refusedSwitchesIn`) reads the refused ones back from it.
 */
export function refusalMessage(refused: readonly string[], smoke: boolean): string {
  const accepted = acceptedSwitches(smoke).map(displaySwitch)
  const acceptedList = `${accepted.slice(0, -1).join(', ')} and ${accepted.at(-1) ?? ''}`
  return `[security] Jyotish does not start with ${refused.map(displaySwitch).join(', ')}: a release build accepts no command-line switch but ${acceptedList}, as debugging, tracing and launch-wrapping switches would let another program read the chart library.`
}

/** The packaged app's own package.json (inside app.asar), or null when it cannot be read. */
function packagedPackageJson(): string | null {
  try {
    return readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')
  } catch {
    return null
  }
}

/** DevTools stay closed in a packaged build, whatever opens them. */
function closeDevToolsOnOpen(contents: WebContents): void {
  contents.on('devtools-opened', () => contents.closeDevTools())
}

/**
 * Launch-time checks on the process itself (plan E2 item 4, D30; see the header). Runs before `ready`: index.ts calls
 * it first thing in `main()`.
 */
export function enforceLaunchPolicy(env: NodeJS.ProcessEnv = process.env): void {
  const isPackaged = app.isPackaged
  const appFromAsar = isAsarAppPath(app.getAppPath())
  const smoke = env['JYOTISH_SMOKE'] === '1'
  const onCommandLine = commandLineSwitches(process.argv.slice(1))
  const fromChromium = ALL_REFUSED_SWITCHES.filter((s) => app.commandLine.hasSwitch(s))
  const decision = launchDecision({
    isPackaged,
    appFromAsar,
    e2eArtifact: (isPackaged || appFromAsar) && readE2eFlag(packagedPackageJson()),
    smoke,
    e2eHarness: env['JYOTISH_E2E'] === '1',
    switches: [...new Set([...onCommandLine, ...fromChromium])],
    userDataDirGiven: app.commandLine.hasSwitch('user-data-dir'),
  })
  if (decision.misnamedExecutable) {
    console.error(`[security] Jyotish does not start from an executable named "${basename(process.execPath)}": under that name Electron takes the bundled app for a development build, without a release build's protections.`)
    app.exit(1)
    return
  }
  if (decision.refused.length > 0) {
    console.error(refusalMessage(decision.refused, smoke))
    app.exit(1)
    return
  }
  if (decision.mockKeychain) app.commandLine.appendSwitch('use-mock-keychain')
  if (decision.tempUserData) app.setPath('userData', mkdtempSync(join(tmpdir(), 'jyotish-e2e-artifact-')))
  if (decision.closeDevTools) app.on('web-contents-created', (_e, contents) => closeDevToolsOnOpen(contents))
}
