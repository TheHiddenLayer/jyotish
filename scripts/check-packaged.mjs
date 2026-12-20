#!/usr/bin/env node
/**
 * Release checks on a packaged Jyotish.app (plan E2 item 6; plan-final §5 E2 "Tests", §7 final gate).
 *
 *   npm run check:packaged                          checks dist/mac-arm64/Jyotish.app (npm run dist:mac builds it)
 *   node scripts/check-packaged.mjs <Jyotish.app>   checks another bundle
 *   RELEASE=1 npm run check:packaged                requires a Developer ID signature instead (today's ad-hoc one fails)
 *
 * Every check prints `ok` or `FAIL`; the exit code is 0 only when all pass. scripts/make-dmg.sh runs it before it
 * writes any release artifact (zip, DMG). The checks:
 *  1. Bundle: the executable, app.asar, sweph.node unpacked beside it, the ephemeris and place data.
 *  2. app.asar: the built main process, preload and page are inside; the packaged package.json's `main` is the main
 *     process and the e2e artifact's `jyotishE2E` flag (D30) is absent; the packaged page's CSP is exactly the one in
 *     src/renderer/index.html.
 *  3. ASAR integrity: Info.plist's ElectronAsarIntegrity for Resources/app.asar is the SHA-256 of the archive's
 *     header, which Electron compares at start-up (EnableEmbeddedAsarIntegrityValidation).
 *  4. Fuses, read back from the Electron framework with @electron/fuses: the six of electron-builder.yml.
 *  5. Code signature: valid (deep, strict); every executable signed with the hardened runtime and exactly the
 *     entitlements of build/entitlements.mac.plist. The designated requirement must be a `cdhash` (an ad-hoc
 *     signature): a bundle signed with a keychain identity fails, because electron-builder picked that identity up on
 *     its own (see "Building without the keychain"). With RELEASE=1 it is the other way round: the requirement must
 *     name a signing identity (a Developer ID).
 *  6. Launch policy, as child processes (not Playwright, whose launch adds its own switches): each group of named
 *     refused switches (src/main/security.ts `REFUSED_SWITCHES`), and a switch no list names (a release build accepts
 *     only `RELEASE_ALLOWED_SWITCHES`), makes the app exit with code 1 and say why, before it opens a window;
 *     `--inspect` starts no Node debugger; `--js-flags=--trace` is refused even in a smoke run, the one start that
 *     reads a library inside the guard, and no chart, key check or smoke result reaches its output (the E2 fix round 2
 *     finding: V8's trace printed every decrypted chart); ELECTRON_RUN_AS_NODE=1 does not run a script (RunAsNode
 *     fuse), nor load a NODE_OPTIONS module
 *     (both Node fuses); NODE_OPTIONS=--require loads nothing into the app (packaged Electron also ignores most
 *     NODE_OPTIONS on its own, so that case shows the outcome and the fuse read in 4 shows the fuse). Each of these
 *     cases fails on the e2e artifact (D30), whose fuses are Electron's defaults: the probe runs or a debugger listens.
 *     A copy of the bundle whose executable is renamed `electron` (same code identity; Electron then reports
 *     app.isPackaged false) is refused too, with `--remote-debugging-port=0`, and opens no DevTools protocol.
 *  7. Smoke run (JYOTISH_SMOKE=1, index.ts) under the fuses: the real bridge computes a chart and a day pañcāṅga and
 *     saves, lists, loads and deletes a chart. It starts with macOS's own arguments (`-psn_0_…`, an NSUserDefaults
 *     key and its value) beside the switches it needs, which the launch policy accepts. Smoke runs use the in-process
 *     engine (src/main/engineHost.ts
 *     `utilityHostsAvailable`), so check 8 starts the utility host. It runs with ELECTRON_RENDERER_URL set to a dead
 *     loopback URL, and the app must report that a packaged build ignores it. Its `[smoke]` line must name the
 *     `--user-data-dir` this check gives it as its userData (SCOPE C99: the caller removes it; this check does, with
 *     its temporary folder), so the run made no `jyotish-smoke-<pid>` directory of its own.
 *  8. Engine host (plan-fixes E2 item 6, E18): an ordinary start of the release app (no smoke run;
 *     JYOTISH_HOST_METRICS=1) must fork the interactive utility host from app.asar, which loads sweph.node from
 *     app.asar.unpacked and passes the Swiss Ephemeris self-test (the Sun at J2000 from the files) under the fuses and
 *     the hardened runtime (its `[engine-host:metrics]` ready event), and the host must answer the page's first
 *     request successfully (the first-run sample chart's computeChart, a `response` event with ok true). The app is
 *     told to quit as soon as both appear; its window may show for a moment.
 *
 * Safety: nothing here opens the user's library or reads the user's Keychain. Launches that must exit before `ready`
 * (6; a regressed build would get further, so they are guarded like 8) and the engine-host start (8), which opens the
 * library folder and asks safeStorage for the Keychain, run under
 * `sandbox-exec` with a profile that denies the Keychain and the app's real data folder
 * (~/Library/Application Support/jyotish), so even a regressed build could reach neither; they also get a fresh
 * --user-data-dir, except the two that start as Node, where Node would reject the switch (`bad option`) before the
 * probe could run. The smoke run (7) needs Chromium's own sandbox, so it runs unwrapped with a fresh --user-data-dir
 * and Chromium's test keychain (`--use-mock-keychain`, honoured by safeStorage; the app also switches it on for smoke
 * runs). The renamed copy (6) is an APFS clone in a temporary folder, removed afterwards.
 *
 * Building without the keychain: electron-builder 26 reads `identity: "-"` as a filter: it lists the signing
 * identities of the default keychain (`security find-identity`) and signs with the first whose line contains "-",
 * using that identity's private key; only when none matches does it sign ad hoc. To keep a build strictly ad hoc and
 * off the keychain, give it a keychain path that holds nothing:
 *   CSC_KEYCHAIN="$TMPDIR/none.keychain-db" npm run dist:mac
 * Check 5 fails a bundle that was signed with an identity anyway.
 *
 * The pure parts (`EXPECTED_FUSES`, `EXPECTED_ENTITLEMENTS`, `PACKAGED_FILES`, `fuseFindings`, `readAsarHeader`,
 * `asarEntry`, `codesignFlags`, `machOFileType`, `isAdHocRequirement`, `signatureFinding`, `CASES`,
 * `refusedSwitchesIn`, `hostMetricEvents`, `interactiveHostEvidence`) and the sandbox profile (`guardProfile`) are unit-tested in
 * test/integration/main-security.test.ts.
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** The fuses of electron-builder.yml `electronFuses` (its key names), read back from the bundle. */
export const EXPECTED_FUSES = {
  runAsNode: false,
  enableNodeOptionsEnvironmentVariable: false,
  enableNodeCliInspectArguments: false,
  onlyLoadAppFromAsar: true,
  enableEmbeddedAsarIntegrityValidation: true,
  enableCookieEncryption: true,
}

/** @electron/fuses FuseState: the byte of a fuse in the wire. */
const FUSE_STATE = { DISABLE: 48, ENABLE: 49 }

/** The entitlements of build/entitlements.mac.plist: every executable carries exactly these, all true. */
export const EXPECTED_ENTITLEMENTS = ['com.apple.security.cs.allow-jit', 'com.apple.security.cs.disable-library-validation']

/**
 * Mismatches between a fuse wire (`getCurrentFuseWire`: FuseV1Options index → state byte) and EXPECTED_FUSES, as
 * messages; `options` is @electron/fuses' FuseV1Options enum (name → index).
 */
export function fuseFindings(wire, options) {
  const out = []
  for (const [key, want] of Object.entries(EXPECTED_FUSES)) {
    const name = key[0].toUpperCase() + key.slice(1)
    const index = options[name]
    if (typeof index !== 'number') {
      out.push(`${name}: unknown to @electron/fuses`)
      continue
    }
    const got = wire[index]
    const expected = want ? FUSE_STATE.ENABLE : FUSE_STATE.DISABLE
    if (got !== expected) out.push(`${name}: ${stateName(got)}, expected ${want ? 'enabled' : 'disabled'}`)
  }
  return out
}

function stateName(b) {
  return b === FUSE_STATE.ENABLE ? 'enabled' : b === FUSE_STATE.DISABLE ? 'disabled' : b === undefined ? 'absent' : `state ${b}`
}

/**
 * The header of an asar archive (Chromium pickles: a uint32 size pickle, then the header pickle holding one string):
 * `{ header }` the header JSON text, whose SHA-256 Electron checks, and `{ dataOffset }` where file data starts.
 */
export function readAsarHeader(buf) {
  if (buf.length < 16 || buf.readUInt32LE(0) !== 4) throw new Error('not an asar archive (bad size pickle)')
  const headerPickleSize = buf.readUInt32LE(4)
  const strLen = buf.readUInt32LE(12)
  if (16 + strLen > buf.length || strLen > headerPickleSize) throw new Error('not an asar archive (header out of range)')
  return { header: buf.subarray(16, 16 + strLen).toString('utf8'), dataOffset: 8 + headerPickleSize }
}

/** Files the app cannot start or show its page without (paths inside app.asar). */
export const PACKAGED_FILES = ['package.json', 'out/main/index.js', 'out/preload/index.js', 'out/renderer/index.html']

/** The header entry of `path` (`a/b/c`) in a parsed asar header, or null. */
export function asarEntry(tree, path) {
  let node = tree
  for (const part of path.split('/')) {
    node = node?.files?.[part]
    if (node === undefined) return null
  }
  return node ?? null
}

/** The flag words of `codesign -dv` output (`flags=0x10002(adhoc,runtime)` → ['adhoc', 'runtime']), or null. */
export function codesignFlags(text) {
  const m = /^CodeDirectory .*flags=0x[0-9a-f]+\(([^)]*)\)/im.exec(text)
  return m ? m[1].split(',').filter(Boolean) : null
}

/** A designated requirement that names only a code hash: the signature is ad hoc, not a Developer ID. */
export function isAdHocRequirement(text) {
  return /designated\s*=>\s*cdhash\b/.test(text)
}

/**
 * Check 5's verdict on the kind of signature (`codesign -dr -` output): `{ ok, message }`. Without RELEASE an ad-hoc
 * signature is required (a keychain identity means electron-builder used one on its own); with RELEASE=1 a signing
 * identity is.
 */
export function signatureFinding(requirementText, release) {
  const adHoc = isAdHocRequirement(requirementText)
  if (release) {
    return adHoc
      ? { ok: false, message: 'RELEASE=1: the signature is ad hoc (designated requirement is a cdhash); sign with a Developer ID' }
      : { ok: true, message: 'RELEASE=1: signed with an identity' }
  }
  return adHoc
    ? { ok: true, message: 'ad-hoc signature (designated requirement is a cdhash; RELEASE=1 requires a Developer ID instead)' }
    : {
        ok: false,
        message:
          'signed with a keychain identity, not ad hoc: electron-builder took it from the keychain (identity "-" is a filter); build with CSC_KEYCHAIN="$TMPDIR/none.keychain-db", or set RELEASE=1 for a Developer ID release',
      }
}

/**
 * The utility hosts' `[engine-host:metrics] {json}` events in a run's stdout (src/main/engineHost.ts, printed with
 * JYOTISH_HOST_METRICS=1), whole lines only, in order.
 */
export function hostMetricEvents(stdout) {
  const events = []
  for (const line of stdout.split('\n')) {
    const m = /^\[engine-host:metrics\] (\{.*\})\s*$/.exec(line)
    if (!m) continue
    try {
      const e = JSON.parse(m[1])
      if (e !== null && typeof e === 'object' && typeof e.event === 'string') events.push(e)
    } catch {
      // not a metrics line after all
    }
  }
  return events
}

/** Check 8's evidence in a run's stdout: the interactive host's ready event and its first successful answer. */
export function interactiveHostEvidence(stdout) {
  const events = hostMetricEvents(stdout).filter((e) => e.role === 'interactive')
  return { ready: events.find((e) => e.event === 'ready') ?? null, answer: events.find((e) => e.event === 'response' && e.ok === true) ?? null }
}

const MH_TYPES = { 2: 'execute', 6: 'dylib', 8: 'bundle' }

/** The Mach-O file type of a file's first bytes (thin 64-bit; universal files report their first slice), or null. */
export function machOFileType(head) {
  if (head.length < 16) return null
  if (head.readUInt32LE(0) === 0xfeedfacf) return MH_TYPES[head.readUInt32LE(12)] ?? 'other'
  if (head.readUInt32BE(0) === 0xcafebabe) return 'universal'
  return null
}

/**
 * Launch-policy cases (check 6). `args` go after the executable, then a fresh `--user-data-dir` unless `userDataDir` is
 * false; `env` goes on top of a clean environment. Every case must exit with code 1, print `expect` on stderr, never
 * print `forbid` (on either stream), and never create the marker file (`args(marker)` scripts and the `env(probe)`
 * module write it).
 */
export const CASES = [
  { name: '--inspect', args: ['--inspect=0'], expect: '--inspect', forbid: /Debugger listening/ },
  { name: '--inspect-brk', args: ['--inspect-brk=0'], expect: '--inspect-brk', forbid: /Debugger listening/ },
  { name: '--remote-debugging-port', args: ['--remote-debugging-port=0'], expect: '--remote-debugging-port', forbid: /DevTools listening/ },
  { name: '-remote-debugging-port (one dash)', args: ['-remote-debugging-port=0'], expect: '--remote-debugging-port', forbid: /DevTools listening/ },
  { name: '--remote-debugging-pipe', args: ['--remote-debugging-pipe'], expect: '--remote-debugging-pipe', pipes: true },
  { name: '--js-flags=--trace', args: ['--js-flags=--trace'], expect: '--js-flags' },
  {
    name: '--js-flags=--trace in a smoke run (a library round trip on the test keychain)',
    // E2 fix round 2: V8's --trace printed each decrypted chart's fields and the key check to stdout as the library
    // was read. A smoke run reads a library inside the guard (Chromium's test keychain; --no-sandbox, as Chromium's
    // sandbox cannot start inside sandbox-exec): unrefused, its trace holds these strings, and its result line.
    env: { JYOTISH_SMOKE: '1' },
    args: ['--no-sandbox', '--use-mock-keychain', '--js-flags=--trace'],
    expect: '--js-flags',
    forbid: /jyotish-keycheck|chart file\.|\[smoke\]/,
  },
  { name: 'a switch no list names (--enable-logging=stderr --v=1)', args: ['--enable-logging=stderr', '--v=1'], expect: '--enable-logging' },
  { name: '--renderer-cmd-prefix', args: ['--renderer-cmd-prefix=/usr/bin/true'], expect: '--renderer-cmd-prefix' },
  { name: '--use-mock-keychain (no smoke run)', args: ['--use-mock-keychain'], expect: '--use-mock-keychain' },
  {
    name: 'ELECTRON_RUN_AS_NODE=1 -e (RunAsNode fuse)',
    env: { ELECTRON_RUN_AS_NODE: '1' },
    // As Node, `--inspect-port` is a valid option and the script writes the marker and exits 42; as the app it is a
    // refused switch. No --user-data-dir: Node rejects an option after the script (exit 9) and the probe would not run.
    args: (marker) => ['--inspect-port=0', '-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran'); process.exit(42)`],
    expect: '--inspect-port',
    userDataDir: false,
  },
  {
    name: 'ELECTRON_RUN_AS_NODE=1 NODE_OPTIONS=--require (both Node fuses)',
    // As Node, NODE_OPTIONS is honoured and the module writes the marker before the script exits 42.
    env: (probe) => ({ ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: `--require=${probe}` }),
    args: ['--inspect-port=0', '-e', 'process.exit(42)'],
    expect: '--inspect-port',
    userDataDir: false,
  },
  {
    name: 'NODE_OPTIONS=--require (as the app)',
    env: (probe) => ({ NODE_OPTIONS: `--require=${probe}` }),
    args: ['--inspect-port=0'],
    expect: '--inspect-port',
  },
]

/**
 * The switches named by a refused start's `[security] Jyotish does not start with --a, --b: …` line on stderr
 * (src/main/security.ts `refusalMessage`), as written there (`--a`), or null when no line says so.
 */
export function refusedSwitchesIn(stderr) {
  for (const line of stderr.split('\n')) {
    const m = /^\[security\] Jyotish does not start with (.+?): a release build /.exec(line)
    if (m) return m[1].split(', ')
  }
  return null
}

/**
 * A sandbox profile that denies the Keychain (its daemons and its files) and the app's real data folder: Electron names
 * it after package.json (`jyotish`; both spellings are listed, as the profile matches paths case-sensitively). `home`
 * must be a real path (no symlinks): the sandbox matches resolved paths.
 */
export function guardProfile(home) {
  const support = join(home, 'Library', 'Application Support')
  const denied = [join(home, 'Library', 'Keychains'), '/Library/Keychains', join(support, 'jyotish'), join(support, 'Jyotish')]
  return `(version 1)
(allow default)
(deny mach-lookup
  (global-name "com.apple.SecurityServer")
  (global-name "com.apple.securityd")
  (global-name "com.apple.securityd.xpc")
  (global-name "com.apple.securityd.system")
  (global-name "com.apple.security.agent")
  (global-name "com.apple.security.authhost"))
(deny file-read* file-write*${denied.map((p) => ` (subpath ${JSON.stringify(p)})`).join('')})
`
}

/** The inherited environment without anything that changes how the app starts. */
function cleanEnv() {
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (/^(ELECTRON_|JYOTISH_)/.test(k) || k === 'NODE_OPTIONS') delete env[k]
  return env
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts })
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '', error: r.error }
}

/** How much of each output stream a run keeps: an unrefused `--js-flags=--trace` writes hundreds of megabytes. */
const KEPT_OUTPUT = 8 * 1024 * 1024

/** How much of a stream's previous output a `forbid` search also covers, for a match split between two reads. */
const FORBID_OVERLAP = 1024

/**
 * Run the app: resolves { code, signal, out, err, timedOut, stopped, forbidden }; `out` and `err` hold the first
 * KEPT_OUTPUT characters of each stream. With `until(out, err)`, the app is stopped (SIGTERM, then SIGKILL after 10 s)
 * as soon as its output satisfies it, and `stopped` is true. With `forbid` (a RegExp without flags), `forbidden` is its
 * first match in either stream, searched as the output arrives and all of it, beyond KEPT_OUTPUT too; otherwise null.
 */
function launch(exe, args, { env, wrap, pipes = false, timeoutMs, until, forbid }) {
  return new Promise((res) => {
    const [cmd, argv] = wrap ? ['/usr/bin/sandbox-exec', ['-f', wrap, exe, ...args]] : [exe, args]
    const child = spawn(cmd, argv, { env, stdio: pipes ? ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] : ['ignore', 'pipe', 'pipe'] })
    const kept = { out: '', err: '' }
    const tail = { out: '', err: '' }
    let forbidden = null
    let timedOut = false
    let stopped = false
    let killTimer = null
    const stop = () => {
      if (stopped) return
      stopped = true
      child.kill('SIGTERM')
      killTimer = setTimeout(() => child.kill('SIGKILL'), 10_000)
    }
    const take = (stream, text) => {
      if (forbid && forbidden === null) {
        const window = tail[stream] + text
        forbidden = forbid.exec(window)?.[0] ?? null
        tail[stream] = window.slice(-FORBID_OVERLAP)
      }
      if (kept[stream].length < KEPT_OUTPUT) kept[stream] += text.slice(0, KEPT_OUTPUT - kept[stream].length)
      if (until && !stopped && until(kept.out, kept.err)) stop()
    }
    // Decoded as UTF-8 across reads (a character split between two chunks stays whole).
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (d) => take('out', d))
    child.stderr.on('data', (d) => take('err', d))
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, timeoutMs)
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      if (killTimer) clearTimeout(killTimer)
      res({ code, signal, out: kept.out, err: kept.err, timedOut, stopped, forbidden })
    })
  })
}

/** The pids of processes whose command line contains `needle` (a unique temporary path). */
function processesWith(needle) {
  const r = run('/bin/ps', ['-axww', '-o', 'pid=,command='])
  return r.out
    .split('\n')
    .filter((l) => l.includes(needle))
    .map((l) => Number(l.trim().split(/\s+/)[0]))
    .filter((pid) => Number.isInteger(pid) && pid !== process.pid)
}

/**
 * Waits up to 5 s for the processes started on `needle` (helpers outlive the app's main process for a moment), then
 * kills any still there; resolves with how many it had to kill.
 */
async function reap(needle) {
  for (let i = 0; i < 20 && processesWith(needle).length > 0; i++) await new Promise((r) => setTimeout(r, 250))
  const left = processesWith(needle)
  for (const pid of left) {
    try {
      process.kill(pid, 'SIGKILL')
    } catch {
      // gone already
    }
  }
  return left.length
}

/** A copy of an app bundle in `dir`: an APFS clone where the volume allows it (instant), else a full copy. */
function copyBundle(app, dir) {
  const dest = join(dir, 'Copy.app')
  if (run('/bin/cp', ['-cR', app, dest]).code !== 0) {
    rmSync(dest, { recursive: true, force: true })
    const d = run('/usr/bin/ditto', [app, dest])
    if (d.code !== 0) throw new Error(`cannot copy the bundle: ${d.err.trim()}`)
  }
  return dest
}

/** Every regular file under `dir` (no symlinks followed). */
function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.isFile()) out.push(p)
  }
  return out
}

function head(file, n = 16) {
  const fd = openSync(file, 'r')
  try {
    const b = Buffer.alloc(n)
    readSync(fd, b, 0, n, 0)
    return b
  } finally {
    closeSync(fd)
  }
}

async function main() {
  const app = resolve(process.argv[2] ?? join(ROOT, 'dist', 'mac-arm64', 'Jyotish.app'))
  const release = process.env['RELEASE'] === '1'
  const failures = []
  const check = (ok, msg) => {
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}`)
    if (!ok) failures.push(msg)
    return ok
  }
  const section = (t) => console.log(`- ${t}`)
  console.log(`check:packaged ${relative(process.cwd(), app) || app}${release ? ' (RELEASE=1)' : ''}`)
  if (process.platform !== 'darwin') {
    console.error('check:packaged: macOS only')
    process.exit(1)
  }
  if (!existsSync(app) || !statSync(app).isDirectory() || !app.endsWith('.app')) {
    console.error(`check:packaged: ${app} is not an app bundle (npm run dist:mac builds dist/mac-arm64/Jyotish.app)`)
    process.exit(1)
  }
  const tmp = mkdtempSync(join(tmpdir(), 'jyotish-check-packaged-'))
  try {
    // 1. Bundle
    section('bundle')
    const plistRun = run('/usr/bin/plutil', ['-convert', 'json', '-o', '-', join(app, 'Contents', 'Info.plist')])
    const plist = plistRun.code === 0 ? JSON.parse(plistRun.out) : {}
    check(plistRun.code === 0, 'Info.plist reads')
    check(plist.CFBundleIdentifier === 'app.jyotish.desktop', `bundle id ${plist.CFBundleIdentifier}`)
    const exe = join(app, 'Contents', 'MacOS', plist.CFBundleExecutable ?? 'Jyotish')
    const res = join(app, 'Contents', 'Resources')
    const asarPath = join(res, 'app.asar')
    const ephe = join(res, 'resources', 'ephe')
    for (const [what, p] of [
      ['executable', exe],
      ['app.asar', asarPath],
      ['sweph.node outside the archive (native code cannot load from asar)', join(res, 'app.asar.unpacked', 'node_modules', 'sweph', 'prebuilds', 'darwin-arm64', 'sweph.node')],
      ['place data', join(res, 'resources', 'geo', 'places.json')],
    ]) {
      check(existsSync(p), `${what}: ${relative(app, p)}`)
    }
    const se1 = existsSync(ephe) ? readdirSync(ephe).filter((f) => f.endsWith('.se1')) : []
    check(se1.length > 0, `Swiss Ephemeris files: ${se1.length} in ${relative(app, ephe)}`)
    if (!existsSync(asarPath) || !existsSync(exe)) throw new Error('the bundle is incomplete; later checks need the executable and app.asar')

    // 2. Packaged package.json, 3. ASAR integrity
    section('app.asar')
    const asar = readFileSync(asarPath)
    const { header, dataOffset } = readAsarHeader(asar)
    const tree = JSON.parse(header)
    const text = (path) => {
      const e = asarEntry(tree, path)
      return e && !e.unpacked && typeof e.size === 'number' ? asar.subarray(dataOffset + Number(e.offset), dataOffset + Number(e.offset) + e.size).toString('utf8') : null
    }
    for (const f of PACKAGED_FILES) check(asarEntry(tree, f) !== null, `app.asar holds ${f}`)
    const pkgText = text('package.json')
    const pkg = pkgText === null ? null : JSON.parse(pkgText)
    check(pkg !== null && pkg.main === 'out/main/index.js', `package.json main: ${pkg?.main}`)
    check(pkg !== null && !('jyotishE2E' in pkg), pkg !== null && 'jyotishE2E' in pkg ? 'package.json carries the e2e artifact flag jyotishE2E (D30): this is not a release bundle' : 'package.json has no e2e artifact flag (D30)')
    const csp = (html) => /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(html ?? '')?.[1] ?? null
    const packagedCsp = csp(text('out/renderer/index.html'))
    const sourceCsp = csp(existsSync(join(ROOT, 'src', 'renderer', 'index.html')) ? readFileSync(join(ROOT, 'src', 'renderer', 'index.html'), 'utf8') : null)
    check(packagedCsp !== null && packagedCsp === sourceCsp && !/unsafe-eval|font-src[^;]*data:/.test(packagedCsp), `the packaged page's CSP is src/renderer/index.html's: ${packagedCsp}`)
    const integrity = plist.ElectronAsarIntegrity?.['Resources/app.asar']
    const digest = createHash('sha256').update(header).digest('hex')
    check(integrity?.algorithm === 'SHA256' && integrity.hash === digest, `Info.plist ElectronAsarIntegrity matches the archive header (${digest.slice(0, 16)}…)`)

    // 4. Fuses
    section('fuses')
    const fuses = await import('@electron/fuses')
    const wire = await fuses.getCurrentFuseWire(app)
    const fuseIssues = fuseFindings(wire, fuses.FuseV1Options)
    for (const [key, want] of Object.entries(EXPECTED_FUSES)) {
      const name = key[0].toUpperCase() + key.slice(1)
      const issue = fuseIssues.find((f) => f.startsWith(`${name}:`))
      check(issue === undefined, issue ?? `${name} ${want ? 'enabled' : 'disabled'}`)
    }

    // 5. Code signature
    section('code signature')
    const verify = run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
    check(verify.code === 0, `codesign --verify --deep --strict${verify.code === 0 ? '' : `: ${verify.err.trim()}`}`)
    const machO = walk(join(app, 'Contents'))
      .map((f) => ({ f, type: machOFileType(head(f)) }))
      .filter((x) => x.type !== null)
    const executables = machO.filter((x) => x.type === 'execute' || x.type === 'universal')
    check(executables.some((x) => x.f === exe) && executables.length >= 2, `${executables.length} executables, ${machO.length - executables.length} libraries and modules`)
    for (const { f } of executables) {
      const rel = relative(app, f)
      const dv = run('/usr/bin/codesign', ['-dv', '--verbose=2', f])
      const flags = codesignFlags(dv.err)
      const ent = run('/usr/bin/codesign', ['-d', '--entitlements', '-', '--xml', f])
      const entJson = ent.code === 0 && ent.out.trim() ? run('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '-'], { input: ent.out }) : null
      const ents = entJson && entJson.code === 0 ? JSON.parse(entJson.out) : {}
      const keys = Object.keys(ents).sort()
      const exact = JSON.stringify(keys) === JSON.stringify([...EXPECTED_ENTITLEMENTS].sort()) && keys.every((k) => ents[k] === true)
      check(flags !== null && flags.includes('runtime') && exact, `${rel}: ${flags === null ? 'unsigned' : `flags ${flags.join(',')}`}; entitlements ${keys.map((k) => k.replace('com.apple.security.cs.', '')).join(', ') || 'none'}`)
    }
    const dr = run('/usr/bin/codesign', ['-dr', '-', app])
    const sig = signatureFinding(dr.out + dr.err, release)
    check(sig.ok, sig.message)

    // 6. Launch policy
    section('launch policy (child processes)')
    const home = (() => {
      try {
        return realpathSync(process.env['HOME'] ?? '')
      } catch {
        return ''
      }
    })()
    const sandbox = existsSync('/usr/bin/sandbox-exec') && home !== '' ? join(tmp, 'guard.sb') : null
    if (sandbox) writeFileSync(sandbox, guardProfile(home))
    else console.log('  note sandbox-exec or HOME is missing: the launch cases run without the Keychain guard')
    const probe = join(tmp, 'node-options-probe.cjs')
    for (const [i, c] of CASES.entries()) {
      if (c.userDataDir === false && !sandbox) {
        check(false, `${c.name}: not run, it has no --user-data-dir and only the sandbox profile keeps it from the real library`)
        continue
      }
      const marker = join(tmp, `marker-${i}`)
      writeFileSync(probe, `require('fs').writeFileSync(${JSON.stringify(marker)}, 'loaded')\n`)
      const ud = c.userDataDir === false ? null : mkdtempSync(join(tmp, 'ud-'))
      const args = [...(typeof c.args === 'function' ? c.args(marker) : c.args), ...(ud === null ? [] : [`--user-data-dir=${ud}`])]
      const env = { ...cleanEnv(), ...(typeof c.env === 'function' ? c.env(probe) : (c.env ?? {})) }
      const r = await launch(exe, args, { env, wrap: sandbox, pipes: c.pipes, timeoutMs: 20_000, forbid: c.forbid })
      // A regressed build gets past the check and may leave helper processes, which carry the --user-data-dir.
      if (ud !== null) await reap(ud)
      const refused = refusedSwitchesIn(r.err)
      const said = refused !== null && refused.includes(c.expect)
      const ran = existsSync(marker)
      const ok = !r.timedOut && r.code === 1 && said && r.forbidden === null && !ran
      const why = r.timedOut
        ? 'did not exit within 20 s'
        : ran
          ? 'the probe ran (fuse not applied)'
          : r.forbidden !== null
            ? `printed ${JSON.stringify(r.forbidden)}`
            : !said
              ? refused === null
                ? 'no [security] refusal on stderr'
                : `the refusal names ${refused.join(', ')}, not ${c.expect}`
              : `exit ${r.code ?? r.signal}`
      check(ok, `${c.name}: ${ok ? 'exit 1, refused before start-up' : why}`)
    }
    // A renamed executable: same code identity, but Electron reports app.isPackaged false for `electron`.
    if (!sandbox) check(false, 'executable renamed "electron": not run, only the sandbox profile keeps it from the Keychain')
    else {
      const copyDir = mkdtempSync(join(tmp, 'renamed-'))
      const copy = copyBundle(app, copyDir)
      const renamed = join(copy, 'Contents', 'MacOS', 'electron')
      const moved = run('/bin/mv', [join(copy, 'Contents', 'MacOS', plist.CFBundleExecutable ?? 'Jyotish'), renamed])
      if (moved.code !== 0) check(false, `executable renamed "electron": cannot rename (${moved.err.trim()})`)
      else {
        const ud = mkdtempSync(join(tmp, 'ud-'))
        const r = await launch(renamed, ['--remote-debugging-port=0', `--user-data-dir=${ud}`], { env: cleanEnv(), wrap: sandbox, timeoutMs: 20_000 })
        await reap(ud)
        const said = /\[security\] Jyotish does not start from an executable named "electron"/.test(r.err)
        const devtools = /DevTools listening/.test(r.err + r.out)
        const ok = !r.timedOut && r.code === 1 && said && !devtools
        check(
          ok,
          `executable renamed "electron" (app.isPackaged false, same code identity), --remote-debugging-port=0: ${ok ? 'exit 1, refused before start-up, no DevTools protocol' : r.timedOut ? 'did not exit within 20 s' : devtools ? 'the DevTools protocol listened' : !said ? `no [security] refusal on stderr (exit ${r.code ?? r.signal})` : `exit ${r.code ?? r.signal}`}`,
        )
      }
      rmSync(copyDir, { recursive: true, force: true })
    }

    // 7. Smoke run (in-process engine; check 8 starts the utility host)
    section('smoke run (bridge and storage; the in-process engine)')
    const smokeData = mkdtempSync(join(tmp, 'ud-'))
    // macOS's own arguments (a process serial number, an NSUserDefaults key and its value) beside the accepted switches.
    const macOsArgs = ['-psn_0_4242', '-ApplePersistenceIgnoreState', 'YES']
    const smoke = await launch(exe, [...macOsArgs, '--use-mock-keychain', `--user-data-dir=${smokeData}`], {
      env: { ...cleanEnv(), JYOTISH_SMOKE: '1', ELECTRON_RENDERER_URL: 'http://127.0.0.1:9/' },
      timeoutMs: 120_000,
    })
    const line = smoke.out.split('\n').find((l) => l.startsWith('[smoke] '))
    let result = null
    try {
      result = line ? JSON.parse(line.slice('[smoke] '.length)) : null
    } catch {
      result = null
    }
    const smokeRefused = refusedSwitchesIn(smoke.err)
    check(
      !smoke.timedOut && smoke.code === 0 && result?.ok === true,
      `smoke run with ${macOsArgs.join(' ')} --use-mock-keychain --user-data-dir: ${smoke.timedOut ? 'timed out' : `exit ${smoke.code ?? smoke.signal}`}${result ? `, ok ${result.ok}${result.error ? `, ${result.error}` : ''}` : smokeRefused ? `, refused ${smokeRefused.join(', ')}` : ', no [smoke] line'}`,
    )
    const chart = result?.result?.chart
    check(chart !== undefined && Number.isInteger(chart.lagnaSign) && Number.isInteger(chart.moonNak), `a chart computed through the bridge (Lagna sign ${chart?.lagnaSign}, Moon nakṣatra ${chart?.moonNak})`)
    check(result?.result?.storage?.loaded === true && result?.result?.storage?.after === 0, 'save, list, load and delete through the bridge')
    const tithis = result?.result?.dayPanchanga
    check(Number.isInteger(tithis) && tithis > 0, `a day pañcāṅga through the bridge (${typeof tithis === 'string' ? tithis : `${tithis} tithi spans`})`)
    check(/ELECTRON_RENDERER_URL is ignored by a packaged build/.test(smoke.err), 'the packaged build ignored ELECTRON_RENDERER_URL (it said so on stderr)')
    // The run's throw-away userData (src/main/smokeDir.ts, SCOPE C99), named in its line: the directory given by
    // --user-data-dir, which this check removes with its temporary folder.
    const smokeDir = typeof result?.userData === 'string' ? result.userData : null
    check(smokeDir === smokeData, `the smoke run used the --user-data-dir it was given as its userData (${smokeDir ?? 'the [smoke] line names none'})`)
    if (failures.length > 0 && !result?.ok) console.log(smoke.err.split('\n').slice(-20).join('\n'))

    // 8. Engine host: the utility host of an ordinary start, under the fuses
    section('engine host (utilityProcess, release fuses)')
    if (!sandbox) check(false, 'utility host start: not run, only the sandbox profile keeps an ordinary start from the Keychain and the library')
    else {
      const hostData = mkdtempSync(join(tmp, 'ud-'))
      // --no-sandbox: Chromium's own sandbox cannot start inside sandbox-exec (its renderer, GPU and network helpers
      // fail with "Failed to initialize sandbox", and the GPU process's failures end the app); the outer profile is
      // the guard here. The utility host runs outside Chromium's sandbox in every build, so its start is unchanged.
      const host = await launch(exe, ['--no-sandbox', `--user-data-dir=${hostData}`], {
        env: { ...cleanEnv(), JYOTISH_E2E: '1', JYOTISH_HOST_METRICS: '1' },
        wrap: sandbox,
        timeoutMs: 60_000,
        until: (out, err) => {
          const ev = interactiveHostEvidence(out)
          return (ev.ready !== null && ev.answer !== null) || /\[main\] cannot start/.test(err)
        },
      })
      const leftover = await reap(hostData)
      const { ready, answer } = interactiveHostEvidence(host.out)
      const fatal = /\[main\] cannot start[^\n]*/.exec(host.err)?.[0]
      const ended = fatal ?? (host.timedOut ? 'nothing within 60 s' : `the app exited (${host.code ?? host.signal})`)
      check(
        ready !== null && fatal === undefined,
        ready !== null
          ? `the interactive utility host started from app.asar, loaded sweph.node and passed the Swiss Ephemeris self-test (ready ${Math.round(ready.sinceForkMs)} ms after fork)`
          : `no utility host ready event: ${ended}`,
      )
      check(
        answer !== null && fatal === undefined,
        answer !== null
          ? `the utility host answered the page's first request (${answer.channel}, ok, ${Math.round(answer.roundTripMs)} ms round trip)`
          : `no successful answer from the utility host: ${host.stopped ? 'stopped' : ended}`,
      )
      check(leftover === 0, `the app and its helper processes quit when told to${leftover ? ` (killed ${leftover} left behind)` : ''}`)
      if (ready === null || answer === null) console.log((host.err + host.out).split('\n').slice(-20).join('\n'))
    }
  } catch (e) {
    check(false, `check:packaged stopped: ${e instanceof Error ? e.message : String(e)}`)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(failures.length === 0 ? '\ncheck:packaged PASSED' : `\ncheck:packaged FAILED: ${failures.length} check${failures.length === 1 ? '' : 's'}`)
  process.exit(failures.length === 0 ? 0 : 1)
}

const invoked = process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (invoked) await main()
