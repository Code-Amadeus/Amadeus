import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import {
  resolveWallpaperStartupTarget,
  resolveWallpaperTargetDisplay,
  WALLPAPER_MONITOR_SETTING,
  wallpaperTargetProblem,
} from '../src/main/wallpaperTarget.ts'
import { wallpaperWindowPolicy } from '../src/main/wallpaperWindowPolicy.ts'
import {
  recoverWindowsWallpaperHostExit,
  stopWallpaperForRenderer,
  WINDOWS_WALLPAPER_STOP_TIMEOUT_MS,
  WindowsWallpaperSession,
} from '../src/main/windowsWallpaper.ts'

const source = readFileSync(new URL('../src/main/index.ts', import.meta.url), 'utf8')

function sourceBetween(start, end) {
  const first = source.indexOf(start)
  const last = source.indexOf(end, first + start.length)
  assert.ok(first >= 0 && last > first, `Cannot find main process code between ${start} and ${end}`)
  return source.slice(first, last)
}

for (const restorationSucceeds of [true, false]) {
  test(`first mount rolls back when the selected display disconnects (restoration succeeds: ${restorationSucceeds})`, async () => {
    const primary = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }
    const secondary = { id: 2, bounds: { x: 1920, y: 0, width: 2560, height: 1440 } }
    const deviceId = 'secondary-device-interface'
    const screen = new EventEmitter()
    let displays = [primary, secondary]
    let primaryLookups = 0
    screen.getAllDisplays = () => displays
    screen.getPrimaryDisplay = () => { primaryLookups++; return primary }
    screen.screenToDipRect = (_window, rect) => rect

    const launched = Promise.withResolvers()
    const mounted = Promise.withResolvers()
    const helperDone = Promise.withResolvers()
    let restorationRequested = false
    const windowsWallpaper = new WindowsWallpaperSession({
      prepare: async () => {},
      launch: (url, target) => {
        launched.resolve({ url, target })
        return {
          process: { stdin: { end: () => {
            restorationRequested = true
            if (restorationSucceeds) helperDone.resolve()
            else helperDone.reject(new Error('Recovery journal retained.'))
          } } },
          ready: mounted.promise,
          done: helperDone.promise,
        }
      },
    })
    let backendSessionActive = true
    let windowsCreated = 0
    const messages = []
    const handlers = new Map()
    const sender = {}

    runInNewContext(stripTypeScriptTypes([
      sourceBetween('function handleWindowsWallpaperHostExit(', '// window management.'),
      sourceBetween('function normalizeLocalPort(', 'function electronSliceUrl('),
      sourceBetween('function updateElectronSliceBounds(', 'function workOverlayUrl('),
      sourceBetween('function projectDotenvText(', "ipcMain.handle('electron-slice.set-shape'"),
      sourceBetween("screen.on('display-removed'", "app.on('activate'"),
    ].join('\n')), {
      app: { isPackaged: false },
      BrowserWindow: class { constructor() { windowsCreated++; throw new Error('Unexpected window') } },
      companionBridge: null,
      companionPanel: { close() {} },
      console: { error() {} },
      closeElectronCanvasWindow() {},
      desktopSettings: { snapshot: () => ({ startupValues: { [WALLPAPER_MONITOR_SETTING]: deviceId } }) },
      dialog: { showErrorBox: (_title, message) => messages.push(message) },
      electronCanvasLifecycle: { window: null },
      electronSliceWindow: null,
      electronSliceLayout: { x: 0, y: 0, width: 1, height: 1 },
      electronSliceBridgeKey: '',
      electronSlicePlacementReady: false,
      electronSliceShape: null,
      electronSliceDocumentLoaded: false,
      ensureWindowsWallpaperTray() {},
      enumerateWindowsWallpaperMonitors: async () => [{ ...secondary.bounds, deviceId, primary: false }],
      fs: { readFileSync: () => '' },
      getPythonCommand: () => 'python',
      ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
      isMainRenderer: candidate => candidate === sender,
      mainWindow: { show() {} },
      path: { join: (...parts) => parts.join('/') },
      process: { platform: 'win32', env: {} },
      PROJECT_ROOT: '',
      recoverWindowsWallpaperHostExit,
      requestBackendAction: async path => {
        assert.equal(path, '/wallpaper/stop')
        backendSessionActive = false
        return true
      },
      resolveWallpaperStartupTarget,
      resolveWallpaperTargetDisplay,
      screen,
      stopBackend: async () => assert.fail('Backend acknowledged the wallpaper stop'),
      stopElectronSliceDesktopMonitor() {},
      stopWallpaperForRenderer,
      wallpaperTargetProblem,
      wallpaperWindowPolicy,
      windowsWallpaper,
      windowsWallpaperHelperScript: () => 'helper.py',
      WINDOWS_WALLPAPER_STOP_TIMEOUT_MS,
    })

    const opening = handlers.get('electron-slice.open')({ sender }, {
      assetPort: 1234, bridgePort: 1235, graphicsProfile: 'standard', renderMaxFps: 60,
    })
    const mount = await Promise.race([
      launched.promise,
      opening.then(() => assert.fail('Wallpaper startup returned before launching the helper')),
    ])
    assert.equal(mount.target, deviceId)
    displays = [primary]
    assert.equal(screen.emit('display-removed', {}, secondary), true)
    assert.equal(backendSessionActive, true)
    assert.equal(restorationRequested, false)
    mounted.resolve()

    assert.equal(await opening, false)
    assert.equal(backendSessionActive, false)
    assert.equal(restorationRequested, true)
    assert.equal(windowsWallpaper.active, false)
    assert.equal(windowsCreated, 0)
    assert.equal(primaryLookups, 0)
    assert.ok(messages.some(message => message.includes('The wallpaper display is no longer connected.')))
    assert.equal(messages.some(message => message.includes('Recovery will resume')), !restorationSucceeds)
  })
}
