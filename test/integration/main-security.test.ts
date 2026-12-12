/**
 * Process security (plan E2, D30; src/main/security.ts) and the packaging it relies on:
 * - the renderer location: ELECTRON_RENDERER_URL only in development and only on loopback; a packaged build always
 *   loads its own page (the C2-review finding: a packaged build used to load, and trust, any URL in that variable);
 * - the launch policy: a release build accepts only its few switches (the allowlist; `--js-flags`, E2 fix round 2, is
 *   refused like every other), how Chromium reads a command line, macOS's own arguments, the named switches however
 *   spelled, the e2e artifact's exemption (D30), the test keychain for throw-away runs, nothing refused in development;
 * - the renderer CSP (plan E2 item 5);
 * - electron-builder.yml and electron-builder.e2e.yml as electron-builder itself loads and validates them: the fuses,
 *   hardened runtime and entitlements of the release, and the e2e artifact's overrides;
 * - the pure helpers of scripts/check-packaged.mjs (fuse wire, asar header, codesign output, Mach-O type, the launch
 *   cases) and its sandbox profile, applied with sandbox-exec.
 * The packaged behaviour itself is exercised by `npm run check:packaged` (release) and test/e2e/steps/security.mjs
 * (the e2e artifact).
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DebugLogger } from 'builder-util'
import type { Configuration } from 'app-builder-lib'
import { getConfig, validateConfiguration } from 'app-builder-lib/out/util/config/config'
import { describe, expect, it, vi } from 'vitest'
import {
  acceptedSwitches,
  ALL_REFUSED_SWITCHES,
  commandLineSwitches,
  isAsarAppPath,
  isMacOsArgument,
  launchDecision,
  permissionGranted,
  readE2eFlag,
  refusalMessage,
  REFUSED_SWITCHES,
  RELEASE_ALLOWED_SWITCHES,
  rendererLocation,
  trustedUrlChecker,
  type LaunchFacts,
} from '../../src/main/security'

const INDEX = '/Applications/Jyotish.app/Contents/Resources/app.asar/out/renderer/index.html'
const INDEX_URL = pathToFileURL(INDEX).href

describe('rendererLocation (ELECTRON_RENDERER_URL)', () => {
  const loc = (isPackaged: boolean, devServerUrl: string | undefined): { devUrl: string | undefined; warn: ReturnType<typeof vi.fn> } => {
    const warn = vi.fn()
    return { devUrl: rendererLocation({ isPackaged, devServerUrl, indexFile: INDEX, warn }).devUrl, warn }
  }
  it('a packaged build ignores it, whatever it says, and says so', () => {
    for (const url of ['http://localhost:5173/', 'https://evil.example/', 'file:///tmp/x.html']) {
      const r = loc(true, url)
      expect(r.devUrl).toBeUndefined()
      expect(r.warn).toHaveBeenCalledWith('ELECTRON_RENDERER_URL is ignored by a packaged build; loading the bundled page')
    }
  })
  it('the regression: a packaged build no longer trusts the origin named by the variable', () => {
    const trusted = trustedUrlChecker(rendererLocation({ isPackaged: true, devServerUrl: 'https://evil.example/', indexFile: INDEX, warn: () => undefined }))
    expect(trusted('https://evil.example/')).toBe(false)
    expect(trusted(`${INDEX_URL}?theme=system`)).toBe(true)
    // Before the guard the location was { devUrl: env, ... } and that origin was trusted with the bridge.
    expect(trustedUrlChecker({ devUrl: 'https://evil.example/', indexFile: INDEX })('https://evil.example/')).toBe(true)
  })
  it('a development build uses a loopback http(s) dev server', () => {
    for (const url of ['http://localhost:5173/', 'http://127.0.0.1:5173', 'http://[::1]:5173/', 'https://localhost:5173/']) {
      const r = loc(false, url)
      expect(r.devUrl).toBe(url)
      expect(r.warn).not.toHaveBeenCalled()
    }
  })
  it('a development build refuses anything else and loads the built page', () => {
    for (const url of ['https://evil.example/', 'http://192.168.1.2:5173/', 'http://localhost.evil.example/', 'file:///tmp/x.html', 'javascript:alert(1)', 'not a url']) {
      const r = loc(false, url)
      expect(r.devUrl, url).toBeUndefined()
      expect(r.warn, url).toHaveBeenCalledTimes(1)
    }
  })
  it('unset or empty: the built page, silently', () => {
    for (const packaged of [true, false]) {
      for (const url of [undefined, '']) {
        const r = loc(packaged, url)
        expect(r.devUrl).toBeUndefined()
        expect(r.warn).not.toHaveBeenCalled()
      }
    }
  })
  it('index.ts reads the variable only through rendererLocation, with app.isPackaged', () => {
    const src = readFileSync(resolve('src/main/index.ts'), 'utf8')
    expect(src.match(/ELECTRON_RENDERER_URL/g)?.length).toBe(2) // the comment and the one read
    expect(src).toMatch(/rendererLocation\(\{\s*isPackaged: app\.isPackaged,\s*devServerUrl: process\.env\['ELECTRON_RENDERER_URL'\],/)
    expect(src).toMatch(/const isTrustedUrl = trustedUrlChecker\(RENDERER\)/)
  })
})

describe('permissionGranted (the session\'s permission request and check handlers)', () => {
  const trusted = trustedUrlChecker({ devUrl: undefined, indexFile: INDEX })
  const own = { requestingUrl: INDEX_URL, isMainFrame: true }
  it('grants only clipboard-sanitized-write, only to the app\'s own page in its main frame', () => {
    expect(permissionGranted('clipboard-sanitized-write', own, trusted)).toBe(true)
    expect(permissionGranted('clipboard-sanitized-write', { requestingUrl: `${INDEX_URL}?theme=dark`, isMainFrame: true }, trusted)).toBe(true)
  })
  it('denies every other permission, clipboard reads included, even to the app\'s own page', () => {
    for (const p of ['clipboard-read', 'deprecated-sync-clipboard-read', 'media', 'geolocation', 'notifications', 'openExternal', 'fileSystem', 'unknown']) {
      expect(permissionGranted(p, own, trusted), p).toBe(false)
    }
  })
  it('denies the clipboard to any other page, to a sub-frame and to a request with no URL', () => {
    for (const url of ['https://evil.example/', 'file:///tmp/index.html', pathToFileURL('/Applications/Other.app/index.html').href]) {
      expect(permissionGranted('clipboard-sanitized-write', { requestingUrl: url, isMainFrame: true }, trusted), url).toBe(false)
    }
    expect(permissionGranted('clipboard-sanitized-write', { requestingUrl: INDEX_URL, isMainFrame: false }, trusted)).toBe(false)
    expect(permissionGranted('clipboard-sanitized-write', { requestingUrl: undefined, isMainFrame: true }, trusted)).toBe(false)
  })
  it('index.ts installs it with the same trusted-page check as navigation and IPC', () => {
    const src = readFileSync(resolve('src/main/index.ts'), 'utf8')
    expect(src).toMatch(/restrictPermissions\(isTrustedUrl\)\n\s*hardenWebContents\(isTrustedUrl\)/)
  })
})

describe('commandLineSwitches (how Chromium reads a command line)', () => {
  it('two dashes or one, with or without a value: the name up to the first =', () => {
    expect(commandLineSwitches(['--remote-debugging-port=0'])).toEqual(['remote-debugging-port'])
    expect(commandLineSwitches(['-remote-debugging-port=9222'])).toEqual(['remote-debugging-port'])
    expect(commandLineSwitches(['--js-flags=--trace --trace-opt'])).toEqual(['js-flags'])
    expect(commandLineSwitches(['-inspect=127.0.0.1:9229', '--no-sandbox'])).toEqual(['inspect', 'no-sandbox'])
    expect(commandLineSwitches(['--user-data-dir=/tmp/--inspect=1'])).toEqual(['user-data-dir'])
  })
  it('every switch, whatever its name: lookalikes, odd spellings and odd shapes are switches of their own', () => {
    expect(commandLineSwitches(['--inspector', '--inspect-brkx', '--Remote-Debugging-Port=0', '--inspect_brk=0'])).toEqual([
      'inspector',
      'inspect-brkx',
      'Remote-Debugging-Port',
      'inspect_brk',
    ])
    // Chromium strips two dashes when there are two: `---x` is the switch `-x`, `--=x` a switch with no name.
    expect(commandLineSwitches(['---inspect', '--=inspect', '-=x'])).toEqual(['-inspect', ''])
  })
  it('positional arguments are not switches; nor are `-` alone or anything after a bare --', () => {
    expect(commandLineSwitches(['inspect', '/tmp/chart.json', '-', 'YES'])).toEqual([])
    expect(commandLineSwitches(['--', '--inspect', '--js-flags=--trace'])).toEqual([])
    expect(commandLineSwitches(['--use-mock-keychain', '--', '--inspect'])).toEqual(['use-mock-keychain'])
  })
  it("macOS's own arguments are not switches: LaunchServices' -psn_ and NSUserDefaults keys (their values are positional)", () => {
    const mac = ['-psn_0_1234567', '-AppleLanguages', '(de)', '-ApplePersistenceIgnoreState', 'YES', '-NSDocumentRevisionsDebugMode', 'YES']
    expect(commandLineSwitches(mac)).toEqual([])
    for (const a of ['-psn_0_1234567', '-AppleLanguages', '-AppleLocale', '-NSDocumentRevisionsDebugMode', '-NSTreatUnknownArgumentsAsOpen']) {
      expect(isMacOsArgument(a), a).toBe(true)
    }
  })
  it('only that exact shape: two dashes, a value, lower case or another prefix make an ordinary switch', () => {
    const lookalikes = ['--psn_0_1', '-psn_0_1=x', '-psn_x', '--AppleLanguages', '-AppleLanguages=(de)', '-Applelanguages', '-NS', '-NSdebug', '-nsDebug', '-apple-x', '-Apple']
    for (const a of lookalikes) {
      expect(isMacOsArgument(a), a).toBe(false)
      expect(commandLineSwitches([a]), a).toHaveLength(1)
    }
    expect(commandLineSwitches(['--psn_0_1', '-AppleLanguages=(de)', '-NSdebug'])).toEqual(['psn_0_1', 'AppleLanguages', 'NSdebug'])
    // No switch that Chromium, V8 or Node reads (all lower case) can pass for one of macOS's arguments.
    for (const s of [...ALL_REFUSED_SWITCHES, ...RELEASE_ALLOWED_SWITCHES]) {
      expect(isMacOsArgument(`-${s}`), s).toBe(false)
      expect(isMacOsArgument(`--${s}`), s).toBe(false)
    }
  })
  it('each name once, in the order it first appears', () => {
    expect(commandLineSwitches(['--inspect', '--remote-debugging-port=1', '-inspect', '--inspect=2'])).toEqual(['inspect', 'remote-debugging-port'])
  })
})

describe('launchDecision (plan E2 item 4, D30)', () => {
  const facts = (o: Partial<LaunchFacts>): LaunchFacts => ({
    isPackaged: true,
    appFromAsar: true,
    e2eArtifact: false,
    smoke: false,
    e2eHarness: false,
    switches: [],
    userDataDirGiven: false,
    ...o,
  })
  it('accepted: --user-data-dir and --no-sandbox, and --use-mock-keychain only in a smoke run', () => {
    expect(RELEASE_ALLOWED_SWITCHES).toEqual(['user-data-dir', 'no-sandbox'])
    expect(acceptedSwitches(false)).toEqual(['user-data-dir', 'no-sandbox'])
    expect(acceptedSwitches(true)).toEqual(['user-data-dir', 'no-sandbox', 'use-mock-keychain'])
    // check:packaged's own starts: the engine host (check 8) and the smoke run (check 7, with macOS's own arguments).
    expect(launchDecision(facts({ switches: commandLineSwitches(['--no-sandbox', '--user-data-dir=/tmp/x']) })).refused).toEqual([])
    const smokeArgs = ['-psn_0_4242', '-ApplePersistenceIgnoreState', 'YES', '--use-mock-keychain', '--user-data-dir=/tmp/x']
    expect(launchDecision(facts({ smoke: true, switches: commandLineSwitches(smokeArgs) }))).toMatchObject({ refused: [], mockKeychain: true })
    expect(launchDecision(facts({ switches: [] }))).toEqual({ misnamedExecutable: false, refused: [], mockKeychain: false, tempUserData: false, closeDevTools: true })
  })
  it('the named switches: the DevTools protocol, V8 flags, the Node inspector, launch wrappers, the test keychain', () => {
    expect(REFUSED_SWITCHES).toEqual({
      devtoolsProtocol: ['remote-debugging-port', 'remote-debugging-pipe'],
      engineFlags: ['js-flags'],
      nodeInspector: ['inspect', 'inspect-brk', 'inspect-wait', 'inspect-port', 'debug-port', 'inspect-brk-node'],
      launchWrappers: ['renderer-cmd-prefix', 'utility-cmd-prefix', 'gpu-launcher', 'browser-subprocess-path'],
      testKeychain: ['use-mock-keychain'],
    })
    expect(new Set(ALL_REFUSED_SWITCHES).size).toBe(ALL_REFUSED_SWITCHES.length)
    for (const s of RELEASE_ALLOWED_SWITCHES) expect(ALL_REFUSED_SWITCHES, s).not.toContain(s)
  })
  it('a release build refuses every named one', () => {
    for (const s of ALL_REFUSED_SWITCHES) expect(launchDecision(facts({ switches: [s] })).refused).toEqual([s])
  })
  it('--js-flags is refused by a release build, a smoke run and a misnamed bundle; not by the e2e artifact or a dev build', () => {
    // E2 fix round 2: `--js-flags=--trace` printed each decrypted chart as the library was read.
    const trace = commandLineSwitches(['--js-flags=--trace'])
    expect(launchDecision(facts({ switches: trace })).refused).toEqual(['js-flags'])
    expect(launchDecision(facts({ smoke: true, switches: commandLineSwitches(['--no-sandbox', '--use-mock-keychain', '--js-flags=--trace']) }))).toMatchObject({
      refused: ['js-flags'],
      mockKeychain: false,
    })
    expect(launchDecision(facts({ e2eHarness: true, switches: trace })).refused).toEqual(['js-flags'])
    expect(launchDecision(facts({ isPackaged: false, switches: trace }))).toMatchObject({ misnamedExecutable: true, refused: ['js-flags'] })
    expect(launchDecision(facts({ e2eArtifact: true, switches: trace })).refused).toEqual([])
    expect(launchDecision(facts({ isPackaged: false, appFromAsar: false, switches: trace })).refused).toEqual([])
  })
  it('every other switch is refused too: the allowlist, not the named list, decides', () => {
    const unlisted = ['enable-logging', 'v', 'vmodule', 'trace-startup', 'enable-tracing', 'remote-allow-origins', 'disable-web-security', 'lang', 'disable-gpu', 'single-process']
    for (const s of unlisted) expect(ALL_REFUSED_SWITCHES, s).not.toContain(s)
    expect(launchDecision(facts({ switches: unlisted })).refused).toEqual(unlisted)
    expect(launchDecision(facts({ smoke: true, switches: ['enable-logging', 'use-mock-keychain'] })).refused).toEqual(['enable-logging'])
    // Odd shapes are refused, never let through.
    expect(launchDecision(facts({ switches: commandLineSwitches(['---inspect', '--=x', '-NSdebug']) })).refused).toEqual(['-inspect', '', 'NSdebug'])
  })
  it('an accepted switch only as spelled; a named one is reported under its own name however spelled, once', () => {
    expect(launchDecision(facts({ switches: commandLineSwitches(['--User-Data-Dir=/tmp/x', '--no_sandbox']) })).refused).toEqual(['User-Data-Dir', 'no_sandbox'])
    const odd = commandLineSwitches(['--JS_FLAGS=--trace', '--inspect_brk=0', '--Remote-Debugging-Port=0', '-js-flags=--prof'])
    expect(launchDecision(facts({ switches: odd })).refused).toEqual(['js-flags', 'inspect-brk', 'remote-debugging-port'])
    // Chromium's own reading (hasSwitch) adds the canonical name: still reported once.
    expect(launchDecision(facts({ switches: ['js-flags', 'JS_FLAGS'] })).refused).toEqual(['js-flags'])
  })
  it("Playwright's own switches are refused by a release build (why the e2e artifact exists, R4)", () => {
    const pw = commandLineSwitches(['--inspect=0', '--remote-debugging-port=0', '--user-data-dir=/tmp/x'])
    expect(launchDecision(facts({ switches: pw })).refused).toEqual(['inspect', 'remote-debugging-port'])
  })
  it('the e2e artifact (packaged, jyotishE2E) starts with them, on the test keychain', () => {
    const pw = ['remote-debugging-port', 'inspect']
    expect(launchDecision(facts({ e2eArtifact: true, switches: pw, userDataDirGiven: true }))).toEqual({ misnamedExecutable: false, refused: [], mockKeychain: true, tempUserData: false, closeDevTools: true })
  })
  it('the e2e artifact started without --user-data-dir runs on a temporary folder, never the installed library', () => {
    expect(launchDecision(facts({ e2eArtifact: true })).tempUserData).toBe(true)
    expect(launchDecision(facts({ e2eArtifact: true, userDataDirGiven: true })).tempUserData).toBe(false)
    expect(launchDecision(facts({ e2eArtifact: true, smoke: true })).tempUserData).toBe(false) // index.ts already did
  })
  it('environment variables never unlock a release build: JYOTISH_E2E=1 changes nothing', () => {
    expect(launchDecision(facts({ e2eHarness: true, switches: ['inspect'] })).refused).toEqual(['inspect'])
    expect(launchDecision(facts({ e2eHarness: true }))).toEqual({ misnamedExecutable: false, refused: [], mockKeychain: false, tempUserData: false, closeDevTools: true })
  })
  it('a release smoke run (throw-away userData) uses the test keychain and may ask for it; debugging stays refused', () => {
    expect(launchDecision(facts({ smoke: true }))).toMatchObject({ refused: [], mockKeychain: true })
    expect(launchDecision(facts({ smoke: true, switches: ['use-mock-keychain'] }))).toMatchObject({ refused: [], mockKeychain: true })
    expect(launchDecision(facts({ smoke: true, switches: ['use-mock-keychain', 'remote-debugging-pipe'] })).refused).toEqual(['remote-debugging-pipe'])
  })
  it('a refused start switches nothing on', () => {
    expect(launchDecision(facts({ smoke: true, switches: ['inspect'] }))).toMatchObject({ refused: ['inspect'], mockKeychain: false, tempUserData: false })
  })
  it('development builds refuse nothing; the e2e harness and smoke runs get the test keychain', () => {
    const dev = (o: Partial<LaunchFacts>): LaunchFacts => facts({ isPackaged: false, appFromAsar: false, switches: [...ALL_REFUSED_SWITCHES], ...o })
    expect(launchDecision(dev({}))).toEqual({ misnamedExecutable: false, refused: [], mockKeychain: false, tempUserData: false, closeDevTools: false })
    expect(launchDecision(dev({ e2eHarness: true })).mockKeychain).toBe(true)
    expect(launchDecision(dev({ smoke: true })).mockKeychain).toBe(true)
    // The D30 flag means nothing outside a packaged build.
    expect(launchDecision(dev({ e2eArtifact: true })).mockKeychain).toBe(false)
  })
  it('a bundle is packaged whatever its executable is called: an app from app.asar under the name `electron` is refused', () => {
    // E2 fix round 1: a copy of the release bundle with Contents/MacOS/Jyotish renamed (or hard-linked) to `electron`
    // keeps its CDHash, but Electron reports app.isPackaged false for it; it used to open the DevTools protocol.
    const renamed = (o: Partial<LaunchFacts>): LaunchFacts => facts({ isPackaged: false, appFromAsar: true, ...o })
    expect(launchDecision(renamed({}))).toEqual({ misnamedExecutable: true, refused: [], mockKeychain: false, tempUserData: false, closeDevTools: true })
    // The debugging switches stay refused (the decision is the release one), and nothing is switched on.
    expect(launchDecision(renamed({ switches: ['remote-debugging-port'] }))).toMatchObject({ misnamedExecutable: true, refused: ['remote-debugging-port'], mockKeychain: false })
    // Neither the e2e flag, a smoke run nor the harness variable makes it start.
    for (const o of [{ e2eArtifact: true }, { smoke: true }, { e2eHarness: true }]) {
      expect(launchDecision(renamed(o)), JSON.stringify(o)).toMatchObject({ misnamedExecutable: true, mockKeychain: false, tempUserData: false })
    }
    // The installed app (its own executable name) and the source build (no asar) are not misnamed.
    expect(launchDecision(facts({})).misnamedExecutable).toBe(false)
    expect(launchDecision(facts({ isPackaged: false, appFromAsar: false })).misnamedExecutable).toBe(false)
  })
  it('isAsarAppPath: only an app that is an .asar archive', () => {
    expect(isAsarAppPath('/Applications/Jyotish.app/Contents/Resources/app.asar')).toBe(true)
    expect(isAsarAppPath('/tmp/Copy.app/Contents/Resources/APP.ASAR')).toBe(true)
    // The source build (the project folder, or the e2e harness's build snapshot) and folder-like lookalikes are not.
    expect(isAsarAppPath('/Users/me/src/jyotish')).toBe(false)
    expect(isAsarAppPath('/tmp/app.asar.unpacked')).toBe(false)
    expect(isAsarAppPath('/tmp/app.asar/out')).toBe(false)
    expect(isAsarAppPath('')).toBe(false)
  })
  it('enforceLaunchPolicy reads the asar fact from app.getAppPath() and refuses a misnamed bundle before anything else', () => {
    const src = readFileSync(resolve('src/main/security.ts'), 'utf8')
    const body = src.slice(src.indexOf('export function enforceLaunchPolicy'))
    expect(body).toMatch(/const appFromAsar = isAsarAppPath\(app\.getAppPath\(\)\)/)
    // Every switch of the real command line goes to the decision, with Chromium's own reading of the named ones.
    expect(body).toMatch(/const onCommandLine = commandLineSwitches\(process\.argv\.slice\(1\)\)/)
    expect(body).toMatch(/switches: \[\.\.\.new Set\(\[\.\.\.onCommandLine, \.\.\.fromChromium\]\)\]/)
    expect(body).toMatch(/console\.error\(refusalMessage\(decision\.refused, smoke\)\)/)
    expect(body.indexOf('decision.misnamedExecutable')).toBeGreaterThan(0)
    expect(body.indexOf('decision.misnamedExecutable')).toBeLessThan(body.indexOf('decision.refused.length'))
  })
})

describe('readE2eFlag (D30)', () => {
  it('only a boolean true in the packaged package.json', () => {
    expect(readE2eFlag('{"name":"jyotish","jyotishE2E":true}')).toBe(true)
    for (const text of ['{"jyotishE2E":"true"}', '{"jyotishE2E":1}', '{"jyotishE2E":false}', '{}', '[true]', 'null', '{bad json', '']) expect(readE2eFlag(text), text).toBe(false)
    expect(readE2eFlag(null)).toBe(false)
  })
  it('the repository package.json never carries it (only electron-builder.e2e.yml adds it, inside the e2e asar)', () => {
    expect(readE2eFlag(readFileSync(resolve('package.json'), 'utf8'))).toBe(false)
  })
})

describe('renderer CSP (plan E2 item 5)', () => {
  const html = readFileSync(resolve('src/renderer/index.html'), 'utf8')
  const metas = [...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/g)]
  it('one policy, exactly these directives', () => {
    expect(metas).toHaveLength(1)
    const directives = Object.fromEntries(
      (metas[0]?.[1] ?? '')
        .split(';')
        .map((d) => d.trim().split(/\s+/))
        .filter((d) => d[0])
        .map(([name, ...values]) => [name, values]),
    )
    expect(directives).toEqual({
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'font-src': ["'self'"],
      'img-src': ["'self'", 'data:'],
      'object-src': ["'none'"],
      'base-uri': ["'none'"],
      'form-action': ["'none'"],
    })
  })
  it('no font is inlined: every bundled font is a file the CSS references (font-src has no data:)', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/base.css'), 'utf8')
    const srcs = [...css.matchAll(/@font-face\s*\{[^}]*src:\s*url\(([^)]*)\)/g)].map((m) => m[1] ?? '')
    expect(srcs.length).toBeGreaterThan(0)
    for (const s of srcs) expect(s, s).toMatch(/^'\.\.\/assets\/fonts\/[^']+\.woff2'$/)
  })
})

describe('electron-builder configuration (as electron-builder loads and validates it)', () => {
  const load = async (file: string): Promise<Configuration> => {
    const c = await getConfig(resolve('.'), file, null)
    await validateConfiguration(c, new DebugLogger(false))
    return c
  }
  it('release: the six fuses, hardened runtime, the entitlements file for app and helpers, ad hoc, no notarization', async () => {
    const c = await load('electron-builder.yml')
    const { EXPECTED_FUSES } = await checkPackaged()
    expect(c.electronFuses).toEqual(EXPECTED_FUSES)
    expect(c.mac).toMatchObject({
      hardenedRuntime: true,
      entitlements: 'build/entitlements.mac.plist',
      entitlementsInherit: 'build/entitlements.mac.plist',
      preAutoEntitlements: false,
      identity: '-',
      notarize: false,
    })
    expect(c.directories?.output).toBe('dist')
    expect(c.extraMetadata).toBeUndefined()
    expect(c.appId).toBe('app.jyotish.desktop')
    // Only the app folder: scripts/make-dmg.sh writes the zip and the DMG, after check:packaged passed on the folder.
    expect(c.mac?.target).toEqual([{ target: 'dir', arch: ['arm64'] }])
  })
  it('e2e artifact: extends the release, builds an app folder into dist-e2e, no fuses, the jyotishE2E flag, its own bundle id', async () => {
    const [release, e2e] = await Promise.all([load('electron-builder.yml'), load('electron-builder.e2e.yml')])
    // Its own bundle id, so LaunchServices and Spotlight never open it in place of the installed app.
    expect(e2e.appId).toBe('app.jyotish.desktop.e2e')
    expect(e2e.directories?.output).toBe('dist-e2e')
    expect(e2e.electronFuses).toBeNull()
    expect(e2e.extraMetadata).toEqual({ jyotishE2E: true })
    expect(e2e.mac?.target).toBe('dir')
    // Everything else is the release configuration.
    const rest = (c: Configuration): unknown => ({ ...c, appId: undefined, directories: undefined, electronFuses: undefined, extraMetadata: undefined, extends: undefined, mac: { ...c.mac, target: undefined } })
    expect(rest(e2e)).toEqual(rest(release))
  })
  it('the e2e:packaged script runs the artifact electron-builder.e2e.yml builds', () => {
    const scripts = (JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
    expect(scripts['dist:e2e']).toContain('--config electron-builder.e2e.yml')
    expect(scripts['e2e:packaged']).toContain('dist-e2e/mac-arm64/Jyotish.app/Contents/MacOS/Jyotish')
    expect(scripts['check:packaged']).toBe('node scripts/check-packaged.mjs')
  })
  it('entitlements: exactly allow-jit and disable-library-validation; never DYLD variables, get-task-allow or unsigned memory', async () => {
    const plist = readFileSync(resolve('build/entitlements.mac.plist'), 'utf8')
    const body = plist.replace(/<!--[\s\S]*?-->/g, '')
    const entries = [...body.matchAll(/<key>([^<]+)<\/key>\s*<(true|false)\/>/g)].map((m) => [m[1], m[2]])
    const { EXPECTED_ENTITLEMENTS } = await checkPackaged()
    expect(entries).toEqual(EXPECTED_ENTITLEMENTS.map((k) => [k, 'true']))
    expect(body).not.toMatch(/allow-dyld-environment-variables|get-task-allow|allow-unsigned-executable-memory|disable-executable-page-protection/)
  })
})

/** The exports of scripts/check-packaged.mjs that the tests use (loaded at run time: it is a plain Node script). */
interface CheckPackaged {
  EXPECTED_FUSES: Record<string, boolean>
  EXPECTED_ENTITLEMENTS: string[]
  fuseFindings(wire: Record<string | number, unknown>, options: Record<string, number | string>): string[]
  PACKAGED_FILES: string[]
  readAsarHeader(buf: Buffer): { header: string; dataOffset: number }
  asarEntry(tree: unknown, path: string): { size?: number; offset?: string; unpacked?: boolean; files?: unknown } | null
  codesignFlags(text: string): string[] | null
  isAdHocRequirement(text: string): boolean
  signatureFinding(requirementText: string, release: boolean): { ok: boolean; message: string }
  hostMetricEvents(stdout: string): Record<string, unknown>[]
  interactiveHostEvidence(stdout: string): { ready: Record<string, unknown> | null; answer: Record<string, unknown> | null }
  machOFileType(head: Buffer): string | null
  CASES: {
    name: string
    args: string[] | ((marker: string) => string[])
    env?: Record<string, string> | ((probe: string) => Record<string, string>)
    expect: string
    forbid?: RegExp
    userDataDir?: false
  }[]
  refusedSwitchesIn(stderr: string): string[] | null
  guardProfile(home: string): string
}
const checkPackaged = async (): Promise<CheckPackaged> => (await import(pathToFileURL(resolve('scripts/check-packaged.mjs')).href)) as CheckPackaged

describe('scripts/check-packaged.mjs helpers', () => {
  it('fuseFindings: the expected wire passes; each wrong, absent or unknown fuse is named', async () => {
    const { fuseFindings } = await checkPackaged()
    const fuses = (await import('@electron/fuses')) as unknown as { FuseV1Options: Record<string, number | string> }
    const opts = fuses.FuseV1Options
    const good = { version: '1', 0: 48, 1: 49, 2: 48, 3: 48, 4: 49, 5: 49, 6: 48, 7: 49, 8: 49 }
    expect(fuseFindings(good, opts)).toEqual([])
    // Electron's stock wire: RunAsNode, NODE_OPTIONS and the inspector on, integrity and asar-only off.
    const stock = { version: '1', 0: 49, 1: 48, 2: 49, 3: 49, 4: 48, 5: 48, 6: 48, 7: 49, 8: 49 }
    expect(fuseFindings(stock, opts)).toEqual([
      'RunAsNode: enabled, expected disabled',
      'EnableNodeOptionsEnvironmentVariable: enabled, expected disabled',
      'EnableNodeCliInspectArguments: enabled, expected disabled',
      'OnlyLoadAppFromAsar: disabled, expected enabled',
      'EnableEmbeddedAsarIntegrityValidation: disabled, expected enabled',
      'EnableCookieEncryption: disabled, expected enabled',
    ])
    expect(fuseFindings({ ...good, 4: 114 }, opts)).toEqual(['EnableEmbeddedAsarIntegrityValidation: state 114, expected enabled'])
    expect(fuseFindings({ version: '1', 0: 48 }, opts)).toContain('OnlyLoadAppFromAsar: absent, expected enabled')
    expect(fuseFindings(good, { ...opts, RunAsNode: 'x' })).toEqual(['RunAsNode: unknown to @electron/fuses'])
  })
  it("readAsarHeader: the header string electron-builder hashes into Info.plist, and where file data starts", async () => {
    const { readAsarHeader } = await checkPackaged()
    const json = JSON.stringify({ files: { 'package.json': { size: 2, offset: '0' } } })
    // Chromium pickles: [4][header pickle size] then [payload size][string length][string, padded to 4].
    const strLen = Buffer.byteLength(json)
    const padded = Math.ceil(strLen / 4) * 4
    const buf = Buffer.alloc(16 + padded + 2)
    buf.writeUInt32LE(4, 0)
    buf.writeUInt32LE(8 + padded, 4)
    buf.writeUInt32LE(4 + padded, 8)
    buf.writeUInt32LE(strLen, 12)
    buf.write(json, 16)
    buf.write('{}', 16 + padded)
    const { header, dataOffset } = readAsarHeader(buf)
    expect(header).toBe(json)
    expect(buf.subarray(dataOffset, dataOffset + 2).toString()).toBe('{}')
    expect(createHash('sha256').update(header).digest('hex')).toMatch(/^[0-9a-f]{64}$/)
    expect(() => readAsarHeader(Buffer.from('PK\x03\x04 not an asar at all'))).toThrow(/not an asar/)
  })
  it('asarEntry walks the header tree; PACKAGED_FILES are the main process, preload, page and package.json', async () => {
    const { asarEntry, PACKAGED_FILES } = await checkPackaged()
    const tree = { files: { 'package.json': { size: 2, offset: '0' }, out: { files: { renderer: { files: { 'index.html': { size: 9, offset: '2' } } } } } } }
    expect(asarEntry(tree, 'out/renderer/index.html')).toEqual({ size: 9, offset: '2' })
    expect(asarEntry(tree, 'package.json')).toEqual({ size: 2, offset: '0' })
    expect(asarEntry(tree, 'out/main/index.js')).toBeNull()
    expect(asarEntry(tree, 'out/renderer/index.html/x')).toBeNull()
    expect(PACKAGED_FILES).toEqual(['package.json', 'out/main/index.js', 'out/preload/index.js', 'out/renderer/index.html'])
    // The built page is what electron-vite writes from src/renderer/index.html, and package.json's main is the first.
    expect((JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { main: string }).main).toBe('out/main/index.js')
  })
  it('codesignFlags and isAdHocRequirement read codesign output', async () => {
    const { codesignFlags, isAdHocRequirement } = await checkPackaged()
    expect(codesignFlags('Identifier=app.jyotish.desktop\nCodeDirectory v=20500 size=518 flags=0x10002(adhoc,runtime) hashes=5+7 location=embedded\n')).toEqual(['adhoc', 'runtime'])
    expect(codesignFlags('CodeDirectory v=20400 size=400 flags=0x0(none) hashes=5+7 location=embedded')).toEqual(['none'])
    expect(codesignFlags('code object is not signed at all')).toBeNull()
    expect(isAdHocRequirement('Executable=/x\ndesignated => cdhash H"0123abcd"\n')).toBe(true)
    expect(isAdHocRequirement('designated => identifier "app.jyotish.desktop" and anchor apple generic and certificate leaf[subject.OU] = "ABCDE12345"')).toBe(false)
  })
  it('signatureFinding: ad hoc is required unless RELEASE=1, which requires an identity (identity "-" is a filter)', async () => {
    const { signatureFinding } = await checkPackaged()
    const adHoc = 'Executable=/x\ndesignated => cdhash H"0123abcd"\n'
    const identity = 'designated => identifier "app.jyotish.desktop" and anchor apple generic and certificate leaf[subject.CN] = "Apple Development: jean-luc@example.com (ABCDE12345)"'
    expect(signatureFinding(adHoc, false).ok).toBe(true)
    // A keychain identity whose line contains "-" (electron-builder's substring match) fails a default build.
    const picked = signatureFinding(identity, false)
    expect(picked.ok).toBe(false)
    expect(picked.message).toMatch(/keychain identity.*CSC_KEYCHAIN/)
    const releaseAdHoc = signatureFinding(adHoc, true)
    expect(releaseAdHoc.ok).toBe(false)
    expect(releaseAdHoc.message).toMatch(/^RELEASE=1: the signature is ad hoc/)
    expect(signatureFinding(identity, true).ok).toBe(true)
    // codesign's answer for an unsigned bundle is not an ad-hoc requirement either.
    expect(signatureFinding('code object is not signed at all', false).ok).toBe(false)
  })
  it('hostMetricEvents and interactiveHostEvidence read the utility hosts\' metrics lines (check 8)', async () => {
    const { hostMetricEvents, interactiveHostEvidence } = await checkPackaged()
    const ready = { event: 'ready', role: 'interactive', startupMs: 66.5, sinceForkMs: 174.3 }
    const failed = { event: 'response', role: 'interactive', channel: 'computeChart', id: 1, ok: false, code: 'TIMEOUT' }
    const answered = { event: 'response', role: 'interactive', channel: 'computeChart', id: 2, ok: true, roundTripMs: 66.4 }
    const out = [
      '[storage] saving is off (accessDenied)',
      `[engine-host:metrics] ${JSON.stringify({ event: 'ready', role: 'background', startupMs: 1, sinceForkMs: 2 })}`,
      `[engine-host:metrics] ${JSON.stringify(ready)}`,
      `[engine-host:metrics] ${JSON.stringify(failed)}`,
      `[engine-host:metrics] ${JSON.stringify(answered)}`,
      '[engine-host:metrics] {not json',
      '[engine-host:metrics] 42',
      '',
    ].join('\n')
    expect(hostMetricEvents(out)).toHaveLength(4)
    expect(interactiveHostEvidence(out)).toEqual({ ready, answer: answered })
    // Ready but no successful answer yet; nothing at all; a quoted or prefixed copy is not the host speaking.
    expect(interactiveHostEvidence(out.split('\n').slice(0, 4).join('\n'))).toEqual({ ready, answer: null })
    expect(interactiveHostEvidence('')).toEqual({ ready: null, answer: null })
    expect(hostMetricEvents(`x [engine-host:metrics] ${JSON.stringify(ready)}`)).toEqual([])
  })
  it('machOFileType: executables, libraries and bundles by their header; other files are not Mach-O', async () => {
    const { machOFileType } = await checkPackaged()
    const macho = (type: number): Buffer => {
      const b = Buffer.alloc(16)
      b.writeUInt32LE(0xfeedfacf, 0)
      b.writeUInt32LE(type, 12)
      return b
    }
    expect(machOFileType(macho(2))).toBe('execute')
    expect(machOFileType(macho(6))).toBe('dylib')
    expect(machOFileType(macho(8))).toBe('bundle')
    expect(machOFileType(Buffer.from([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('universal')
    expect(machOFileType(Buffer.from('#!/bin/sh\necho hello\n'))).toBeNull()
    // The executables of the toolchain itself.
    expect(machOFileType(readFileSync(resolve('node_modules/electron/dist/Electron.app/Contents/MacOS/Electron')).subarray(0, 16))).toBe('execute')
  })
  it('the launch cases cover every group of named switches and an unlisted one, each expecting a switch the app refuses', async () => {
    const { CASES } = await checkPackaged()
    const expected = CASES.map((c) => c.expect.replace(/^--/, ''))
    for (const [group, list] of Object.entries(REFUSED_SWITCHES)) expect(list.some((s) => expected.includes(s)), group).toBe(true)
    expect(expected.some((e) => !ALL_REFUSED_SWITCHES.includes(e))).toBe(true)
    // Each case's command line (with the --user-data-dir check-packaged adds) makes a release build refuse the switch
    // it expects, as the app reads that command line and its environment.
    const envOf = (c: (typeof CASES)[number]): Record<string, string> => (typeof c.env === 'function' ? c.env('/p.cjs') : (c.env ?? {}))
    for (const c of CASES) {
      const args = [...(typeof c.args === 'function' ? c.args('/tmp/marker') : c.args), ...(c.userDataDir === false ? [] : ['--user-data-dir=/tmp/ud'])]
      const decision = launchDecision({
        isPackaged: true,
        appFromAsar: true,
        e2eArtifact: false,
        smoke: envOf(c)['JYOTISH_SMOKE'] === '1',
        e2eHarness: false,
        switches: commandLineSwitches(args),
        userDataDirGiven: c.userDataDir !== false,
      })
      expect(decision.refused, c.name).toContain(c.expect.replace(/^--/, ''))
    }
    // The finding of E2 fix round 2, as found: --js-flags=--trace in a smoke run, whose unrefused trace held the key
    // check, the decrypted chart fields and the smoke result.
    const traced = CASES.find((c) => envOf(c)['JYOTISH_SMOKE'] === '1' && c.expect === '--js-flags')
    expect(traced?.args).toEqual(['--no-sandbox', '--use-mock-keychain', '--js-flags=--trace'])
    for (const leak of ['~str+0(0x1, #Smoke, "chart file.input.name")', '"jyotish-keycheck:0cf215c7"', '[smoke] {"ok":true}']) {
      expect(traced?.forbid?.test(leak), leak).toBe(true)
    }
    // The fuse probes: a script as Node (RunAsNode), a NODE_OPTIONS module as Node (both Node fuses) and a NODE_OPTIONS
    // module as the app.
    const asNode = CASES.filter((c) => envOf(c)['ELECTRON_RUN_AS_NODE'] === '1')
    const script = asNode.find((c) => typeof c.args === 'function')
    expect(script && typeof script.args === 'function' ? script.args('/tmp/marker') : []).toEqual([
      '--inspect-port=0',
      '-e',
      `require('fs').writeFileSync("/tmp/marker", 'ran'); process.exit(42)`,
    ])
    expect(asNode.some((c) => envOf(c)['NODE_OPTIONS'] === '--require=/p.cjs')).toBe(true)
    expect(CASES.some((c) => envOf(c)['ELECTRON_RUN_AS_NODE'] === undefined && envOf(c)['NODE_OPTIONS'] === '--require=/p.cjs')).toBe(true)
    // Node rejects an option after its script (`bad option: --user-data-dir`), so exactly the Node cases go without a
    // --user-data-dir; every case that starts as the app gets one.
    for (const c of CASES) expect(c.userDataDir === false, c.name).toBe(asNode.includes(c))
  })
  it("refusedSwitchesIn reads back the switches of security.ts's refusal line, and only from that line", async () => {
    const { refusedSwitchesIn } = await checkPackaged()
    const release = refusalMessage(['js-flags', 'enable-logging', 'v'], false)
    expect(release).toBe(
      '[security] Jyotish does not start with --js-flags, --enable-logging, --v: a release build accepts no command-line switch but --user-data-dir and --no-sandbox, as debugging, tracing and launch-wrapping switches would let another program read the chart library.',
    )
    expect(refusedSwitchesIn(`[1:ERROR:foo] --js-flags\n${release}\n`)).toEqual(['--js-flags', '--enable-logging', '--v'])
    expect(refusalMessage(['inspect'], true)).toContain('but --user-data-dir, --no-sandbox and --use-mock-keychain, as')
    expect(refusedSwitchesIn(refusalMessage(['inspect'], true))).toEqual(['--inspect'])
    // A name that is empty or holds what no switch has is quoted: one item, on one line.
    const odd = refusalMessage(['', 'a\n[security] ok', '-inspect'], false)
    expect(odd.split('\n')).toHaveLength(1)
    expect(refusedSwitchesIn(odd)).toEqual(['--""', '--"a\\n[security] ok"', '--"-inspect"'])
    // Not a refusal: another [security] line, the misnamed-executable line, or the name only elsewhere on stderr.
    expect(refusedSwitchesIn('--js-flags\n[security] Jyotish does not start from an executable named "electron": …\n')).toBeNull()
  })
  it.skipIf(process.platform !== 'darwin')('guardProfile: sandbox-exec denies the Keychain folders and the real data folder, and nothing else', async () => {
    const { guardProfile } = await checkPackaged()
    const home = realpathSync(mkdtempSync(join(tmpdir(), 'jyotish-guard-')))
    try {
      const file = (...p: string[]): string => {
        mkdirSync(join(home, ...p.slice(0, -1)), { recursive: true })
        writeFileSync(join(home, ...p), 'x')
        return join(home, ...p)
      }
      const denied = [file('Library', 'Keychains', 'login.keychain-db'), file('Library', 'Application Support', 'jyotish', 'library.json')]
      const allowed = [file('Library', 'Application Support', 'jyotish-other', 'a.json'), file('notes.txt')]
      const profile = guardProfile(home)
      expect(profile).toContain('(global-name "com.apple.SecurityServer")')
      expect(profile).toContain(JSON.stringify(join(home, 'Library', 'Application Support', 'Jyotish')))
      const read = (f: string): number | null => spawnSync('/usr/bin/sandbox-exec', ['-p', profile, '/bin/cat', f]).status
      for (const f of denied) expect(read(f), f).not.toBe(0)
      for (const f of allowed) expect(read(f), f).toBe(0)
      const write = spawnSync('/usr/bin/sandbox-exec', ['-p', profile, '/usr/bin/touch', join(home, 'Library', 'Application Support', 'jyotish', 'new')])
      expect(write.status).not.toBe(0)
      expect(existsSync(join(home, 'Library', 'Application Support', 'jyotish', 'new'))).toBe(false)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })
})
