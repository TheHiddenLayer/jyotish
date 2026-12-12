/**
 * The application menu (src/main/menu.ts; plan E2 item 3, D25): the pure template builder, packaged and unpackaged.
 * - Packaged: no Reload, Force Reload or DevTools item, and no accelerator for them, anywhere in the tree.
 * - Development: the three are there, DevTools on ⌥⌘J.
 * - Both: the role menus (app menu on macOS only), View with zoom (⌘= aliasing ⌘+) and full screen, Help with the
 *   source repository; no menu accelerator takes a chord the renderer's keymap binds (a key the page handles never
 *   reaches the menu, so a collision would make the menu item lie about its shortcut).
 * The installed menu of the running app is checked by test/e2e/steps/security.mjs.
 */
import type { MenuItemConstructorOptions } from 'electron'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { KEYMAP } from '../../src/renderer/src/shell/keymap'
import { appMenuTemplate, DEV_ONLY_ROLES, DEVTOOLS_ACCELERATOR, SOURCE_URL } from '../../src/main/menu'

type Item = MenuItemConstructorOptions

const template = (isPackaged: boolean, platform: NodeJS.Platform = 'darwin', openExternal: (url: string) => void = () => undefined): Item[] =>
  appMenuTemplate({ isPackaged, platform, openExternal })

/** Every item of the tree, depth first, with its path of labels / roles. */
function flatten(items: Item[], path: string[] = []): { item: Item; path: string }[] {
  const out: { item: Item; path: string }[] = []
  for (const item of items) {
    const name = item.label ?? item.role ?? item.type ?? '?'
    out.push({ item, path: [...path, name].join(' > ') })
    if (Array.isArray(item.submenu)) out.push(...flatten(item.submenu, [...path, name]))
  }
  return out
}

const roleOf = (i: Item): string | undefined => i.role?.toLowerCase()
const viewMenu = (t: Item[]): Item[] => {
  const v = t.find((i) => i.label === 'View')?.submenu
  if (!Array.isArray(v)) throw new Error('no View menu')
  return v
}

/**
 * Electron 45's default accelerators of the roles this menu uses, on macOS (the role table in the Electron framework:
 * lib/browser/api/menu-item-roles.ts). The e2e step reads the live ones (`getDefaultRoleAccelerator`).
 */
const ROLE_ACCELERATORS: Record<string, string> = {
  hide: 'Command+H',
  hideothers: 'Command+Alt+H',
  quit: 'CommandOrControl+Q',
  close: 'CommandOrControl+W',
  undo: 'CommandOrControl+Z',
  redo: 'Shift+CommandOrControl+Z',
  cut: 'CommandOrControl+X',
  copy: 'CommandOrControl+C',
  paste: 'CommandOrControl+V',
  pasteandmatchstyle: 'Cmd+Option+Shift+V',
  selectall: 'CommandOrControl+A',
  minimize: 'CommandOrControl+M',
  resetzoom: 'CommandOrControl+0',
  zoomin: 'CommandOrControl+Plus',
  zoomout: 'CommandOrControl+-',
  togglefullscreen: 'Control+Command+F',
  reload: 'CmdOrCtrl+R',
  forcereload: 'Shift+CmdOrCtrl+R',
  toggledevtools: 'Alt+Command+I',
}
/** The macOS expansion of the submenu roles (their items' roles). */
const ROLE_MENUS: Record<string, string[]> = {
  appmenu: ['about', 'services', 'hide', 'hideothers', 'unhide', 'quit'],
  filemenu: ['close'],
  editmenu: ['undo', 'redo', 'cut', 'copy', 'paste', 'pasteandmatchstyle', 'delete', 'selectall'],
  windowmenu: ['minimize', 'zoom', 'front'],
}

/** A chord as a canonical string: sorted modifiers (alt, ctrl, mod, shift) and the key, lower case (`alt+mod+i`). */
function canonical(chord: string, sep = '+'): string {
  const parts = chord.endsWith(`${sep}${sep}`) ? [...chord.slice(0, -2).split(sep), '+'] : chord.split(sep)
  const key = (parts.pop() ?? '').toLowerCase()
  const mods = parts.map((p) => {
    const m = p.toLowerCase()
    if (['commandorcontrol', 'cmdorctrl', 'command', 'cmd', 'mod'].includes(m)) return 'mod'
    if (['control', 'ctrl'].includes(m)) return 'ctrl'
    if (['alt', 'option'].includes(m)) return 'alt'
    return m
  })
  return [...new Set(mods)].sort().concat(key === 'plus' ? '+' : key).join('+')
}

/** Every accelerator the macOS menu answers to: explicit ones, and the role defaults of items without one. */
function menuChords(t: Item[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const { item, path } of flatten(t)) {
    const role = roleOf(item)
    const roles = role !== undefined && ROLE_MENUS[role] ? ROLE_MENUS[role] : role !== undefined ? [role] : []
    if (typeof item.accelerator === 'string') out.set(canonical(item.accelerator), path)
    else for (const r of roles) if (ROLE_ACCELERATORS[r] !== undefined) out.set(canonical(ROLE_ACCELERATORS[r]), `${path} (${r})`)
  }
  return out
}

describe('packaged build (D25)', () => {
  it('has no reload, force reload or DevTools item anywhere, nor their accelerators', () => {
    const items = flatten(template(true))
    const devRoles = DEV_ONLY_ROLES.map((r) => r.toLowerCase())
    expect(items.filter(({ item }) => devRoles.includes(roleOf(item) ?? ''))).toEqual([])
    const chords = menuChords(template(true))
    for (const c of ['mod+r', 'mod+shift+r', 'alt+mod+i', canonical(DEVTOOLS_ACCELERATOR)]) expect(chords.has(c), c).toBe(false)
    expect(JSON.stringify(template(true))).not.toMatch(/devtools|reload/i)
  })
  it('View is zoom and full screen only', () => {
    expect(viewMenu(template(true)).map((i) => [i.role ?? i.type, i.accelerator ?? null, i.visible ?? true])).toEqual([
      ['resetZoom', null, true],
      ['zoomIn', null, true],
      ['zoomIn', 'CommandOrControl+=', false],
      ['zoomOut', null, true],
      ['separator', null, true],
      ['togglefullscreen', null, true],
    ])
  })
})

describe('development build', () => {
  it('adds Reload, Force Reload and DevTools (on ⌥⌘J) after the zoom items', () => {
    const view = viewMenu(template(false))
    expect(view.slice(0, viewMenu(template(true)).length)).toEqual(viewMenu(template(true)))
    expect(view.slice(viewMenu(template(true)).length).map((i) => [i.role ?? i.type, i.accelerator ?? null])).toEqual([
      ['separator', null],
      ['reload', null],
      ['forceReload', null],
      ['toggleDevTools', 'Alt+CommandOrControl+J'],
    ])
    expect(DEVTOOLS_ACCELERATOR).toBe('Alt+CommandOrControl+J')
  })
  it('packaged and development differ only in those items', () => {
    const strip = (t: Item[]): Item[] => t.map((i) => (i.label === 'View' ? { ...i, submenu: viewMenu(t).slice(0, 6) } : i))
    expect(JSON.stringify(strip(template(false)))).toBe(JSON.stringify(template(true)))
  })
})

describe('both builds', () => {
  it('top level: app menu (macOS), File, Edit, View, Window, Help', () => {
    for (const packaged of [true, false]) {
      expect(template(packaged).map((i) => i.role ?? i.label)).toEqual(['appMenu', 'fileMenu', 'editMenu', 'View', 'windowMenu', 'help'])
      expect(template(packaged, 'linux').map((i) => i.role ?? i.label)).toEqual(['fileMenu', 'editMenu', 'View', 'windowMenu', 'help'])
    }
  })
  it('the ⌘= alias stays active while hidden (macOS acceleratorWorksWhenHidden)', () => {
    const alias = viewMenu(template(true)).find((i) => i.accelerator === 'CommandOrControl+=')
    expect(alias).toMatchObject({ role: 'zoomIn', visible: false, acceleratorWorksWhenHidden: true })
  })
  it('Help offers the source repository, opened in the system browser', () => {
    const open = vi.fn()
    const help = template(true, 'darwin', open).find((i) => i.role === 'help')?.submenu
    if (!Array.isArray(help)) throw new Error('no Help menu')
    expect(help.map((i) => i.label)).toEqual(['Jyotish on GitHub'])
    help[0]?.click?.({} as never, undefined, {} as never)
    expect(open).toHaveBeenCalledWith(SOURCE_URL)
    // The README's download link points into the same repository.
    expect(SOURCE_URL).toMatch(/^https:\/\/github\.com\//)
    expect(readFileSync(resolve('README.md'), 'utf8')).toContain(`${SOURCE_URL}/releases/latest`)
  })
  it("no menu accelerator takes a chord of the renderer's keymap", () => {
    const renderer = new Set(KEYMAP.flatMap((b) => b.keys.split(' ')).filter((k) => /(^|\+)(mod|ctrl|alt)\+/.test(k)).map((k) => canonical(k)))
    expect(renderer.has('alt+mod+i'), 'the inspector toggle is ⌥⌘I').toBe(true)
    for (const packaged of [true, false]) {
      const clashes = [...menuChords(template(packaged)).entries()].filter(([c]) => renderer.has(c))
      expect(clashes, `packaged=${packaged}`).toEqual([])
    }
  })
  it('the chord canonicaliser reads both notations alike', () => {
    expect(canonical('Alt+Command+I')).toBe(canonical('alt+mod+i'))
    expect(canonical('Shift+CmdOrCtrl+R')).toBe('mod+shift+r')
    expect(canonical('Cmd+Option+Shift+V')).toBe('alt+mod+shift+v')
    expect(canonical('CommandOrControl+Plus')).toBe('mod++')
    expect(canonical('mod++')).toBe('mod++')
    expect(canonical('Control+Command+F')).toBe('ctrl+mod+f')
  })
})
