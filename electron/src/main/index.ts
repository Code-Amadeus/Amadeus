/**
 * Electron main process - spawns Python backend and creates the app window.
 */

import { app, BrowserWindow, Menu, Notification, WebContentsView, dialog, ipcMain, screen, shell } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { randomBytes } from 'crypto'
import http from 'http'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { CompanionPanel } from './companionPanel.js'
import { companionPortraitStatus } from './companionPortraits.js'
import { projectPythonCommand } from './pythonRuntime.js'
import { bundledDictionaryEnvironment } from './bundledDictionary.js'
import {
  DesktopSettingsStore,
  type DesktopSettingsUpdate,
  type McpConnectionUpdate,
} from './desktopSettings.js'
import { ChatAvatarStore, type ChatAvatarRole } from './chatAvatars.js'
import {
  WallpaperCanvasLifecycle,
  wallpaperShapeSender,
} from './wallpaperCanvasLifecycle.js'
import { desktopPointHitsWindowRegions } from './wallpaperHitTesting.js'
import { wallpaperWindowPolicy } from './wallpaperWindowPolicy.js'
import { isWallpaperStartup } from './startupMode.js'
import { managesWindowsWallpaper, recoverWindowsWallpaperHostExit, WINDOWS_WALLPAPER_STOP_TIMEOUT_MS, stopWallpaperForRenderer, WindowsWallpaperSession, windowsWallpaperDependencies } from './windowsWallpaper.js'
import { enumerateWindowsWallpaperMonitors, resolveWallpaperStartupTarget, resolveWallpaperTargetDisplay, wallpaperMonitorOptions, wallpaperTargetProblem, windowsWallpaperHelperScript } from './wallpaperTarget.js'
import { WindowsWallpaperTray } from './windowsWallpaperTray.js'
import { ApplicationLifecycle } from './appLifecycle.js'
import { markBackendCleanupUnconfirmed, prepareBackendCleanup, resolveBackendProjectRoot, stopOwnedBackend, verifyPreviousBackendCleanup } from './backendProcessTree.js'
import { applicationMenuTemplate } from './applicationMenu.js'
import { defaultMpsFallbackEnvironment } from './mpsFallbackPolicy.js'
import { auipStoragePartition } from './auipStorage.js'
import { BackendStartupExitError, backendStartupFailure, recoverCharacterStartup, waitForBackendReadiness } from './backendStartup.js'
import { startupCharacterSelection, type BackendStartupFailure } from '../shared/characterStartup.js'
import { desktopCatalogFields } from '../shared/configCatalog.js'
import { startupValue } from '../shared/startupSettings.js'
import { ExtensionInstaller, ExtensionPackageHelper, ExtensionChangeCancelled } from './extensions.js'
import { EXTENSIONS_ENV } from './desktopSettings.js'
import type { ExtensionRemovalOptions, ExtensionUpdate } from '../shared/extensions.js'
import { extensionDisclosure } from '../shared/extensions.js'
import { ExtensionCatalog } from './extensionCatalog.js'
import { ExtensionUpdateBoundary, localPortIsClosed } from './extensionUpdates.js'
import { usesScheduledExtensionUpdates } from '../shared/extensionCatalog.js'
import { ExtensionThemeResources } from './extensionThemes.js'
import { developmentServer, isDevelopmentRendererUrl } from './developmentServer.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PROJECT_ROOT = path.join(__dirname, '..', '..', '..')
const ELECTRON_ROOT = path.join(__dirname, '..', '..')
const USER_DATA_DIR = process.env.AMADEUS_ELECTRON_USER_DATA_DIR
  ? path.resolve(process.env.AMADEUS_ELECTRON_USER_DATA_DIR)
  : path.join(PROJECT_ROOT, '.electron-user-data')
const BACKEND_CLEANUP_STATE = path.join(USER_DATA_DIR, 'backend-cleanup.json')
const CACHE_DIR = process.env.AMADEUS_ELECTRON_CACHE_DIR
  ? path.resolve(process.env.AMADEUS_ELECTRON_CACHE_DIR)
  : path.join(PROJECT_ROOT, '.electron-cache')
const APP_ICON_PATH = path.join(PROJECT_ROOT, 'assets', 'icons', 'app', 'app_icon.ico')
// Keep the static checker separate from the externally supplied backend runtime.
const EXTENSION_HOST_ROOT = app.isPackaged ? path.join(process.resourcesPath, 'extension-host') : PROJECT_ROOT
const extensionPackageHelper = new ExtensionPackageHelper(EXTENSION_HOST_ROOT, getPythonCommand, process.env)
const desktopSettings = new DesktopSettingsStore(
  path.join(USER_DATA_DIR, 'settings.json'),
  path.join(PROJECT_ROOT, '.env'),
  process.platform,
  extensionPackageHelper.validateRecord,
)
const scheduledExtensionUpdates = usesScheduledExtensionUpdates(process.platform)
const extensionRecoveryIdle = async () => !pythonProcess && !backendOwned && !backendStarting && !backendStopping
  && !applicationLifecycle.isQuitting && await localPortIsClosed(BACKEND_PORT)
const extensionUpdateBoundary = new ExtensionUpdateBoundary(async () => await extensionRecoveryIdle()
  && extensionCleanupConfirmed && await verifyPreviousBackendCleanup(BACKEND_CLEANUP_STATE), extensionRecoveryIdle)
const extensionInstaller = new ExtensionInstaller(path.join(USER_DATA_DIR, 'extensions'), EXTENSION_HOST_ROOT,
  desktopSettings, extensionPackageHelper, getPythonCommand, process.env, undefined, async review => {
    const options: Electron.MessageBoxOptions = { type: 'question', title: 'Review extension access',
      message: `${review.operation === 'update' ? `Update ${review.previousVersion} → ${review.manifest.version}` : review.operation === 'enable' ? 'Enable extension' : 'Install extension'}: ${review.manifest.id}`,
      detail: extensionDisclosure(review.manifest, review.previousManifest, review), buttons: ['Cancel', 'Confirm'], defaultId: 0, cancelId: 0, noLink: true }
    const result = mainWindow ? await dialog.showMessageBox(mainWindow, options) : await dialog.showMessageBox(options)
    return result.response === 1
  }, app.isPackaged ? path.join(process.resourcesPath, 'extension-sdk') : undefined,
  new ExtensionThemeResources(async () => {
    // Scheduled font themes still use the trusted renderer for native font checks.
    // The maintenance boundary keeps backend/Work startup blocked while it loads.
    if (!mainWindow || mainWindow.isDestroyed()) createWindow()
    const renderer = mainWindow
    if (!renderer || renderer.isDestroyed()) throw new Error('System fonts cannot be checked because the trusted renderer is unavailable')
    return renderer.webContents.executeJavaScript("(async () => { if (typeof queryLocalFonts !== 'function') throw new Error('System font enumeration is unavailable'); return [...new Set((await queryLocalFonts()).map(font => font.family))] })()", true)
  }), () => notifyDesktopThemeChanged(), scheduledExtensionUpdates ? extensionUpdateBoundary.assertHeld : undefined,
  process.platform, scheduledExtensionUpdates ? extensionUpdateBoundary.assertRecoveryHeld : undefined)

const extensionCatalog = new ExtensionCatalog(path.join(USER_DATA_DIR, 'extension-catalog'), desktopSettings, extensionPackageHelper, extensionInstaller,
  () => String(startupValue('AMADEUS_EXTENSION_ARTIFACT_MIRROR', desktopSettings.snapshot(process.env), '')), () => notifyDesktopThemeChanged(), undefined,
  updates => {
    if (Notification.isSupported()) new Notification({ title: 'Amadeus plugin updates available',
      body: updates.map(update => `${update.id} → ${update.version}`).join('\n') + '\nReview in Manage plugins. Nothing has been installed.' }).show()
  })

function notifyDesktopThemeChanged(): void {
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed() && isTrustedBackendRenderer(window.webContents)) window.webContents.send('desktop-theme.changed')
}
const chatAvatars = new ChatAvatarStore(
  path.join(USER_DATA_DIR, 'assets', 'chat-avatars'),
)

for (const dir of [USER_DATA_DIR, CACHE_DIR]) {
  try {
    fs.mkdirSync(dir, { recursive: true })
  } catch { /* ignore */ }
}

app.setPath('userData', USER_DATA_DIR)
app.commandLine.appendSwitch('disk-cache-dir', CACHE_DIR)
const menuTemplate = applicationMenuTemplate(process.platform)
Menu.setApplicationMenu(menuTemplate ? Menu.buildFromTemplate(menuTemplate) : null)

// A packaged build must never trust a process that happens to own the Vite
// development port. NODE_ENV is not guaranteed to be set by electron-builder,
// so packaging identity is the owning security boundary.
const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production'
const devServer = isDev ? developmentServer(PROJECT_ROOT) : null
const windowsWallpaper = managesWindowsWallpaper(process.platform, process.env)
  ? new WindowsWallpaperSession({
      ...windowsWallpaperDependencies(PROJECT_ROOT, process.resourcesPath, app.isPackaged, getPythonCommand()),
      status: status => {
        windowsWallpaperTray?.setStatus(status)
        mainWindow?.setProgressBar(['preparing', 'mounting', 'restoring'].includes(status) ? 2 : -1)
      },
      exited: error => { void handleWindowsWallpaperHostExit(error) },
    })
  : null

let mainWindow: BrowserWindow | null = null
let windowsWallpaperTray: WindowsWallpaperTray | null = null
let workGlowWindow: BrowserWindow | null = null
let workPanelWindow: BrowserWindow | null = null
let electronSliceWindow: BrowserWindow | null = null
const electronCanvasLifecycle = new WallpaperCanvasLifecycle<BrowserWindow>({
  getCursorScreenPoint: () => screen.getCursorScreenPoint(),
  pointHitsWindowRegions: desktopPointHitsWindowRegions,
})
let electronSliceBridgeKey = ''
let electronSliceDesktopMonitor: ChildProcess | null = null
let electronSliceMonitorRestartTimer: NodeJS.Timeout | null = null
let electronSlicePlacementReady = false
let electronSliceShape: Electron.Rectangle[] | null = null
let electronSliceDocumentLoaded = false
let electronSliceLayout = { x: 550 / 1672, y: 195 / 941, width: 586 / 1672, height: 443 / 941 }
const auipAppWindows = new Set<BrowserWindow>()
type AuipHostedSurface =
  | {
      kind: 'window'
      window: BrowserWindow
      hostSurfaceId: string
      appSessionId: string
    }
  | {
      kind: 'work-preview'
      previewId: string
      window: BrowserWindow
      view: WebContentsView
      hostSurfaceId: string
      appSessionId: string
      attemptId: string
      artifactRef: string
    }
const auipAppSurfacesById = new Map<string, AuipHostedSurface>()
type WorkPreviewPresentationPhase =
  | 'preview'
  | 'auip-preloading'
  | 'auip-attached'
  | 'auip-closing'
  | 'auip-conflict'
  | 'auip-ended'
type WorkPreviewDescriptor = {
  previewId: string
  workItemId: string
  attemptId: string
  title: string
  url: string
  revision: number
  contentRevision: number
  status: string
  error: string
  lifecycle: string
  artifactRef: string
  appSessionId: string
  hostSurfaceId: string
  presentedAppSessionId?: string
  presentedHostSurfaceId?: string
  presentationPhase?: WorkPreviewPresentationPhase
}
type PendingAuipHandoff = {
  view: WebContentsView
  hostSurfaceId: string
  attemptId: string
  artifactRef: string
  startRevision: number
  loaded: boolean
  settled: boolean
  timeout: NodeJS.Timeout
  resolve: (result: { ok: boolean; detail: string }) => void
}
type WorkPreviewSurface = {
  descriptor: WorkPreviewDescriptor
  allowedOrigin: string
  loadState: { status: string; detail: string }
  window: BrowserWindow
  view: WebContentsView
  previewAttached: boolean
  viewportBounds: Electron.Rectangle | null
  auipView: WebContentsView | null
  auipHostSurfaceId: string
  auipAppSessionId: string
  auipAttemptId: string
  auipArtifactRef: string
  pendingAuip: PendingAuipHandoff | null
  presentationPhase: WorkPreviewPresentationPhase
  loadedContentRevision: number
  nativeCloseFallback: NodeJS.Timeout | null
}
const workPreviewSurfaces = new Map<string, WorkPreviewSurface>()
const workPreviewIdsByWorkItem = new Map<string, string>()
let companionBridge: WallpaperBridgeDescriptor | null = null
const COMPANION_PORTRAIT_CACHE = process.env.AMADEUS_COMPANION_PORTRAIT_CACHE || ''
const COMPANION_PORTRAIT_DIR = path.join(PROJECT_ROOT, 'assets', 'companion', 'kurisu')
const TITLE_BAR_THEMES = {
  classic: { color: '#F6F7F9', symbolColor: '#202124', height: 48 },
  'wallpaper-slice': { color: '#061116', symbolColor: '#D4F8EF', height: 48 },
} as const

function setMainWindowTheme(theme: unknown): boolean {
  if (!mainWindow || process.platform !== 'win32') return false
  const key = theme === 'classic' ? 'classic' : 'wallpaper-slice'
  mainWindow.setTitleBarOverlay(TITLE_BAR_THEMES[key])
  return true
}

const companionPanel = new CompanionPanel({
  userDataDir: USER_DATA_DIR,
  preload: path.join(__dirname, '..', 'preload', 'companion.cjs'),
  // Explicit legacy PNG override; the default Lite pack is served under assets/.
  portraitCacheDir: COMPANION_PORTRAIT_CACHE,
  bridge: () => companionBridge,
  active: requestActiveCharacter,
  slice: () => [
    electronCanvasLifecycle.window?.webContents,
    electronSliceWindow?.webContents,
  ],
  target: workItemId => {
    const id = workPreviewIdsByWorkItem.get(workItemId)
    return (id ? workPreviewSurfaces.get(id)?.window : null) || null
  },
})
let workOverlayHitTestTimer: NodeJS.Timeout | null = null
let workOverlayIgnoringMouse = false
let workOverlayPanelBounds: Electron.Rectangle | null = null
let workOverlayHitRegions: Electron.Rectangle[] = []
let pythonProcess: ChildProcess | null = null
const backendCleanupLaunches = new WeakMap<ChildProcess, string>()
let backendCleanupUnavailable = false
let extensionCleanupConfirmed = true
let backendStopping: Promise<void> | null = null
const applicationLifecycle = new ApplicationLifecycle()
let backendOwned = false
let backendStarting: Promise<void> | null = null
let startupFailure: BackendStartupFailure | null = null

const BACKEND_PORT = 17777
const BACKEND_WS = `ws://127.0.0.1:${BACKEND_PORT}/ws`
const BACKEND_AUTH_SCHEME = 'amadeus.local.v1'
const BACKEND_TOKEN_HEADER = 'X-Amadeus-Token'

function localCredential(name: string, bytes: number, minimum: number): string {
  const configured = String(process.env[name] || '').trim()
  const value = configured || randomBytes(bytes).toString('base64url')
  if (value.length < minimum || value.length > 512 || !/^[A-Za-z0-9._~-]+$/.test(value)) {
    throw new Error(`${name} must be ${minimum}-512 URL-safe characters`)
  }
  return value
}

// Process-memory credentials identify this exact desktop/backend pair. They
// are never placed in a URL, persisted to disk, or printed to a log.
const BACKEND_TOKEN = localCredential('AMADEUS_BACKEND_TOKEN', 32, 32)
const BACKEND_INSTANCE_NONCE = localCredential('AMADEUS_BACKEND_INSTANCE_NONCE', 18, 16)
const BACKEND_PROTOCOLS = [BACKEND_AUTH_SCHEME, `amadeus.auth.${BACKEND_TOKEN}`]

type WallpaperBridgeDescriptor = {
  assetPort: number
  bridgePort: number
  assetVersion: string
  graphicsProfile: 'standard' | 'power_saving' | 'custom'
  renderMaxFps: number
  renderTextureSampling: boolean
  renderMaxResolution: number | null
  renderPoseFadeMs: number | null
  sliceBounds: { x: number; y: number; width: number; height: number }
}

function getAppIconPath(): string | undefined {
  if (fs.existsSync(APP_ICON_PATH)) return APP_ICON_PATH
  return undefined
}

function wantsWorkOverlay(args = process.argv): boolean {
  return args.includes('--work-overlay') || process.env.AMADEUS_WORK_OVERLAY === '1'
}

let wallpaperStartup: boolean | undefined
function wantsWallpaper(): boolean {
  // Resolve once per launch; changing the GUI preference must not alter the
  // current window's close behavior or activate wallpaper halfway through use.
  if (wallpaperStartup === undefined) {
    const values = desktopSettings.snapshot(process.env).values as Record<string, string>
    wallpaperStartup = isWallpaperStartup(process.argv, process.env, process.platform, values.AMADEUS_WINDOWS_STARTUP_MODE)
  }
  return wallpaperStartup
}

// Python backend management.

function getPythonCommand(): string {
  return projectPythonCommand(PROJECT_ROOT)
}

type BackendHealth = 'ready' | 'starting' | 'foreign' | 'unavailable'

function backendHealthStatus(): Promise<BackendHealth> {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: '127.0.0.1',
        port: BACKEND_PORT,
        path: '/health',
        timeout: 800,
      },
      (res) => {
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (chunk: string) => {
          if (body.length < 4096) body += chunk
        })
        res.on('end', () => {
          const successful = Boolean(res.statusCode && res.statusCode >= 200 && res.statusCode < 300)
          if (!successful) {
            // A listener answered on the owned port but did not prove the
            // Amadeus instance identity. Starting another process would only
            // create a collision and may leak traffic to that listener.
            resolve('foreign')
            return
          }
          try {
            const payload = JSON.parse(body) as { status?: unknown; instance_nonce?: unknown }
            if (payload.instance_nonce !== BACKEND_INSTANCE_NONCE) {
              resolve('foreign')
              return
            }
            resolve(payload.status === 'ok' ? 'ready' : 'starting')
          } catch {
            resolve('foreign')
          }
        })
      },
    )
    req.on('timeout', () => {
      req.destroy()
      resolve('unavailable')
    })
    req.on('error', () => resolve('unavailable'))
  })
}

async function waitForBackendReady(timeoutMs = 120_000, proc = pythonProcess): Promise<void> {
  await waitForBackendReadiness(proc, backendHealthStatus, BACKEND_PORT, timeoutMs)
  backendOwned = true
}

async function requestActiveCharacter(): Promise<Record<string, unknown> | null> {
  if (!backendOwned || await backendHealthStatus() !== 'ready') return null
  try {
    const response = await fetch(`http://127.0.0.1:${BACKEND_PORT}/character/active`, {
      headers: { [BACKEND_TOKEN_HEADER]: BACKEND_TOKEN }, signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null
    const active = await response.json() as Record<string, unknown>
    return typeof active.character_id === 'string' && typeof active.short_name === 'string' ? active : null
  } catch { return null }
}

function requestBackendAction(endpoint: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: BACKEND_PORT,
        path: endpoint,
        method: 'POST',
        timeout: timeoutMs,
        headers: { [BACKEND_TOKEN_HEADER]: BACKEND_TOKEN },
      },
      (res) => {
        res.resume()
        resolve(Boolean(res.statusCode && res.statusCode >= 200 && res.statusCode < 300))
      },
    )
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
    req.on('error', () => resolve(false))
    req.end()
  })
}

async function extensionStartupStatus(): Promise<unknown> {
  try {
    const response = await fetch(`http://127.0.0.1:${BACKEND_PORT}/runtime/status`, {
      headers: { [BACKEND_TOKEN_HEADER]: BACKEND_TOKEN }, signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null
    const payload = await response.json() as { extensions?: unknown }
    return payload.extensions
  } catch { return null }
}

function startBackend(): Promise<void> {
  extensionUpdateBoundary.assertBackendMayStart()
  extensionInstaller.assertUpdateCanLaunch()
  if (backendStarting) return backendStarting
  const snapshot = desktopSettings.snapshot(process.env)
  const selection = startupCharacterSelection({
    ...snapshot,
    values: { ...snapshot.values as Record<string, unknown>, ...(process.env.AMADEUS_CHARACTER_ID !== undefined
      ? { AMADEUS_CHARACTER_ID: process.env.AMADEUS_CHARACTER_ID } : {}) },
  })
  startupFailure = null
  backendStarting = launchBackend().catch(error => {
    extensionInstaller.markUpdateFailed()
    startupFailure = backendStartupFailure(error instanceof BackendStartupExitError ? error.exitCode : null,
      error instanceof Error ? error.message : String(error), selection)
    throw error
  }).finally(() => { backendStarting = null })
  return backendStarting
}

async function retainUnknownBackendCleanup(error: unknown): Promise<void> {
  // Maintenance evidence must not take down chat/TTS. Keep this session fenced
  // even if the damaged/unwritable index cannot persist the unknown marker.
  backendCleanupUnavailable = true
  extensionCleanupConfirmed = false
  console.warn('[electron] backend cleanup evidence unavailable:', error)
  desktopSettings.reportExtensionWarning('Backend cleanup tracking is unavailable; the backend can run, but extension installation and file deletion remain blocked.')
  try { await markBackendCleanupUnconfirmed(BACKEND_CLEANUP_STATE) }
  catch (markError) { console.warn('[electron] could not persist unknown backend cleanup:', markError) }
}

async function launchBackend(): Promise<void> {
  const health = await backendHealthStatus()
  if (applicationLifecycle.isQuitting) return
  if (health === 'ready') {
    if (scheduledExtensionUpdates) {
      try { await markBackendCleanupUnconfirmed(BACKEND_CLEANUP_STATE) }
      catch (error) { await retainUnknownBackendCleanup(error) }
    }
    extensionCleanupConfirmed = false
    backendOwned = true
    console.log(`[electron] backend already available on ${BACKEND_WS}; reusing it`)
    return
  }
  if (health === 'starting') {
    if (scheduledExtensionUpdates) {
      try { await markBackendCleanupUnconfirmed(BACKEND_CLEANUP_STATE) }
      catch (error) { await retainUnknownBackendCleanup(error) }
    }
    extensionCleanupConfirmed = false
    backendOwned = true
    console.log(`[electron] backend is assembling on ${BACKEND_WS}; waiting for readiness`)
    await waitForBackendReady()
    return
  }
  if (health === 'foreign') {
    backendOwned = false
    throw new Error(`port ${BACKEND_PORT} is owned by another backend instance`)
  }

  const python = getPythonCommand()

  // Windows maintenance requires the persisted descendant receipt, not merely
  // a closed port. Other platforms retain their existing cleanup contract.
  if (scheduledExtensionUpdates) extensionCleanupConfirmed = !backendCleanupUnavailable && await verifyPreviousBackendCleanup(BACKEND_CLEANUP_STATE)
  if (extensionCleanupConfirmed) await extensionInstaller.cleanupStoppedBackend()

  console.log(`[electron] starting backend: ${python} -m server.app --port ${BACKEND_PORT}`)
  console.log(`[electron] project root: ${PROJECT_ROOT}`)

  const launchSettings = await extensionInstaller.prepareLaunch()
  const launchPendingRevisions = launchSettings.pendingRevisions
  const backendEnvironment = launchSettings.environment
  const backendProcessEnvironment = {
    ...backendEnvironment,
    ...process.env,
  }
  // An inherited string cannot replace Electron's installation authority.
  delete backendProcessEnvironment[EXTENSIONS_ENV]
  delete backendProcessEnvironment.AMADEUS_BACKEND_CLEANUP_LAUNCH
  backendProcessEnvironment[EXTENSIONS_ENV] = launchSettings.extensions
  let cleanupLaunch: { environment: Record<string, string> } = { environment: {} }
  if (scheduledExtensionUpdates) {
    try {
      cleanupLaunch = await prepareBackendCleanup(BACKEND_CLEANUP_STATE, {
        nonce: BACKEND_INSTANCE_NONCE,
        projectRoot: await resolveBackendProjectRoot(python, PROJECT_ROOT, backendProcessEnvironment), pythonCommand: python,
      })
    } catch (error) { await retainUnknownBackendCleanup(error) }
  }
  extensionCleanupConfirmed = false
  pythonProcess = spawn(python, ['-m', 'server.app', '--port', String(BACKEND_PORT)], {
    cwd: PROJECT_ROOT,
    env: {
      ...backendProcessEnvironment,
      ...bundledDictionaryEnvironment(PROJECT_ROOT, process.resourcesPath, app.isPackaged),
      ...defaultMpsFallbackEnvironment(process.platform, process.arch, backendProcessEnvironment),
      ...cleanupLaunch.environment,
      PYTHONUNBUFFERED: '1',
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
      AMADEUS_BACKEND_AUTH_MODE: 'required',
      AMADEUS_BACKEND_TOKEN: BACKEND_TOKEN,
      AMADEUS_BACKEND_INSTANCE_NONCE: BACKEND_INSTANCE_NONCE,
      ...(devServer ? { AMADEUS_DEV_PORT: String(devServer.port) } : {}),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const proc = pythonProcess
  const cleanupIdentity = cleanupLaunch.environment.AMADEUS_BACKEND_CLEANUP_LAUNCH
  if (cleanupIdentity) backendCleanupLaunches.set(proc, cleanupIdentity)
  proc.stdout?.on('data', (data: Buffer) => {
    console.log(`[backend] ${data.toString('utf8').trim()}`)
  })
  proc.stderr?.on('data', (data: Buffer) => {
    console.error(`[backend:err] ${data.toString('utf8').trim()}`)
  })
  proc.on('exit', (code: number | null) => {
    console.log(`[electron] backend exited with code ${code}`)
    if (pythonProcess === proc) pythonProcess = null
    backendOwned = false
    void windowsWallpaper?.stop().catch(error => console.error('[windows-wallpaper] backend exit cleanup:', error))
  })
  await waitForBackendReady(120_000, proc)
  if (!await extensionInstaller.acceptLaunch(launchSettings, await extensionStartupStatus())) {
    delete launchPendingRevisions[EXTENSIONS_ENV]
    desktopSettings.reportExtensionWarning('Some extension startup revisions could not be confirmed; saved changes remain pending. Check the backend status before retrying.')
  }
  desktopSettings.markApplied(process.env, launchPendingRevisions)
}

async function stopBackend(): Promise<void> {
  if (backendStopping) return backendStopping
  const proc = pythonProcess
  if (!proc) return

  backendStopping = (async () => {
    extensionCleanupConfirmed = false
    extensionCleanupConfirmed = await stopOwnedBackend(proc, () => requestBackendAction('/shutdown', 900), {
      verifyCleanup: async () => !backendCleanupUnavailable && await verifyPreviousBackendCleanup(BACKEND_CLEANUP_STATE),
      cleanupLaunch: backendCleanupLaunches.get(proc),
    })
    if (pythonProcess === proc) pythonProcess = null
    backendOwned = false
  })().finally(() => {
    if (!extensionCleanupConfirmed) desktopSettings.reportExtensionWarning('Extension child shutdown could not be confirmed; pending removal files were retained.')
    backendStopping = null
  })
  return backendStopping
}

function handleWindowsWallpaperHostExit(error?: unknown): Promise<boolean> {
  return recoverWindowsWallpaperHostExit(error, {
    closeSurface: closeElectronSliceWindow,
    showMainWindow: () => { mainWindow?.show() },
    requestStop: () => requestBackendAction('/wallpaper/stop', WINDOWS_WALLPAPER_STOP_TIMEOUT_MS),
    stopBackend,
    reportError: message => dialog.showErrorBox('Amadeus wallpaper recovery', message),
  })
}

// window management.

const RENDERER_ENTRY_PATH = path.resolve(
  path.join(__dirname, '..', 'renderer', 'index.html'),
)

function isTrustedRendererShellUrl(rawUrl: string): boolean {
  try {
    const target = new URL(rawUrl)
    if (devServer && isDevelopmentRendererUrl(rawUrl, devServer.origin)) return true
    return target.protocol === 'file:'
      && path.resolve(fileURLToPath(target)) === RENDERER_ENTRY_PATH
  } catch {
    return false
  }
}

function guardTrustedRendererShell(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  const guardNavigation = (event: Electron.Event, target: string) => {
    if (!isTrustedRendererShellUrl(target)) event.preventDefault()
  }
  window.webContents.on('will-navigate', guardNavigation)
  window.webContents.on('will-redirect', guardNavigation)
}

function createWindow(): void {
  const isWallpaperOnly = wantsWallpaper()
  const themeDefinition = desktopCatalogFields.AMADEUS_UI_THEME
  const startupTheme = startupValue('AMADEUS_UI_THEME', desktopSettings.snapshot(process.env), themeDefinition.default)
  const theme = (themeDefinition.options!.some(option => (typeof option === 'string' ? option : option.value) === startupTheme)
    ? String(startupTheme) : desktopSettings.verifiedThemeBase()) as keyof typeof TITLE_BAR_THEMES
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    minWidth: 600,
    minHeight: 400,
    icon: getAppIconPath(),
    title: '',
    frame: true,
    titleBarStyle: process.platform === 'win32' ? 'hidden' : 'default',
    titleBarOverlay: process.platform === 'win32' ? TITLE_BAR_THEMES[theme] : undefined,
    backgroundColor: TITLE_BAR_THEMES[theme].color,
    show: !isWallpaperOnly,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,   // allow file:// iframe for PixiJS renderer
    },
  })
  setMainWindowTheme(theme)
  mainWindow.setMenuBarVisibility(false)
  mainWindow.setTitle('')
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && (input.control || input.meta) && input.shift && input.key.toLowerCase() === 'f12') {
      event.preventDefault()
      void restoreBuiltinTheme()
    }
  })
  guardTrustedRendererShell(mainWindow)
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault()
    mainWindow?.setTitle('')
  })

  // load from vite dev server or built files
  const rendererQuery = { mainWindow: '1', ...(wantsWallpaper() ? { wallpaper: '1' } : {}) }
  const query = new URLSearchParams(rendererQuery)
  const queryParam = `?${query.toString()}`
  if (devServer) {
    mainWindow.loadURL(`${devServer.origin}${queryParam}`)
      .catch(() => {
        // fallback: try built files
        const p = path.join(__dirname, '..', 'renderer', 'index.html')
        if (fs.existsSync(p)) mainWindow?.loadFile(p, { query: rendererQuery })
      })
  } else {
    mainWindow.loadFile(
      path.join(__dirname, '..', 'renderer', 'index.html'),
      { query: rendererQuery }
    )
  }

  mainWindow.on('close', (event) => {
    const liveWindowsWallpaper = process.platform === 'win32' && Boolean(windowsWallpaper?.active || electronSliceWindow)
    if (applicationLifecycle.shouldHideWallpaperWindow(wantsWallpaper() || liveWindowsWallpaper)) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })
  mainWindow.on('closed', () => { mainWindow = null })
}

function normalizeLocalPort(value: unknown): number {
  const port = Number(value)
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : -1
}

function normalizeWallpaperBridge(raw: unknown): WallpaperBridgeDescriptor | null {
  const value = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const assetPort = normalizeLocalPort(value.assetPort)
  const bridgePort = normalizeLocalPort(value.bridgePort)
  const graphicsProfile = String(value.graphicsProfile || '')
  const renderMaxFps = Number(value.renderMaxFps)
  const renderMaxResolution = value.renderMaxResolution == null
    ? null
    : Number(value.renderMaxResolution)
  const renderPoseFadeMs = value.renderPoseFadeMs == null
    ? null
    : Number(value.renderPoseFadeMs)
  if (
    assetPort < 0
    || bridgePort < 0
    || !['standard', 'power_saving', 'custom'].includes(graphicsProfile)
    || !Number.isFinite(renderMaxFps)
    || renderMaxFps <= 0
    || (renderMaxResolution !== null && (
      !Number.isFinite(renderMaxResolution) || renderMaxResolution <= 0
    ))
  ) return null
  const rawBounds = value.sliceBounds && typeof value.sliceBounds === 'object'
    ? value.sliceBounds as Record<string, unknown>
    : {}
  const candidateBounds = {
    x: Number(rawBounds.x),
    y: Number(rawBounds.y),
    width: Number(rawBounds.width),
    height: Number(rawBounds.height),
  }
  const sliceBounds = Object.values(candidateBounds).every(Number.isFinite)
    && candidateBounds.width > 0
    && candidateBounds.height > 0
    ? candidateBounds
    : electronSliceLayout
  return {
    assetPort,
    bridgePort,
    assetVersion: String(value.assetVersion || ''),
    graphicsProfile: graphicsProfile as WallpaperBridgeDescriptor['graphicsProfile'],
    renderMaxFps,
    renderTextureSampling: value.renderTextureSampling === true,
    renderMaxResolution,
    renderPoseFadeMs: renderPoseFadeMs !== null && Number.isFinite(renderPoseFadeMs) && renderPoseFadeMs >= 0
      ? renderPoseFadeMs
      : null,
    sliceBounds,
  }
}

// The chosen wallpaper display is pinned for the whole session so every
// wallpaper surface follows one identity. Without a choice the primary
// display is used, exactly as before.
let wallpaperSessionDisplayId: number | null = null

function wallpaperDisplay(): Electron.Display {
  if (wallpaperSessionDisplayId === null) return screen.getPrimaryDisplay()
  const display = screen.getAllDisplays().find(candidate => candidate.id === wallpaperSessionDisplayId)
  if (!display) throw new Error('The wallpaper display is no longer connected.')
  return display
}

function electronSliceBounds(): Electron.Rectangle {
  const display = wallpaperDisplay()
  const displayBounds = display.bounds
  if (wallpaperWindowPolicy(process.platform).hostMode === 'scene') {
    return displayBounds
  }
  return electronCanvasBounds()
}

function electronCanvasBounds(): Electron.Rectangle {
  const displayBounds = wallpaperDisplay().bounds
  const left = Math.floor(displayBounds.x + displayBounds.width * electronSliceLayout.x)
  const top = Math.floor(displayBounds.y + displayBounds.height * electronSliceLayout.y)
  const right = Math.ceil(left + displayBounds.width * electronSliceLayout.width)
  const bottom = Math.ceil(top + displayBounds.height * electronSliceLayout.height)
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function electronSliceUrl(bridge: WallpaperBridgeDescriptor): string {
  const query = new URLSearchParams({
    bridgePort: String(bridge.bridgePort),
    assetVersion: bridge.assetVersion,
    graphicsProfile: bridge.graphicsProfile,
    renderMaxFps: String(bridge.renderMaxFps),
    renderTextureSampling: bridge.renderTextureSampling ? '1' : '0',
  })
  if (bridge.renderMaxResolution !== null) {
    query.set('renderMaxResolution', String(bridge.renderMaxResolution))
  }
  if (bridge.renderPoseFadeMs !== null) {
    query.set('renderPoseFadeMs', String(bridge.renderPoseFadeMs))
  }
  if (wallpaperWindowPolicy(process.platform).hostMode === 'scene') {
    query.set('host', 'electron')
    query.set('sliceHost', 'electron')
    return `http://127.0.0.1:${bridge.assetPort}/render/web/wallpaper_engine.html?${query.toString()}`
  }
  if (process.platform === 'win32') query.set('windowsComposer', '1')
  return `http://127.0.0.1:${bridge.assetPort}/render/web/electron_slice.html?${query.toString()}`
}

function electronCanvasUrl(bridge: WallpaperBridgeDescriptor): string {
  const query = new URLSearchParams({
    bridgePort: String(bridge.bridgePort),
    assetVersion: bridge.assetVersion,
  })
  if (process.platform === 'win32') query.set('windowsComposer', '1')
  return `http://127.0.0.1:${bridge.assetPort}/render/web/electron_slice.html?${query.toString()}`
}

function closeElectronCanvasWindow(): void {
  electronCanvasLifecycle.close()
}

function createElectronCanvasWindow(bridge: WallpaperBridgeDescriptor, bridgeKey: string): void {
  const platformPolicy = wallpaperWindowPolicy(process.platform)
  if (platformPolicy.hostMode !== 'scene') {
    closeElectronCanvasWindow()
    return
  }
  const existingWindow = electronCanvasLifecycle.window
  if (existingWindow && !existingWindow.isDestroyed()) {
    existingWindow.setBounds(electronCanvasBounds(), false)
    if (electronCanvasLifecycle.bridgeKey !== bridgeKey) {
      electronCanvasLifecycle.prepareReload(existingWindow, bridgeKey)
      void existingWindow.loadURL(electronCanvasUrl(bridge)).catch(error => {
        console.error('[electron-canvas] failed to reload Canvas host:', error)
      })
    }
    return
  }

  const window = new BrowserWindow({
    ...electronCanvasBounds(),
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    paintWhenInitiallyHidden: true,
    fullscreenable: false,
    resizable: false,
    movable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    autoHideMenuBar: true,
    ...platformPolicy.canvasConstructorOptions,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'slice.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })
  electronCanvasLifecycle.attach(window, bridgeKey)
  window.setMenuBarVisibility(false)
  if (platformPolicy.joinAllWorkspaces) {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })
  }
  if (platformPolicy.interactiveLevel) {
    window.setAlwaysOnTop(
      true,
      platformPolicy.interactiveLevel.level,
      platformPolicy.interactiveLevel.relativeLevel,
    )
  }
  const allowedUrl = new URL(electronCanvasUrl(bridge))
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  window.webContents.on('will-navigate', (event, target) => {
    try {
      const destination = new URL(target)
      if (destination.origin !== allowedUrl.origin || destination.pathname !== allowedUrl.pathname) {
        event.preventDefault()
      }
    } catch {
      event.preventDefault()
    }
  })
  window.webContents.on('did-start-loading', () => electronCanvasLifecycle.reset(window))
  window.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    // This event owns failure settlement, including rejected loadURL calls.
    // An aborted navigation may have been superseded by a new bridge URL.
    if (!isMainFrame || code === -3) return
    electronCanvasLifecycle.failRendererLoad(window)
    console.error(`[electron-canvas] renderer load failed (${code}) ${description}: ${url}`)
  })
  void window.loadURL(allowedUrl.toString()).catch(error => {
    console.error('[electron-canvas] failed to load Canvas host:', error)
  })
  window.on('closed', () => {
    electronCanvasLifecycle.detach(window)
  })
}

function electronNativeHandle(window: BrowserWindow): string {
  const handle = window.getNativeWindowHandle()
  return handle.length >= 8
    ? handle.readBigUInt64LE(0).toString()
    : String(handle.readUInt32LE(0))
}

function stopElectronSliceDesktopMonitor(): void {
  if (electronSliceMonitorRestartTimer) {
    clearTimeout(electronSliceMonitorRestartTimer)
    electronSliceMonitorRestartTimer = null
  }
  const monitor = electronSliceDesktopMonitor
  electronSliceDesktopMonitor = null
  monitor?.kill()
}

function resetElectronSliceRenderReadiness(window: BrowserWindow): void {
  electronSliceShape = null
  if (window.isDestroyed()) return
  window.setIgnoreMouseEvents(true, { forward: true })
  if (wallpaperWindowPolicy(process.platform).supportsWindowShape) window.setShape([])
  if (window.isVisible()) window.hide()
}

function applyElectronSliceShape(window: BrowserWindow): void {
  if (window.isDestroyed() || electronSliceShape === null) return
  const policy = wallpaperWindowPolicy(process.platform)
  if (policy.supportsWindowShape) {
    window.setShape(electronSliceShape)
    window.setIgnoreMouseEvents(electronSliceShape.length === 0, { forward: true })
  } else {
    window.setIgnoreMouseEvents(true, { forward: true })
  }
}

function reconcileElectronSliceReadiness(window: BrowserWindow): void {
  if (
    electronSliceWindow !== window
    || window.isDestroyed()
    || !electronSlicePlacementReady
    || electronSliceShape === null
  ) return
  // Desktop placement can rebuild the native frame and discard its region.
  // Reapply the renderer-owned shape after every observed reconciliation.
  if (!window.isVisible()) window.showInactive()
  applyElectronSliceShape(window)
}

function suspendElectronSlicePlacement(window: BrowserWindow): void {
  electronSlicePlacementReady = false
  if (electronSliceWindow !== window || window.isDestroyed()) return
  window.setIgnoreMouseEvents(true, { forward: true })
  if (window.isVisible()) window.hide()
}

function startElectronSliceDesktopMonitor(window: BrowserWindow): void {
  stopElectronSliceDesktopMonitor()
  electronSlicePlacementReady = false
  if (process.platform !== 'win32') {
    electronSlicePlacementReady = true
    reconcileElectronSliceReadiness(window)
    return
  }
  const script = path.join(PROJECT_ROOT, 'wallpaper', 'windows_desktop_layer.py')
  const helper = spawn(
    getPythonCommand(),
    [script, '--attach', electronNativeHandle(window), '--watch', '--interval', '1'],
    { cwd: PROJECT_ROOT, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  electronSliceDesktopMonitor = helper
  let stdoutBuffer = ''
  let stderrBuffer = ''
  helper.stdout?.on('data', chunk => {
    stdoutBuffer += String(chunk)
    const lines = stdoutBuffer.split(/\r?\n/)
    stdoutBuffer = lines.pop() || ''
    for (const line of lines) {
      if (!line.trim()) continue
      try {
        const result = JSON.parse(line) as { ok?: boolean; mode?: string; reconciled?: boolean }
        if (result.ok === true) {
          electronSlicePlacementReady = true
          reconcileElectronSliceReadiness(window)
          console.log(`[electron-slice] desktop placement: ${String(result.mode || 'unknown')}`)
        } else {
          suspendElectronSlicePlacement(window)
          console.error(`[electron-slice] desktop placement unavailable: ${String(result.mode || 'unknown')}`)
        }
      } catch {
        console.error(`[electron-slice] invalid desktop monitor event: ${line}`)
      }
    }
  })
  helper.stderr?.on('data', chunk => {
    stderrBuffer = `${stderrBuffer}${String(chunk)}`.slice(-2000)
  })
  helper.once('error', error => {
    console.error('[electron-slice] desktop monitor failed:', error)
  })
  helper.once('exit', code => {
    if (electronSliceDesktopMonitor !== helper) return
    electronSliceDesktopMonitor = null
    suspendElectronSlicePlacement(window)
    if (stderrBuffer.trim()) console.error(`[electron-slice] desktop monitor stderr: ${stderrBuffer.trim()}`)
    if (!electronSliceWindow || electronSliceWindow !== window || window.isDestroyed()) return
    console.error(`[electron-slice] desktop monitor exited (${String(code)}); restarting`)
    electronSliceMonitorRestartTimer = setTimeout(() => {
      electronSliceMonitorRestartTimer = null
      if (electronSliceWindow === window && !window.isDestroyed()) startElectronSliceDesktopMonitor(window)
    }, 750)
  })
}

function updateElectronSliceBounds(): void {
  try {
    if (electronSliceWindow && !electronSliceWindow.isDestroyed()) {
      electronSliceWindow.setBounds(electronSliceBounds(), false)
    }
    const canvasWindow = electronCanvasLifecycle.window
    if (canvasWindow && !canvasWindow.isDestroyed()) {
      canvasWindow.setBounds(electronCanvasBounds(), false)
    }
  } catch (error) {
    // The chosen wallpaper display disappeared: end the managed session
    // instead of sliding its surfaces onto another display.
    void handleWindowsWallpaperHostExit(error)
  }
}

function closeElectronSliceWindow(): void {
  void companionPanel.close()
  companionBridge = null
  stopElectronSliceDesktopMonitor()
  closeElectronCanvasWindow()
  electronSliceWindow?.close()
  electronSliceWindow = null
  electronSliceBridgeKey = ''
  electronSlicePlacementReady = false
  electronSliceShape = null
  electronSliceDocumentLoaded = false
  wallpaperSessionDisplayId = null
}

function createElectronSliceWindow(rawBridge: unknown): boolean {
  const bridge = normalizeWallpaperBridge(rawBridge)
  if (!bridge) return false
  const platformPolicy = wallpaperWindowPolicy(process.platform)
  if (companionBridge && (companionBridge.bridgePort !== bridge.bridgePort || companionBridge.assetPort !== bridge.assetPort)) {
    void companionPanel.close()
  }
  companionBridge = bridge
  electronSliceLayout = bridge.sliceBounds
  const bridgeKey = `${bridge.assetPort}:${bridge.bridgePort}:${bridge.assetVersion}:${JSON.stringify(bridge.sliceBounds)}`
  if (electronSliceWindow && !electronSliceWindow.isDestroyed()) {
    updateElectronSliceBounds()
    const bridgeChanged = electronSliceBridgeKey !== bridgeKey
    if (bridgeChanged) {
      electronSliceBridgeKey = bridgeKey
      resetElectronSliceRenderReadiness(electronSliceWindow)
    }
    // Start the Canvas navigation first so Scene did-start-loading observes its
    // pending reload instead of restarting the previous Canvas URL.
    createElectronCanvasWindow(bridge, bridgeKey)
    if (bridgeChanged) {
      void electronSliceWindow.loadURL(electronSliceUrl(bridge))
    }
    return true
  }

  const window = new BrowserWindow({
    ...electronSliceBounds(),
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    paintWhenInitiallyHidden: true,
    fullscreenable: false,
    resizable: false,
    movable: false,
    icon: getAppIconPath(),
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    autoHideMenuBar: true,
    ...platformPolicy.constructorOptions,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'slice.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })
  electronSliceWindow = window
  electronSliceBridgeKey = bridgeKey
  electronSlicePlacementReady = false
  electronSliceShape = null
  electronSliceDocumentLoaded = false
  window.setMenuBarVisibility(false)
  window.setIgnoreMouseEvents(true, { forward: true })
  if (platformPolicy.joinAllWorkspaces) {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })
  }
  if (platformPolicy.visibleLevel) {
    window.setAlwaysOnTop(
      true,
      platformPolicy.visibleLevel.level,
      platformPolicy.visibleLevel.relativeLevel,
    )
  }
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  const allowedUrl = new URL(electronSliceUrl(bridge))
  window.webContents.on('will-navigate', (event, target) => {
    try {
      const destination = new URL(target)
      if (destination.origin !== allowedUrl.origin || destination.pathname !== allowedUrl.pathname) {
        event.preventDefault()
      }
    } catch {
      event.preventDefault()
    }
  })
  window.webContents.on('did-start-loading', () => {
    const isSceneReload = electronSliceDocumentLoaded
    resetElectronSliceRenderReadiness(window)
    if (platformPolicy.hostMode === 'scene' && isSceneReload) {
      electronCanvasLifecycle.reloadRenderer()
    }
  })
  window.webContents.on('did-finish-load', () => {
    electronSliceDocumentLoaded = true
    if (platformPolicy.hostMode === 'scene') {
      const bounds = window.getContentBounds()
      electronSliceShape = [{ x: 0, y: 0, width: bounds.width, height: bounds.height }]
      reconcileElectronSliceReadiness(window)
      return
    }
    console.log('[electron-slice] renderer document loaded; awaiting shape commit')
  })
  window.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (isMainFrame) console.error(`[electron-slice] renderer load failed (${code}) ${description}: ${url}`)
  })
  window.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2 || message.includes('[ElectronSlice]')) {
      console.error(`[electron-slice:renderer] ${message} (${sourceId}:${line})`)
    }
  })
  window.webContents.on('render-process-gone', (_event, details) => {
    // A renderer that exits or never starts (for example when Chromium cannot
    // create sandboxed processes) only fails loadURL with a generic ERR_FAILED
    // and emits no did-fail-load, so this is the one place that knows why.
    console.error(`[electron-slice] renderer process gone: ${details.reason} (exit ${details.exitCode})`)
    resetElectronSliceRenderReadiness(window)
    if (platformPolicy.hostMode === 'scene') electronCanvasLifecycle.reset()
  })
  window.once('ready-to-show', () => startElectronSliceDesktopMonitor(window))
  createElectronCanvasWindow(bridge, bridgeKey)
  void window.loadURL(allowedUrl.toString()).catch(error => {
    console.error('[electron-slice] failed to load Slice host:', error)
  })
  window.on('closed', () => {
    if (electronSliceWindow === window) {
      electronSliceWindow = null
      electronSliceBridgeKey = ''
      electronSlicePlacementReady = false
      electronSliceShape = null
      electronSliceDocumentLoaded = false
      closeElectronCanvasWindow()
    }
  })
  return true
}

function workOverlayUrl(): string {
  const params = 'page=work&desktopProjection=1&panelWindow=1'
  if (devServer) return `${devServer.origin}?${params}`
  return `file://${path.join(__dirname, '..', 'renderer', 'index.html')}?${params}`
}

function workGlowUrl(): string {
  const params = 'desktopProjection=1&glowWindow=1'
  if (devServer) return `${devServer.origin}?${params}`
  return `file://${path.join(__dirname, '..', 'renderer', 'index.html')}?${params}`
}

function workOverlayBounds() {
  return wallpaperDisplay().bounds
}

function workSlicePanelBounds() {
  if (workOverlayPanelBounds) return workOverlayPanelBounds

  const { x, y, width, height } = wallpaperDisplay().bounds
  const panelWidth = Math.min(1500, Math.max(1120, width * 0.39))
  const panelHeight = Math.min(1070, Math.max(800, width * 0.2786))
  return {
    x: Math.round(x + (width - panelWidth) / 2),
    y: Math.round(y + Math.max(54, height * 0.12)),
    width: Math.round(panelWidth),
    height: Math.round(panelHeight),
  }
}

function workOverlayActiveHitRegions(): Electron.Rectangle[] {
  try {
    return workOverlayHitRegions.length > 0 ? workOverlayHitRegions : [workSlicePanelBounds()]
  } catch {
    // A gone wallpaper display tears the session down concurrently; the hit
    // test must not crash on the last recorded regions meanwhile.
    return workOverlayHitRegions
  }
}

function setWorkOverlayMousePassthrough(ignore: boolean): void {
  if (!workPanelWindow || workOverlayIgnoringMouse === ignore) return
  workOverlayIgnoringMouse = ignore
  workPanelWindow.setIgnoreMouseEvents(ignore, { forward: true })
}

function startWorkOverlayHitTest(): void {
  stopWorkOverlayHitTest()
  workOverlayIgnoringMouse = false
  workOverlayHitTestTimer = setInterval(() => {
    if (!workPanelWindow) return
    const cursor = screen.getCursorScreenPoint()
    const hitSlop = 28
    const insideHitRegion = workOverlayActiveHitRegions().some(region =>
      cursor.x >= region.x - hitSlop &&
      cursor.x <= region.x + region.width + hitSlop &&
      cursor.y >= region.y - hitSlop &&
      cursor.y <= region.y + region.height + hitSlop
    )
    setWorkOverlayMousePassthrough(!insideHitRegion)
  }, 30)
}

function stopWorkOverlayHitTest(): void {
  if (workOverlayHitTestTimer) {
    clearInterval(workOverlayHitTestTimer)
    workOverlayHitTestTimer = null
  }
  workOverlayIgnoringMouse = false
  workOverlayPanelBounds = null
  workOverlayHitRegions = []
}

function createWorkGlowWindow(): void {
  if (workGlowWindow) {
    workGlowWindow.showInactive()
    return
  }

  const bounds = workOverlayBounds()
  workGlowWindow = new BrowserWindow({
    ...bounds,
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    paintWhenInitiallyHidden: true,
    focusable: false,
    fullscreenable: false,
    resizable: false,
    movable: false,
    icon: getAppIconPath(),
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
  })

  workGlowWindow.setMenuBarVisibility(false)
  workGlowWindow.setIgnoreMouseEvents(true, { forward: true })
  guardTrustedRendererShell(workGlowWindow)
  workGlowWindow.loadURL(workGlowUrl()).catch(() => {
    const p = path.join(__dirname, '..', 'renderer', 'index.html')
    if (fs.existsSync(p)) workGlowWindow?.loadFile(p, { query: { desktopProjection: '1', glowWindow: '1' } })
  })
  workGlowWindow.once('ready-to-show', () => {
    workGlowWindow?.showInactive()
  })
  workGlowWindow.on('closed', () => {
    workGlowWindow = null
  })
}

function createWorkPanelWindow(): void {
  if (workPanelWindow) {
    workPanelWindow.show()
    workPanelWindow.focus()
    return
  }

  const bounds = workSlicePanelBounds()
  workPanelWindow = new BrowserWindow({
    ...bounds,
    title: '',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    paintWhenInitiallyHidden: true,
    focusable: true,
    fullscreenable: false,
    resizable: false,
    movable: true,
    icon: getAppIconPath(),
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
  })

  workPanelWindow.setMenuBarVisibility(false)
  guardTrustedRendererShell(workPanelWindow)
  workPanelWindow.loadURL(workOverlayUrl()).catch(() => {
    const p = path.join(__dirname, '..', 'renderer', 'index.html')
    if (fs.existsSync(p)) workPanelWindow?.loadFile(p, { query: { page: 'work', desktopProjection: '1', panelWindow: '1' } })
  })
  workPanelWindow.once('ready-to-show', () => {
    workPanelWindow?.show()
  })
  workPanelWindow.on('closed', () => {
    workPanelWindow = null
  })
}

function createWorkOverlayWindow(): void {
  createWorkPanelWindow()
}

function closeWorkOverlayWindow(): void {
  stopWorkOverlayHitTest()
  workPanelWindow?.close()
  workPanelWindow = null
  workGlowWindow?.close()
  workGlowWindow = null
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function normalizeWorkPreviewUrl(rawUrl: unknown): URL | null {
  try {
    const url = new URL(String(rawUrl || ''))
    const hostname = url.hostname.toLowerCase()
    const loopback = hostname === '127.0.0.1' || hostname === '[::1]'
    if (!loopback || !['http:', 'https:'].includes(url.protocol)) return null
    if (url.username || url.password) return null
    return url
  } catch {
    return null
  }
}

function normalizeWorkPreviewDescriptor(raw: unknown): WorkPreviewDescriptor | null {
  const envelope = recordValue(raw)
  const nested = recordValue(envelope.descriptor || envelope.preview)
  const value = { ...envelope, ...nested }
  const previewId = String(value.previewId || value.preview_id || '').trim()
  const workItemId = String(value.workItemId || value.work_item_id || '').trim()
  const attemptId = String(value.attemptId || value.attempt_id || '').trim()
  const rawUrl = String(value.url || value.preview_url || '').trim()
  const url = rawUrl ? normalizeWorkPreviewUrl(rawUrl) : null
  const status = String(value.status || 'preparing').trim().slice(0, 80) || 'preparing'
  const lifecycle = String(value.lifecycle || value.preview_lifecycle || 'preview')
    .trim().toLowerCase().slice(0, 48) || 'preview'
  const contentHidden = ['assembling', 'handoff', 'attached', 'holding', 'frozen'].includes(lifecycle)
  const requiresContent = ['ready', 'live', 'complete', 'completed', 'terminal', 'final']
    .includes(status.toLowerCase()) && !contentHidden
  if (
    !previewId || previewId.length > 160
    || !workItemId || workItemId.length > 200
    || !attemptId || attemptId.length > 200
  ) return null
  if (rawUrl && !url) return null
  if (requiresContent && !url) return null
  const rawRevision = Number(value.revision ?? 0)
  const revision = Number.isSafeInteger(rawRevision) && rawRevision >= 0 ? rawRevision : -1
  if (revision < 0) return null
  const rawContentRevision = Number(value.contentRevision ?? value.content_revision ?? revision)
  const contentRevision = Number.isSafeInteger(rawContentRevision) && rawContentRevision >= 0
    ? rawContentRevision
    : -1
  if (contentRevision < 0) return null
  return {
    previewId,
    workItemId,
    attemptId,
    title: String(value.title || 'Work Preview').trim().slice(0, 240) || 'Work Preview',
    url: url?.toString() || '',
    revision,
    contentRevision,
    status,
    error: String(value.error || '').trim().slice(0, 240),
    lifecycle,
    artifactRef: String(value.artifactRef || value.artifact_ref || '').trim().slice(0, 512),
    appSessionId: String(value.appSessionId || value.app_session_id || '').trim().slice(0, 200),
    hostSurfaceId: String(value.hostSurfaceId || value.host_surface_id || '').trim().slice(0, 200),
  }
}

function workPreviewPartitionToken(previewId: string): string {
  const safeId = previewId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'preview'
  return `${safeId}-${Date.now().toString(36)}`
}

function isTrustedAmadeusRenderer(sender: Electron.WebContents): boolean {
  if (isPrimaryDesktopRenderer(sender)) return true
  for (const surface of workPreviewSurfaces.values()) {
    if (surface.window.webContents === sender) return true
  }
  return false
}

function isMainRenderer(sender: Electron.WebContents): boolean {
  return mainWindow?.webContents === sender
}

function isWorkPanelRenderer(sender: Electron.WebContents): boolean {
  return workPanelWindow?.webContents === sender
}

function isPrimaryDesktopRenderer(sender: Electron.WebContents): boolean {
  return isMainRenderer(sender) || isWorkPanelRenderer(sender)
}

function senderOwnsWorkPreview(sender: Electron.WebContents, previewId: string): boolean {
  const surface = workPreviewSurfaces.get(previewId)
  return Boolean(surface && surface.window.webContents === sender)
}

function sendWorkPreviewEvent(
  surface: WorkPreviewSurface,
  channel: 'work-preview.descriptor' | 'work-preview.load-state' | 'work-preview.close-requested',
  payload: Record<string, unknown> | WorkPreviewDescriptor,
): void {
  if (surface.window.isDestroyed() || surface.window.webContents.isDestroyed()) return
  surface.window.webContents.send(channel, payload)
}

function guardWorkPreviewNavigation(surface: WorkPreviewSurface, target: string, event: Electron.Event): void {
  try {
    if (new URL(target).origin !== surface.allowedOrigin) event.preventDefault()
  } catch {
    event.preventDefault()
  }
}

function configureWorkPreviewSession(targetSession: Electron.Session): void {
  targetSession.setPermissionCheckHandler(() => false)
  targetSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
  targetSession.on('will-download', event => event.preventDefault())
}

function isAllowedWorkPreviewResource(surface: WorkPreviewSurface, rawUrl: string): boolean {
  try {
    const target = new URL(rawUrl)
    if (target.protocol === 'data:' || target.protocol === 'about:') return true
    if (!surface.allowedOrigin) return false
    if (target.protocol === 'blob:') return target.origin === surface.allowedOrigin
    const allowed = new URL(surface.allowedOrigin)
    if (['http:', 'https:'].includes(target.protocol)) return target.origin === allowed.origin
    if (['ws:', 'wss:'].includes(target.protocol)) {
      const matchingProtocol = (target.protocol === 'ws:' && allowed.protocol === 'http:')
        || (target.protocol === 'wss:' && allowed.protocol === 'https:')
      return matchingProtocol && target.host === allowed.host
    }
    return false
  } catch {
    return false
  }
}

function restrictWorkPreviewContentNetwork(targetSession: Electron.Session, surface: WorkPreviewSurface): void {
  targetSession.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    callback({ cancel: !isAllowedWorkPreviewResource(surface, details.url) })
  })
}

function workPreviewLifecycleHidesPreview(lifecycle: string): boolean {
  return ['assembling', 'handoff', 'attached'].includes(String(lifecycle || '').toLowerCase())
}

function workPreviewReloadAllowed(surface: WorkPreviewSurface): boolean {
  return !['assembling', 'handoff', 'attached', 'holding', 'frozen']
    .includes(surface.descriptor.lifecycle)
    && surface.presentationPhase === 'preview'
    && !surface.pendingAuip
    && !surface.auipView
    && !surface.view.webContents.isDestroyed()
}

function projectedWorkPreviewDescriptor(surface: WorkPreviewSurface): WorkPreviewDescriptor {
  return {
    ...surface.descriptor,
    presentedAppSessionId: surface.auipAppSessionId || undefined,
    presentedHostSurfaceId: surface.auipHostSurfaceId || undefined,
    presentationPhase: surface.presentationPhase,
  }
}

function sendWorkPreviewDescriptor(surface: WorkPreviewSurface): void {
  sendWorkPreviewEvent(surface, 'work-preview.descriptor', projectedWorkPreviewDescriptor(surface))
}

function detachWorkPreviewView(surface: WorkPreviewSurface): void {
  if (!surface.previewAttached || surface.window.isDestroyed()) return
  try { surface.window.contentView.removeChildView(surface.view) } catch { /* already detached */ }
  surface.previewAttached = false
}

function releaseAttachedAuipView(surface: WorkPreviewSurface): void {
  const view = surface.auipView
  if (!view) return
  const hosted = surface.auipHostSurfaceId
    ? auipAppSurfacesById.get(surface.auipHostSurfaceId)
    : undefined
  if (hosted?.kind === 'work-preview' && hosted.view === view) {
    auipAppSurfacesById.delete(surface.auipHostSurfaceId)
  }
  if (!surface.window.isDestroyed()) {
    try { surface.window.contentView.removeChildView(view) } catch { /* already detached */ }
  }
  if (!view.webContents.isDestroyed()) view.webContents.close({ waitForBeforeUnload: false })
  surface.auipView = null
  surface.auipHostSurfaceId = ''
  surface.auipAppSessionId = ''
  surface.auipAttemptId = ''
  surface.auipArtifactRef = ''
}

function attachWorkPreviewView(surface: WorkPreviewSurface): void {
  if (
    surface.previewAttached
    || surface.window.isDestroyed()
    || surface.view.webContents.isDestroyed()
    || surface.auipView
  ) return
  surface.window.contentView.addChildView(surface.view)
  surface.previewAttached = true
  if (surface.viewportBounds) surface.view.setBounds(surface.viewportBounds)
}

function reconcileWorkPreviewLifecycle(surface: WorkPreviewSurface): void {
  if (
    workPreviewLifecycleHidesPreview(surface.descriptor.lifecycle)
    || surface.auipView
    || surface.presentationPhase !== 'preview'
  ) {
    detachWorkPreviewView(surface)
  } else {
    attachWorkPreviewView(surface)
  }
}

function publishWorkPreviewPresentation(
  surface: WorkPreviewSurface,
  phase: WorkPreviewPresentationPhase,
  detail = '',
): void {
  surface.presentationPhase = phase
  reconcileWorkPreviewLifecycle(surface)
  sendWorkPreviewDescriptor(surface)
  if (detail) {
    surface.loadState = { status: 'failed', detail }
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: surface.descriptor.previewId,
      ...surface.loadState,
    })
  }
}

function destroyWorkPreviewSurface(previewId: string, closeWindow = true): boolean {
  const surface = workPreviewSurfaces.get(previewId)
  if (!surface) return false
  if (surface.nativeCloseFallback) {
    clearTimeout(surface.nativeCloseFallback)
    surface.nativeCloseFallback = null
  }
  workPreviewSurfaces.delete(previewId)
  if (workPreviewIdsByWorkItem.get(surface.descriptor.workItemId) === previewId) {
    workPreviewIdsByWorkItem.delete(surface.descriptor.workItemId)
  }
  if (surface.auipHostSurfaceId) {
    const hosted = auipAppSurfacesById.get(surface.auipHostSurfaceId)
    if (hosted?.kind === 'work-preview' && hosted.previewId === previewId) {
      auipAppSurfacesById.delete(surface.auipHostSurfaceId)
    }
  }
  if (surface.pendingAuip) {
    const pending = surface.pendingAuip
    surface.pendingAuip = null
    pending.settled = true
    clearTimeout(pending.timeout)
    if (!pending.view.webContents.isDestroyed()) {
      pending.view.webContents.close({ waitForBeforeUnload: false })
    }
    pending.resolve({ ok: false, detail: 'The Work Preview closed before Host-authorized Attach completed.' })
  }
  if (surface.auipView) {
    if (!surface.window.isDestroyed()) {
      try { surface.window.contentView.removeChildView(surface.auipView) } catch { /* already detached */ }
    }
    if (!surface.auipView.webContents.isDestroyed()) {
      surface.auipView.webContents.close({ waitForBeforeUnload: false })
    }
    surface.auipView = null
  }
  detachWorkPreviewView(surface)
  if (!surface.view.webContents.isDestroyed()) {
    surface.view.webContents.close({ waitForBeforeUnload: false })
  }
  if (closeWindow && !surface.window.isDestroyed()) surface.window.destroy()
  return true
}

function loadWorkPreviewContent(surface: WorkPreviewSurface, reload = false): void {
  if (surface.view.webContents.isDestroyed() || !surface.descriptor.url) return
  surface.loadedContentRevision = surface.descriptor.contentRevision
  if (reload && surface.view.webContents.getURL()) {
    surface.view.webContents.reloadIgnoringCache()
    return
  }
  void surface.view.webContents.loadURL(surface.descriptor.url).catch(error => {
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: surface.descriptor.previewId,
      status: 'failed',
      detail: error instanceof Error ? error.message : String(error),
    })
  })
}

function updateWorkPreviewSurface(descriptor: WorkPreviewDescriptor): {
  ok: boolean
  detail: string
  descriptor?: WorkPreviewDescriptor
} {
  const surface = workPreviewSurfaces.get(descriptor.previewId)
  if (!surface) return { ok: false, detail: 'The preview surface is not open.' }
  if (surface.descriptor.workItemId !== descriptor.workItemId) {
    return { ok: false, detail: 'A preview cannot be rebound to a different WorkItem.' }
  }
  if (descriptor.revision < surface.descriptor.revision) {
    return { ok: true, detail: 'Stale preview update ignored.', descriptor: projectedWorkPreviewDescriptor(surface) }
  }
  if (
    descriptor.revision === surface.descriptor.revision
    && descriptor.contentRevision < surface.descriptor.contentRevision
  ) {
    return { ok: true, detail: 'Stale preview content update ignored.', descriptor: projectedWorkPreviewDescriptor(surface) }
  }
  const nextUrl = descriptor.url ? normalizeWorkPreviewUrl(descriptor.url) : null
  if (descriptor.url && !nextUrl) return { ok: false, detail: 'Preview URL must use a loopback HTTP origin.' }
  const previous = surface.descriptor
  const resolvedDescriptor = { ...descriptor }
  const urlChanged = Boolean(descriptor.url && previous.url !== descriptor.url)
  surface.descriptor = resolvedDescriptor
  if (nextUrl) surface.allowedOrigin = nextUrl.origin
  surface.window.setTitle(resolvedDescriptor.title)
  if (surface.auipView && resolvedDescriptor.lifecycle === 'frozen') {
    // ``frozen`` is a Host fact emitted only after the exact AppSession ended
    // (including the managed surface receipt or a verified disconnect). It is
    // therefore the authority to release the retained AUIP child.
    releaseAttachedAuipView(surface)
    surface.presentationPhase = 'auip-ended'
  }
  reconcilePendingAuipHandoff(surface)
  reconcileAttachedAuipAuthority(surface)
  if (!surface.pendingAuip && !surface.auipView) {
    if (surface.presentationPhase === 'auip-closing' && resolvedDescriptor.lifecycle === 'frozen') {
      surface.presentationPhase = 'auip-ended'
    } else if (resolvedDescriptor.attemptId !== previous.attemptId) {
      // A newer Host Attempt is the only authority that thaws a completed
      // App surface back into Preview. The retained Preview child is reused.
      surface.presentationPhase = 'preview'
    }
  }
  reconcileWorkPreviewLifecycle(surface)
  sendWorkPreviewDescriptor(surface)
  if (workPreviewReloadAllowed(surface)) {
    if (urlChanged) loadWorkPreviewContent(surface)
    else if (resolvedDescriptor.contentRevision > surface.loadedContentRevision) {
      loadWorkPreviewContent(surface, true)
    }
  }
  return { ok: true, detail: '', descriptor: projectedWorkPreviewDescriptor(surface) }
}

function workPreviewShellUrl(previewId: string): string {
  const query = new URLSearchParams({ previewWindow: '1', previewId })
  if (devServer) return `${devServer.origin}?${query.toString()}`
  return `file://${path.join(__dirname, '..', 'renderer', 'index.html')}?${query.toString()}`
}

function createWorkPreviewSurface(descriptor: WorkPreviewDescriptor): {
  ok: boolean
  detail: string
  descriptor?: WorkPreviewDescriptor
} {
  const existing = workPreviewSurfaces.get(descriptor.previewId)
  if (existing) {
    const result = updateWorkPreviewSurface(descriptor)
    if (result.ok && !existing.window.isDestroyed()) {
      if (existing.window.isMinimized()) existing.window.restore()
      existing.window.show()
      existing.window.focus()
    }
    return result
  }
  const existingPreviewId = workPreviewIdsByWorkItem.get(descriptor.workItemId)
  if (existingPreviewId && existingPreviewId !== descriptor.previewId) {
    const bound = workPreviewSurfaces.get(existingPreviewId)
    bound?.window.show()
    bound?.window.focus()
    return { ok: false, detail: 'This WorkItem is already bound to another preview surface.' }
  }

  const parsedUrl = descriptor.url ? normalizeWorkPreviewUrl(descriptor.url) : null
  if (descriptor.url && !parsedUrl) return { ok: false, detail: 'Preview URL must use a loopback HTTP origin.' }
  const partitionToken = workPreviewPartitionToken(descriptor.previewId)
  const window = new BrowserWindow({
    width: 1024,
    height: 768,
    minWidth: 720,
    minHeight: 520,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    title: descriptor.title,
    icon: getAppIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // The outer shell is trusted Amadeus UI and uses the existing ESM
      // preload. The untrusted project remains in the separate sandboxed
      // WebContentsView below; keeping these trust domains distinct also
      // avoids granting preview content any renderer IPC capability.
      sandbox: false,
      webSecurity: true,
      partition: `work-preview-shell-${partitionToken}`,
    },
  })
  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      partition: `work-preview-content-${partitionToken}`,
    },
  })
  const surface: WorkPreviewSurface = {
    descriptor,
    allowedOrigin: parsedUrl?.origin || '',
    loadState: { status: descriptor.url ? 'loading' : 'idle', detail: '' },
    window,
    view,
    previewAttached: false,
    viewportBounds: null,
    auipView: null,
    auipHostSurfaceId: '',
    auipAppSessionId: '',
    auipAttemptId: '',
    auipArtifactRef: '',
    pendingAuip: null,
    presentationPhase: 'preview',
    loadedContentRevision: -1,
    nativeCloseFallback: null,
  }
  workPreviewSurfaces.set(descriptor.previewId, surface)
  workPreviewIdsByWorkItem.set(descriptor.workItemId, descriptor.previewId)
  if (!workPreviewLifecycleHidesPreview(descriptor.lifecycle)) {
    window.contentView.addChildView(view)
    surface.previewAttached = true
  }
  view.setBackgroundColor('#050708')
  window.setMenuBarVisibility(false)
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  window.webContents.on('will-navigate', (event, target) => {
    const expected = new URL(workPreviewShellUrl(descriptor.previewId))
    try {
      const destination = new URL(target)
      if (destination.origin !== expected.origin || destination.pathname !== expected.pathname) event.preventDefault()
    } catch {
      event.preventDefault()
    }
  })
  configureWorkPreviewSession(window.webContents.session)

  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  view.webContents.on('will-attach-webview', event => event.preventDefault())
  view.webContents.on('will-navigate', (event, target) => guardWorkPreviewNavigation(surface, target, event))
  view.webContents.on('will-redirect', (event, target) => guardWorkPreviewNavigation(surface, target, event))
  view.webContents.on('did-start-loading', () => {
    surface.loadState = { status: 'loading', detail: '' }
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: descriptor.previewId,
      ...surface.loadState,
    })
  })
  view.webContents.on('did-stop-loading', () => {
    if (surface.loadState.status === 'failed') return
    surface.loadState = { status: 'loaded', detail: '' }
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: descriptor.previewId,
      ...surface.loadState,
    })
  })
  view.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return
    surface.loadState = {
      status: 'failed',
      detail: `${errorDescription} (${errorCode}) ${validatedURL}`,
    }
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: descriptor.previewId,
      ...surface.loadState,
    })
  })
  configureWorkPreviewSession(view.webContents.session)
  restrictWorkPreviewContentNetwork(view.webContents.session, surface)

  window.once('ready-to-show', () => window.show())
  window.on('close', event => {
    // A native close (Alt+F4) must traverse the trusted renderer so the Host
    // can reclaim its watcher and loopback server before this surface dies.
    // destroyWorkPreviewSurface removes the map entry before calling destroy,
    // so an acknowledged close is not intercepted here a second time.
    if (!workPreviewSurfaces.has(descriptor.previewId)) return
    event.preventDefault()
    if (surface.nativeCloseFallback) return
    sendWorkPreviewEvent(surface, 'work-preview.close-requested', {
      previewId: descriptor.previewId,
    })
    surface.nativeCloseFallback = setTimeout(() => {
      surface.nativeCloseFallback = null
      if (!workPreviewSurfaces.has(descriptor.previewId)) return
      // Native close must remain escapable even if the renderer/backend lane
      // is unavailable. Destroying an attached child makes its disconnect a
      // Host-observable AUIP fact instead of pretending the close succeeded.
      console.error('[work-preview] forcing native close after acknowledgement timeout')
      destroyWorkPreviewSurface(descriptor.previewId)
    }, 15_000)
  })
  window.on('closed', () => destroyWorkPreviewSurface(descriptor.previewId, false))
  window.on('page-title-updated', event => event.preventDefault())
  window.webContents.on('did-finish-load', () => {
    // The page can finish loading before the trusted shell has mounted its IPC
    // listeners. Replay current state once so READY never looks like WAITING.
    sendWorkPreviewDescriptor(surface)
    sendWorkPreviewEvent(surface, 'work-preview.load-state', {
      previewId: surface.descriptor.previewId,
      ...surface.loadState,
    })
  })
  void window.loadURL(workPreviewShellUrl(descriptor.previewId)).catch(error => {
    console.error('[work-preview] failed to load trusted shell:', error)
    destroyWorkPreviewSurface(descriptor.previewId)
  })
  loadWorkPreviewContent(surface)
  companionPanel.attachPreview(window, descriptor.workItemId)
  return { ok: true, detail: '', descriptor: projectedWorkPreviewDescriptor(surface) }
}

function closeAllWorkPreviewSurfaces(): void {
  for (const previewId of [...workPreviewSurfaces.keys()]) destroyWorkPreviewSurface(previewId)
}

type AuipLaunchPolicy = {
  entryUrl: string
  entryPath: string
  entryRoot: string
  webSocketUrl: string
}

function parseAuipLaunchPolicy(launchUrl: URL): AuipLaunchPolicy | null {
  try {
    if (launchUrl.protocol !== 'file:' || launchUrl.hostname !== '') return null
    const prefix = '#amadeus-auip='
    if (!launchUrl.hash.startsWith(prefix)) return null
    const encoded = launchUrl.hash.slice(prefix.length)
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4)
    const descriptor = JSON.parse(Buffer.from(base64, 'base64').toString('utf8')) as Record<string, unknown>
    if (descriptor.schema !== 'amadeus.auip/launch-v0') return null
    const webSocket = new URL(String(descriptor.webSocketUrl || ''))
    const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(webSocket.hostname.toLowerCase())
    if (
      !loopback
      || !['ws:', 'wss:'].includes(webSocket.protocol)
      || webSocket.pathname !== '/auip/ws'
      || webSocket.search
      || webSocket.hash
      || webSocket.username
      || webSocket.password
      || !webSocket.port
    ) return null
    const entry = new URL(launchUrl.toString())
    entry.hash = ''
    const entryPath = path.resolve(fileURLToPath(entry))
    if (!['.html', '.htm'].includes(path.extname(entryPath).toLowerCase())) return null
    return {
      entryUrl: entry.toString(),
      entryPath,
      entryRoot: path.dirname(entryPath),
      webSocketUrl: webSocket.toString(),
    }
  } catch {
    return null
  }
}

function pathIsWithin(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
}

function isAllowedAuipResource(policy: AuipLaunchPolicy, rawUrl: string): boolean {
  try {
    const target = new URL(rawUrl)
    if (target.protocol === 'data:' || target.protocol === 'blob:') return true
    if (target.protocol === 'file:' && target.hostname === '') {
      return pathIsWithin(policy.entryRoot, fileURLToPath(target))
    }
    if (target.protocol === 'ws:' || target.protocol === 'wss:') {
      return target.toString() === policy.webSocketUrl
    }
    return false
  } catch {
    return false
  }
}

function restrictAuipContentNetwork(targetSession: Electron.Session, policy: AuipLaunchPolicy): void {
  targetSession.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    callback({ cancel: !isAllowedAuipResource(policy, details.url) })
  })
}

function guardAuipEntryNavigation(policy: AuipLaunchPolicy, target: string, event: Electron.Event): void {
  try {
    const destination = new URL(target)
    destination.hash = ''
    const sameEntry = destination.protocol === 'file:'
      && destination.hostname === ''
      && path.resolve(fileURLToPath(destination)).toLowerCase() === policy.entryPath.toLowerCase()
    if (!sameEntry) event.preventDefault()
  } catch {
    event.preventDefault()
  }
}

function settlePendingAuip(
  surface: WorkPreviewSurface,
  result: { ok: boolean; detail: string },
): void {
  const pending = surface.pendingAuip
  if (!pending || pending.settled) return
  pending.settled = true
  clearTimeout(pending.timeout)
  surface.pendingAuip = null
  if (!result.ok && !pending.view.webContents.isDestroyed()) {
    pending.view.webContents.close({ waitForBeforeUnload: false })
  }
  if (!result.ok) {
    surface.presentationPhase = surface.descriptor.lifecycle === 'frozen' ? 'auip-ended' : 'preview'
    publishWorkPreviewPresentation(surface, surface.presentationPhase, result.detail)
  }
  pending.resolve(result)
}

function commitPendingAuip(surface: WorkPreviewSurface, pending: PendingAuipHandoff): void {
  const descriptor = surface.descriptor
  if (surface.pendingAuip !== pending || pending.settled) return
  pending.settled = true
  clearTimeout(pending.timeout)
  surface.pendingAuip = null
  surface.auipView = pending.view
  surface.auipHostSurfaceId = descriptor.hostSurfaceId
  surface.auipAppSessionId = descriptor.appSessionId
  surface.auipAttemptId = descriptor.attemptId
  surface.auipArtifactRef = descriptor.artifactRef
  detachWorkPreviewView(surface)
  surface.window.contentView.addChildView(pending.view)
  if (surface.viewportBounds) pending.view.setBounds(surface.viewportBounds)
  auipAppSurfacesById.set(descriptor.hostSurfaceId, {
    kind: 'work-preview',
    previewId: descriptor.previewId,
    window: surface.window,
    view: pending.view,
    hostSurfaceId: descriptor.hostSurfaceId,
    appSessionId: descriptor.appSessionId,
    attemptId: descriptor.attemptId,
    artifactRef: descriptor.artifactRef,
  })
  publishWorkPreviewPresentation(surface, 'auip-attached')
  if (surface.window.isMinimized()) surface.window.restore()
  surface.window.show()
  surface.window.focus()
  pending.resolve({ ok: true, detail: '' })
}

function reconcilePendingAuipHandoff(surface: WorkPreviewSurface): void {
  const pending = surface.pendingAuip
  if (!pending || pending.settled) return
  const descriptor = surface.descriptor
  if (descriptor.attemptId !== pending.attemptId) {
    settlePendingAuip(surface, {
      ok: false,
      detail: 'Host changed the active Attempt before AUIP Attach completed.',
    })
    return
  }
  if (descriptor.revision <= pending.startRevision) return
  if (descriptor.lifecycle === 'attached') {
    const exactIdentity = descriptor.attemptId === pending.attemptId
      && descriptor.artifactRef === pending.artifactRef
      && descriptor.hostSurfaceId === pending.hostSurfaceId
      && Boolean(descriptor.appSessionId)
    if (!exactIdentity) {
      settlePendingAuip(surface, {
        ok: false,
        detail: 'Host attached a different AUIP Attempt, artifact, AppSession, or surface.',
      })
      return
    }
    if (pending.loaded) commitPendingAuip(surface, pending)
    return
  }
  if (descriptor.lifecycle !== 'handoff') {
    settlePendingAuip(surface, {
      ok: false,
      detail: `Host withdrew AUIP handoff with lifecycle ${descriptor.lifecycle}.`,
    })
  }
}

function reconcileAttachedAuipAuthority(surface: WorkPreviewSurface): void {
  if (!surface.auipView) return
  const descriptor = surface.descriptor
  const exactIdentity = descriptor.lifecycle === 'attached'
    && descriptor.attemptId === surface.auipAttemptId
    && descriptor.artifactRef === surface.auipArtifactRef
    && descriptor.hostSurfaceId === surface.auipHostSurfaceId
    && descriptor.appSessionId === surface.auipAppSessionId
  if (exactIdentity) {
    surface.presentationPhase = 'auip-attached'
    return
  }
  const detail = descriptor.lifecycle === 'frozen'
    ? 'Host ended this AppSession; waiting for the exact surface-close receipt.'
    : 'Host moved to a different Work lifecycle while the prior AppSession still owns this surface.'
  publishWorkPreviewPresentation(
    surface,
    descriptor.lifecycle === 'frozen' ? 'auip-closing' : 'auip-conflict',
    detail,
  )
}

async function waitForMatchingHostHandoff(
  surface: WorkPreviewSurface,
  hostSurfaceId: string,
): Promise<{ attemptId: string; artifactRef: string; revision: number }> {
  const initialAttemptId = surface.descriptor.attemptId
  const deadline = Date.now() + 4000
  while (Date.now() < deadline) {
    if (
      surface.window.isDestroyed()
      || workPreviewSurfaces.get(surface.descriptor.previewId) !== surface
    ) throw new Error('The Work Preview closed before AUIP handoff was authorized.')
    const descriptor = surface.descriptor
    if (descriptor.attemptId !== initialAttemptId) {
      throw new Error('Host changed the active Attempt before AUIP handoff was authorized.')
    }
    if (
      descriptor.lifecycle === 'handoff'
      && descriptor.artifactRef
      && descriptor.hostSurfaceId === hostSurfaceId
    ) {
      return {
        attemptId: descriptor.attemptId,
        artifactRef: descriptor.artifactRef,
        revision: descriptor.revision,
      }
    }
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  throw new Error('Host did not authorize this exact AUIP handoff.')
}

async function waitForWorkPreviewSurface(workItemId: string): Promise<WorkPreviewSurface | undefined> {
  if (!workItemId) return undefined
  const deadline = Date.now() + 4000
  while (Date.now() < deadline) {
    const previewId = workPreviewIdsByWorkItem.get(workItemId)
    const surface = previewId ? workPreviewSurfaces.get(previewId) : undefined
    if (surface?.descriptor.workItemId === workItemId) return surface
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  return undefined
}

async function openAuipInWorkPreview(
  surface: WorkPreviewSurface,
  launchUrl: URL,
  hostSurfaceId: string,
): Promise<{ ok: boolean; detail: string }> {
  if (surface.auipView || surface.pendingAuip) {
    return { ok: false, detail: 'This Work Preview is already attaching an AUIP application.' }
  }
  if (!hostSurfaceId) return { ok: false, detail: 'Missing AUIP host surface identity.' }
  const policy = parseAuipLaunchPolicy(launchUrl)
  if (!policy) return { ok: false, detail: 'Invalid or unsafe AUIP launch descriptor.' }
  let binding: { attemptId: string; artifactRef: string; revision: number }
  try {
    binding = await waitForMatchingHostHandoff(surface, hostSurfaceId)
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) }
  }

  const appView = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      partition: auipStoragePartition(surface.descriptor.workItemId, policy.entryPath),
    },
  })
  appView.setBackgroundColor('#050708')
  appView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  appView.webContents.on('will-attach-webview', event => event.preventDefault())
  appView.webContents.on('will-navigate', (event, target) => {
    guardAuipEntryNavigation(policy, target, event)
  })
  appView.webContents.on('will-redirect', (event, target) => {
    guardAuipEntryNavigation(policy, target, event)
  })
  configureWorkPreviewSession(appView.webContents.session)
  restrictAuipContentNetwork(appView.webContents.session, policy)

  const diagnostics: string[] = []
  appView.webContents.on('console-message', (_event, level, message) => {
    if (level < 2 || !message || diagnostics.includes(message.slice(0, 300))) return
    diagnostics.push(message.slice(0, 300))
    if (diagnostics.length > 3) diagnostics.shift()
  })

  return await new Promise(resolve => {
    const pending: PendingAuipHandoff = {
      view: appView,
      hostSurfaceId,
      attemptId: binding.attemptId,
      artifactRef: binding.artifactRef,
      startRevision: binding.revision,
      loaded: false,
      settled: false,
      timeout: setTimeout(() => {
        settlePendingAuip(surface, {
          ok: false,
          detail: 'Host did not commit AUIP Attach before the handoff deadline.',
        })
      }, 65_000),
      resolve: result => resolve(result.ok || diagnostics.length === 0 ? result : {
        ...result,
        detail: `${result.detail} Application diagnostic: ${diagnostics.join(' | ')}`,
      }),
    }
    surface.pendingAuip = pending
    publishWorkPreviewPresentation(surface, 'auip-preloading')
    // Loading is presentation readiness only. It never commits authority;
    // reconcilePendingAuipHandoff requires a newer exact Host descriptor.
    void appView.webContents.loadURL(launchUrl.toString()).then(() => {
      if (surface.pendingAuip !== pending || pending.settled) return
      pending.loaded = true
      reconcilePendingAuipHandoff(surface)
    }).catch(error => {
      settlePendingAuip(surface, {
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      })
    })
  })
}

// IPC.

function isTrustedBackendRenderer(sender: Electron.WebContents): boolean {
  // Work Preview's outer shell is Amadeus-owned and uses the normal preload;
  // its sandboxed project WebContentsView is deliberately absent here.
  return isTrustedAmadeusRenderer(sender)
    || sender === workGlowWindow?.webContents
}

ipcMain.handle('get-backend-connection', (event) => {
  if (!isTrustedBackendRenderer(event.sender) || !backendOwned) return null
  return {
    url: BACKEND_WS,
    protocols: [...BACKEND_PROTOCOLS],
    instanceNonce: BACKEND_INSTANCE_NONCE,
    authScheme: BACKEND_AUTH_SCHEME,
  }
})
ipcMain.handle('restart-backend', async (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return false
  try {
    await stopBackend()
    await startBackend()
    return true
  } catch (error) {
    console.error('[electron] backend restart failed', error)
    return false
  }
})
ipcMain.handle('backend-startup.failure', (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return null
  return startupFailure
})
ipcMain.handle('backend-startup.recover-character', async (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return { ok: false, error: 'Untrusted startup recovery requester.' }
  let saved = false
  try {
    await recoverCharacterStartup(startupFailure, {
      save: update => {
        const settings = desktopSettings.update(process.env, update)
        saved = true
        return settings
      }, stop: stopBackend, start: startBackend,
    })
    return { ok: true, saved, settings: desktopSettings.snapshot(process.env) }
  } catch (error) {
    return { ok: false, saved, error: error instanceof Error ? error.message : String(error),
      settings: desktopSettings.snapshot(process.env), failure: startupFailure }
  }
})
ipcMain.handle('desktop-settings.get', async (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return null
  await extensionInstaller.refreshValidation()
  return desktopSettings.snapshot(process.env)
})
ipcMain.handle('desktop-theme.get', async event => {
  if (!isTrustedBackendRenderer(event.sender)) return null
  await extensionInstaller.refreshValidation()
  return extensionInstaller.themeState()
})
ipcMain.handle('wallpaper-monitors.get', async event => {
  if (!isTrustedBackendRenderer(event.sender)) return { monitors: [] }
  if (process.platform !== 'win32' || !windowsWallpaper) return { monitors: [] }
  try {
    const monitors = await enumerateWindowsWallpaperMonitors(getPythonCommand(),
      windowsWallpaperHelperScript(PROJECT_ROOT, process.resourcesPath, app.isPackaged))
    return {
      monitors: wallpaperMonitorOptions(monitors, screen.getAllDisplays(),
        display => display.bounds, rect => screen.screenToDipRect(null, rect)),
    }
  } catch (error) {
    console.error('[windows-wallpaper] display enumeration failed:', error)
    return { monitors: [] }
  }
})
ipcMain.handle('window-theme.set', (event, theme: unknown) => {
  if (!isTrustedBackendRenderer(event.sender)) return false
  return setMainWindowTheme(theme)
})
ipcMain.handle('companion-portraits.status', (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return null
  return companionPortraitStatus(COMPANION_PORTRAIT_DIR)
})
ipcMain.handle('desktop-settings.update', (event, update: DesktopSettingsUpdate) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, error: 'Untrusted desktop settings requester.' }
  }
  try {
    const settings = desktopSettings.update(process.env, update || {})
    if (Object.hasOwn(update?.values || {}, 'AMADEUS_UI_THEME')) notifyDesktopThemeChanged()
    return { ok: true, settings }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('desktop-settings.mark-applied', (event, revisions: Record<string, number>) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, error: 'Untrusted desktop settings requester.' }
  }
  try {
    return { ok: true, settings: desktopSettings.markApplied(
      process.env,
      revisions && typeof revisions === 'object' && !Array.isArray(revisions)
        ? Object.fromEntries(Object.entries(revisions).filter(([key]) => key !== EXTENSIONS_ENV)) : {},
    ) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('mcp-connections.upsert', (event, update: McpConnectionUpdate) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, error: 'Untrusted MCP connection requester.' }
  }
  try {
    return { ok: true, settings: desktopSettings.upsertMcpConnection(process.env, update) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('mcp-connections.remove', (event, connectionId: string) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, error: 'Untrusted MCP connection requester.' }
  }
  try {
    return { ok: true, settings: desktopSettings.removeMcpConnection(process.env, connectionId) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('extensions.catalog', async (event, raw: unknown) => {
  if (!isTrustedBackendRenderer(event.sender)) return { ok: false, error: 'Untrusted extension requester.' }
  const action = raw && typeof raw === 'object' && 'action' in raw ? raw.action : undefined
  const dispatch = () => extensionCatalog.dispatch(raw, process.env, url => shell.openExternal(url))
  try {
    if (action === 'health' && backendOwned) await extensionInstaller.refreshUpdateHealth(await extensionStartupStatus())
    return action === 'install' && scheduledExtensionUpdates ? await extensionUpdateBoundary.run(dispatch) : await dispatch()
  }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Plugin update boundary is unavailable' } }
})
ipcMain.handle('extensions.icon', (event, id: string) => {
  if (!isTrustedBackendRenderer(event.sender) || typeof id !== 'string') return null
  return extensionInstaller.icon(id)
})
ipcMain.handle('extensions.install', async (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return { ok: false, error: 'Untrusted extension requester.' }
  const options: Electron.OpenDialogOptions = { title: 'Install Amadeus extension', properties: ['openFile'], filters: [{ name: 'Python wheel', extensions: ['whl'] }] }
  const selection = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options)
  if (selection.canceled || selection.filePaths.length !== 1) return { ok: false, cancelled: true }
  try {
    if (!scheduledExtensionUpdates) return { ok: true, settings: await extensionInstaller.install(selection.filePaths[0]) }
    await extensionCatalog.scheduleLocal(selection.filePaths[0])
    return { ok: true, scheduled: true }
  }
  catch (error) { return error instanceof ExtensionChangeCancelled ? { ok: false, cancelled: true } : { ok: false, error: error instanceof Error ? error.message : 'Extension installation failed' } }
})
ipcMain.handle('extensions.update', async (event, update: ExtensionUpdate) => {
  if (!isTrustedBackendRenderer(event.sender)) return { ok: false, error: 'Untrusted extension requester.' }
  try { return { ok: true, settings: await extensionInstaller.update(update) } }
  catch (error) { return error instanceof ExtensionChangeCancelled ? { ok: false, cancelled: true } : { ok: false, error: error instanceof Error ? error.message : 'Extension update failed' } }
})
ipcMain.handle('extensions.remove', async (event, id: string, options?: ExtensionRemovalOptions) => {
  if (!isTrustedBackendRenderer(event.sender)) return { ok: false, error: 'Untrusted extension requester.' }
  try { return { ok: true, settings: await extensionInstaller.remove(id, options) } }
  catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Extension removal failed' } }
})
ipcMain.handle('chat-avatars.get', (event) => {
  if (!isTrustedBackendRenderer(event.sender)) return null
  return chatAvatars.snapshot()
})
ipcMain.handle('chat-avatars.select', async (event, role: ChatAvatarRole) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, cancelled: false, error: 'Untrusted chat avatar requester.' }
  }
  const active = role === 'assistant' ? await requestActiveCharacter() : null
  const options: Electron.OpenDialogOptions = {
    title: role === 'assistant' ? typeof active?.short_name === 'string' ? `Choose ${active.short_name} avatar` : 'Choose assistant avatar' : 'Choose your avatar',
    buttonLabel: 'Use this image',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }],
  }
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options)
  if (result.canceled || !result.filePaths[0]) {
    return { ok: true, cancelled: true, avatars: chatAvatars.snapshot() }
  }
  try {
    return {
      ok: true,
      cancelled: false,
      avatars: chatAvatars.save(role, result.filePaths[0]),
    }
  } catch (error) {
    return {
      ok: false,
      cancelled: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('chat-avatars.clear', (event, role: ChatAvatarRole) => {
  if (!isTrustedBackendRenderer(event.sender)) {
    return { ok: false, error: 'Untrusted chat avatar requester.' }
  }
  try {
    return { ok: true, avatars: chatAvatars.clear(role) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('wallpaper-auip.setting', (event, phase: unknown, value: unknown) => {
  const isWindowsComposer = process.platform === 'win32'
    && event.senderFrame === event.sender.mainFrame
    && (event.sender === electronSliceWindow?.webContents || event.sender === electronCanvasLifecycle.window?.webContents)
  if (!isWindowsComposer) return { ok: false }
  const key = 'AUIP_INTERACTION_ENABLED'
  try {
    if (phase === 'save' && typeof value === 'boolean') {
      const saved = desktopSettings.update(process.env, { values: { [key]: value } })
      const revisions = saved.pendingRevisions as Record<string, number> | undefined
      return { ok: true, revision: revisions?.[key] }
    }
    if (phase === 'applied' && typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
      desktopSettings.markApplied(process.env, { [key]: value })
      return { ok: true }
    }
  } catch {
    return { ok: false }
  }
  return { ok: false }
})

ipcMain.handle('main-window.focus', (event) => {
  const isWindowsSlice = process.platform === 'win32'
    && (event.sender === electronSliceWindow?.webContents || event.sender === electronCanvasLifecycle.window?.webContents)
  if (!isTrustedBackendRenderer(event.sender) && !isWindowsSlice) return false
  if (!mainWindow) return false
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  return true
})
ipcMain.handle('project-directory.select', async (event) => {
  if (!isTrustedAmadeusRenderer(event.sender)) {
    return { ok: false, cancelled: false, path: '', detail: 'Untrusted Project directory requester.' }
  }
  const options: Electron.OpenDialogOptions = {
    title: 'New Project',
    buttonLabel: 'Use this folder',
    properties: ['openDirectory', 'createDirectory'],
  }
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options)
  const selectedPath = String(result.filePaths[0] || '')
  return {
    ok: !result.canceled && Boolean(selectedPath),
    cancelled: result.canceled || !selectedPath,
    path: selectedPath,
    detail: result.canceled ? '' : selectedPath ? '' : 'No Project directory was selected.',
  }
})
ipcMain.handle('vn-help.open', async (event, page: unknown) => {
  if (!isTrustedAmadeusRenderer(event.sender)) throw new Error('Untrusted VN help requester.')
  const url = page === 'agent' ? 'https://github.com/0xDC00/agent/releases' : page === 'scripts' ? 'https://github.com/0xDC00/scripts' : ''
  if (!url) throw new Error('Unknown VN help page.')
  await shell.openExternal(url)
})
ipcMain.handle('visual-file.select', async (event, kind: unknown, startPath: unknown) => {
  if (!isMainRenderer(event.sender) || event.senderFrame !== event.sender.mainFrame) {
    return { ok: false, cancelled: false, path: '', detail: 'Untrusted visual file requester.' }
  }
  if (kind !== 'model' && kind !== 'core') {
    return { ok: false, cancelled: false, path: '', detail: 'Unknown visual file type.' }
  }
  const options: Electron.OpenDialogOptions = {
    title: kind === 'model' ? 'Choose Live2D model' : 'Choose local Cubism Core',
    buttonLabel: 'Use this file',
    properties: ['openFile'],
    defaultPath: typeof startPath === 'string' && path.isAbsolute(startPath) ? startPath : undefined,
    filters: kind === 'model' ? [{ name: 'Cubism model settings (.model3.json)', extensions: ['json'] }]
      : [{ name: 'Cubism Core (live2dcubismcore.min.js)', extensions: ['js'] }],
  }
  const result = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options)
  const selectedPath = result.filePaths[0] || ''
  if (result.canceled || !selectedPath) return { ok: true, cancelled: true, path: '', detail: '' }
  const valid = path.isAbsolute(selectedPath) && (kind === 'model'
    ? selectedPath.toLowerCase().endsWith('.model3.json')
    : path.basename(selectedPath).toLowerCase() === 'live2dcubismcore.min.js')
  return valid
    ? { ok: true, cancelled: false, path: selectedPath, detail: '' }
    : { ok: false, cancelled: false, path: '', detail: kind === 'model'
      ? 'Select a .model3.json model settings file.' : 'Select the local live2dcubismcore.min.js SDK file.' }
})
ipcMain.handle('vn-file.select', async (event, kind: unknown, startPath: unknown) => {
  if (!isTrustedAmadeusRenderer(event.sender)) {
    return { ok: false, cancelled: false, path: '', detail: 'Untrusted VN file requester.' }
  }
  if (kind !== 'game' && kind !== 'agent' && kind !== 'hook' && kind !== 'script') {
    return { ok: false, cancelled: false, path: '', detail: 'Unknown VN file type.' }
  }
  const options: Electron.OpenDialogOptions = {
    title: 'VN Player', properties: ['openFile'],
    defaultPath: typeof startPath === 'string' && path.isAbsolute(startPath) ? startPath : undefined,
    filters: kind === 'hook' ? [{ name: 'Agent hook script', extensions: ['js'] }]
      : kind === 'script' ? [{ name: 'Game script', extensions: ['txt', 'json'] }]
      : [{ name: 'Executable', extensions: ['exe'] }],
  }
  const result = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options)
  const selectedPath = result.filePaths[0] || ''
  return { ok: !result.canceled && Boolean(selectedPath), cancelled: result.canceled, path: selectedPath, detail: '' }
})
ipcMain.handle('work-preview.open', (event, rawDescriptor: unknown) => {
  if (!isTrustedAmadeusRenderer(event.sender)) return { ok: false, detail: 'Untrusted preview opener.' }
  const descriptor = normalizeWorkPreviewDescriptor(rawDescriptor)
  if (!descriptor) return { ok: false, detail: 'Invalid work preview descriptor.' }
  return createWorkPreviewSurface(descriptor)
})
ipcMain.handle('work-preview.update', (event, rawDescriptor: unknown) => {
  if (!isTrustedAmadeusRenderer(event.sender)) return { ok: false, detail: 'Untrusted preview updater.' }
  const descriptor = normalizeWorkPreviewDescriptor(rawDescriptor)
  if (!descriptor) return { ok: false, detail: 'Invalid work preview descriptor.' }
  return updateWorkPreviewSurface(descriptor)
})
ipcMain.handle('work-preview.get', (event, rawPreviewId: unknown) => {
  const previewId = String(rawPreviewId || '').trim()
  if (!isTrustedAmadeusRenderer(event.sender)) return { ok: false, detail: 'Untrusted preview reader.' }
  const surface = workPreviewSurfaces.get(previewId)
  return surface
    ? { ok: true, detail: '', descriptor: projectedWorkPreviewDescriptor(surface) }
    : { ok: false, detail: 'The preview surface is not open.' }
})
ipcMain.handle('work-preview.reload', (event, rawPreviewId: unknown) => {
  const previewId = String(rawPreviewId || '').trim()
  if (!senderOwnsWorkPreview(event.sender, previewId) && event.sender !== mainWindow?.webContents) {
    return { ok: false, detail: 'Untrusted preview reload.' }
  }
  const surface = workPreviewSurfaces.get(previewId)
  if (!surface) return { ok: false, detail: 'The preview surface is not open.' }
  if (!workPreviewReloadAllowed(surface)) {
    return { ok: false, detail: `Reload is unavailable while Preview is ${surface.descriptor.lifecycle}.` }
  }
  loadWorkPreviewContent(surface, true)
  return { ok: true, detail: '' }
})
ipcMain.handle('work-preview.close', (event, rawPreviewId: unknown) => {
  const previewId = String(rawPreviewId || '').trim()
  if (!senderOwnsWorkPreview(event.sender, previewId) && event.sender !== mainWindow?.webContents) {
    return { ok: false, detail: 'Untrusted preview closer.' }
  }
  const surface = workPreviewSurfaces.get(previewId)
  if (!surface) return { ok: false, detail: 'The preview surface is not open.' }
  const cancellableDetachedPreload = Boolean(
    surface.pendingAuip
    && surface.presentationPhase === 'auip-preloading'
    && !surface.descriptor.appSessionId
    && surface.descriptor.lifecycle !== 'attached',
  )
  if (
    (surface.pendingAuip && !cancellableDetachedPreload)
    || surface.auipView
    || (
      !cancellableDetachedPreload
      && ['auip-preloading', 'auip-attached', 'auip-closing', 'auip-conflict']
        .includes(surface.presentationPhase)
    )
  ) {
    return {
      ok: false,
      detail: 'Leave the exact AppSession and wait for its surface-close receipt before closing this window.',
    }
  }
  return destroyWorkPreviewSurface(previewId)
    ? { ok: true, detail: '' }
    : { ok: false, detail: 'The preview surface is not open.' }
})
ipcMain.handle('work-preview.set-bounds', (event, rawPreviewId: unknown, rawBounds: unknown) => {
  const previewId = String(rawPreviewId || '').trim()
  if (!senderOwnsWorkPreview(event.sender, previewId)) return false
  const surface = workPreviewSurfaces.get(previewId)
  if (!surface || surface.window.isDestroyed()) return false
  const source = recordValue(rawBounds)
  const content = surface.window.getContentBounds()
  const x = Math.max(0, Math.round(Number(source.x || 0)))
  const y = Math.max(0, Math.round(Number(source.y || 0)))
  const width = Math.min(content.width - x, Math.max(0, Math.round(Number(source.width || 0))))
  const height = Math.min(content.height - y, Math.max(0, Math.round(Number(source.height || 0))))
  if (![x, y, width, height].every(Number.isFinite) || width < 32 || height < 32) return false
  surface.viewportBounds = { x, y, width, height }
  if (surface.auipView && !surface.auipView.webContents.isDestroyed()) {
    surface.auipView.setBounds(surface.viewportBounds)
  } else if (surface.previewAttached && !surface.view.webContents.isDestroyed()) {
    surface.view.setBounds(surface.viewportBounds)
  }
  return true
})
// The wallpaper target can be configured in the project .env; a missing or
// unreadable file simply holds no dotenv-sourced value.
function projectDotenvText(): string {
  try { return fs.readFileSync(path.join(PROJECT_ROOT, '.env'), 'utf8') } catch { return '' }
}

function restoreWindowsWallpaper(): Promise<boolean> {
  return stopWallpaperForRenderer(windowsWallpaper, error => {
    console.error('[windows-wallpaper] restoration failed:', error)
    mainWindow?.show()
    dialog.showErrorBox('Amadeus wallpaper recovery', `Wallpaper restoration failed. Recovery will resume on the next wallpaper start.\n${String(error)}`)
  })
}

ipcMain.handle('electron-slice.open', async (event, bridge: unknown) => {
  if (!isMainRenderer(event.sender)) return false
  if (process.platform === 'win32') ensureWindowsWallpaperTray()
  if (windowsWallpaper) {
    const descriptor = normalizeWallpaperBridge(bridge)
    if (!descriptor) return false
    try {
      const snapshot = desktopSettings.snapshot(process.env)
      const startup = resolveWallpaperStartupTarget(
        snapshot.startupValues as Record<string, string> | undefined,
        snapshot.sources as Record<string, unknown> | undefined,
        projectDotenvText())
      // A configured target the desktop cannot resolve fails here, before any
      // mount — never as a silent fallback to the primary display.
      if (startup.error) throw new Error(startup.error)
      const target = startup.target
      let sessionDisplayId: number | null = null
      if (target) {
        // An explicit choice resolves to exactly one display or the session
        // never mounts: no silent takeover of another monitor.
        const monitors = await enumerateWindowsWallpaperMonitors(getPythonCommand(),
          windowsWallpaperHelperScript(PROJECT_ROOT, process.resourcesPath, app.isPackaged))
        const resolution = resolveWallpaperTargetDisplay(target, monitors, screen.getAllDisplays(),
          display => display.bounds, rect => screen.screenToDipRect(null, rect))
        if (resolution.status !== 'resolved') {
          throw new Error(wallpaperTargetProblem(resolution.status, target))
        }
        sessionDisplayId = resolution.display.id
      }
      // Each open re-pins the session display once its choice resolves; a
      // cleared choice falls back to the primary display instead of reusing a
      // stale session display.
      wallpaperSessionDisplayId = sessionDisplayId
      await windowsWallpaper.start(`http://127.0.0.1:${descriptor.assetPort}/wallpaper/lively/index.html`, target)
      return createElectronSliceWindow(bridge)
    } catch (error) {
      await Promise.all([restoreWindowsWallpaper(), handleWindowsWallpaperHostExit(error)])
      console.error('[windows-wallpaper] start failed:', error)
      return false
    }
  }
  return createElectronSliceWindow(bridge)
})
ipcMain.handle('electron-slice.close', async (event, backendStopError?: unknown) => {
  if (!isMainRenderer(event.sender)) return false
  // Explicit user stop has no helper 'exited' callback. Route a failed RPC
  // through the same Windows voice cleanup before restoring the desktop.
  let backendStopped = true
  if (process.platform === 'win32' && typeof backendStopError === 'string') {
    backendStopped = await handleWindowsWallpaperHostExit(new Error(`Backend wallpaper stop failed: ${backendStopError}`))
  } else {
    closeElectronSliceWindow()
  }
  const restored = await restoreWindowsWallpaper()
  return backendStopped && restored
})
ipcMain.handle('electron-slice.set-shape', (event, boundsList: Electron.Rectangle[]) => {
  const canvasWindow = electronCanvasLifecycle.window
  const senderRole = wallpaperShapeSender(
    event.sender,
    electronSliceWindow?.webContents,
    canvasWindow?.webContents,
  )
  const window = senderRole === 'canvas'
    ? canvasWindow
    : senderRole === 'scene'
      ? electronSliceWindow
      : null
  if (!window || window.isDestroyed()) return false
  if (!Array.isArray(boundsList)) return false
  const bounds = window.getContentBounds()
  const normalizedRegions = boundsList.map(item => {
    const left = Math.max(0, Math.round(Number(item?.x || 0)))
    const top = Math.max(0, Math.round(Number(item?.y || 0)))
    const right = Math.min(bounds.width, left + Math.max(0, Math.round(Number(item?.width || 0))))
    const bottom = Math.min(bounds.height, top + Math.max(0, Math.round(Number(item?.height || 0))))
    return { x: left, y: top, width: right - left, height: bottom - top }
  }).filter(item => item.width > 0 && item.height > 0)
  if (senderRole === 'canvas') {
    const result = electronCanvasLifecycle.commitRegions(window, normalizedRegions)
    if (!result.accepted) return false
    if (result.changed) {
      console.log(`[electron-canvas] hit regions updated: ${result.count}`)
    }
    if (result.firstCommit && result.count > 0) {
      console.log(`[electron-canvas] renderer hit regions committed: ${result.count}`)
    }
    return true
  }
  const firstCommit = electronSliceShape === null
  electronSliceShape = normalizedRegions
  if (firstCommit) console.log(`[electron-slice] renderer shape committed: ${electronSliceShape.length} region(s)`)
  reconcileElectronSliceReadiness(window)
  return true
})
ipcMain.handle('auip-app.open', async (
  event,
  rawUrl: string,
  rawSurfaceId?: string,
  rawWorkItemId?: string,
) => {
  let appWindow: BrowserWindow | null = null
  try {
    if (!isPrimaryDesktopRenderer(event.sender)) {
      return { ok: false, detail: 'Untrusted AUIP surface opener.' }
    }
    const hostSurfaceId = String(rawSurfaceId || '').trim()
    const workItemId = String(rawWorkItemId || '').trim()
    if (!hostSurfaceId) return { ok: false, detail: 'Missing AUIP host surface identity.' }
    if (hostSurfaceId && auipAppSurfacesById.has(hostSurfaceId)) {
      return { ok: false, detail: 'The AUIP host surface is already open.' }
    }
    const launchUrl = new URL(String(rawUrl || ''))
    const policy = parseAuipLaunchPolicy(launchUrl)
    if (!policy) {
      return { ok: false, detail: 'Invalid AUIP launch descriptor.' }
    }
    const previewSurface = await waitForWorkPreviewSurface(workItemId)
    if (previewSurface) {
      return await openAuipInWorkPreview(previewSurface, launchUrl, hostSurfaceId)
    }
    if (workItemId) {
      // Every current Host prepare owns a WorkItem and synchronously ensures
      // its unified App Surface before returning. Falling back here could
      // race a delayed open event and create two windows for one authority.
      return {
        ok: false,
        detail: 'The Host did not deliver the exact WorkItem App Surface.',
      }
    }
    // A file URL with an Attach descriptor cannot be opened with openPath
    // (which discards the fragment), and shell.openExternal rejects file URLs
    // on Windows.  Keep the application in its own sandboxed web surface: it
    // receives no preload, Node API, or Amadeus renderer privileges.  The
    // restricted AUIP WebSocket remains its only host capability. This branch
    // exists only for legacy callers that predate WorkItem-bound prepare.
    appWindow = new BrowserWindow({
      width: 1100,
      height: 800,
      minWidth: 480,
      minHeight: 360,
      show: false,
      autoHideMenuBar: true,
      title: '',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        partition: `auip-app-${workPreviewPartitionToken(hostSurfaceId || 'standalone')}`,
      },
    })
    appWindow.setMenuBarVisibility(false)
    appWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    appWindow.webContents.on('will-attach-webview', event => event.preventDefault())
    appWindow.webContents.on('will-navigate', (navigationEvent, url) => {
      guardAuipEntryNavigation(policy, url, navigationEvent)
    })
    appWindow.webContents.on('will-redirect', (navigationEvent, url) => {
      guardAuipEntryNavigation(policy, url, navigationEvent)
    })
    configureWorkPreviewSession(appWindow.webContents.session)
    restrictAuipContentNetwork(appWindow.webContents.session, policy)
    auipAppWindows.add(appWindow)
    if (hostSurfaceId) {
      auipAppSurfacesById.set(hostSurfaceId, {
        kind: 'window',
        window: appWindow,
        hostSurfaceId,
        appSessionId: '',
      })
    }
    appWindow.on('closed', () => {
      auipAppWindows.delete(appWindow as BrowserWindow)
      const hosted = hostSurfaceId ? auipAppSurfacesById.get(hostSurfaceId) : undefined
      if (hosted?.kind === 'window' && hosted.window === appWindow) {
        auipAppSurfacesById.delete(hostSurfaceId)
      }
    })
    await appWindow.loadURL(launchUrl.toString())
    appWindow.show()
    return { ok: true, detail: '' }
  } catch (error) {
    console.error('[electron] AUIP app launch failed:', error)
    if (appWindow && !appWindow.isDestroyed()) appWindow.destroy()
    return {
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
    }
  }
})
ipcMain.handle('auip-app.close', async (
  event,
  rawSurfaceId: string,
  rawAppSessionId?: string,
) => {
  if (!isPrimaryDesktopRenderer(event.sender)) {
    return { ok: false, status: 'failed', detail: 'Untrusted AUIP surface closer.' }
  }
  const hostSurfaceId = String(rawSurfaceId || '').trim()
  const appSessionId = String(rawAppSessionId || '').trim()
  if (!hostSurfaceId) return { ok: false, status: 'failed', detail: 'Missing host surface id.' }
  let hosted = auipAppSurfacesById.get(hostSurfaceId)
  if (!hosted && appSessionId) {
    // A very short AppSession can request closure after Host registration but
    // before the detached view finishes loading. The exact Host pair is still
    // sufficient to cancel that pending presentation and acknowledge closure.
    const pendingSurface = [...workPreviewSurfaces.values()].find(surface => (
      surface.pendingAuip?.hostSurfaceId === hostSurfaceId
      && (
        !surface.descriptor.appSessionId
        || surface.descriptor.appSessionId === appSessionId
      )
    ))
    if (pendingSurface?.pendingAuip) {
      const pending = pendingSurface.pendingAuip
      pending.settled = true
      clearTimeout(pending.timeout)
      pendingSurface.pendingAuip = null
      if (!pending.view.webContents.isDestroyed()) {
        pending.view.webContents.close({ waitForBeforeUnload: false })
      }
      pendingSurface.presentationPhase = 'auip-closing'
      publishWorkPreviewPresentation(pendingSurface, 'auip-closing')
      pending.resolve({ ok: false, detail: 'AppSession closed before its presentation committed.' })
      return { ok: true, status: 'closed', detail: '' }
    }
    hosted = auipAppSurfacesById.get(hostSurfaceId)
  }
  if (!hosted || hosted.window.isDestroyed()) {
    auipAppSurfacesById.delete(hostSurfaceId)
    return { ok: false, status: 'not_found', detail: 'The AUIP host surface is not open.' }
  }
  if (hosted.hostSurfaceId !== hostSurfaceId) {
    return { ok: false, status: 'failed', detail: 'AUIP surface identity mismatch.' }
  }
  if (appSessionId && hosted.appSessionId && hosted.appSessionId !== appSessionId) {
    return { ok: false, status: 'failed', detail: 'AUIP AppSession identity mismatch.' }
  }
  // This is a Host-owned sandboxed surface, not an arbitrary external process.
  // Destroying it avoids an untrusted beforeunload handler defeating an
  // explicit leave request. AppSession truth has already moved to closed.
  auipAppSurfacesById.delete(hostSurfaceId)
  if (hosted.kind === 'window') {
    hosted.window.destroy()
  } else {
    const surface = workPreviewSurfaces.get(hosted.previewId)
    if (surface && surface.auipView === hosted.view) {
      releaseAttachedAuipView(surface)
      const nextPhase: WorkPreviewPresentationPhase = surface.descriptor.lifecycle === 'frozen'
        ? 'auip-ended'
        : surface.descriptor.lifecycle === 'attached'
          ? 'auip-closing'
          : 'preview'
      publishWorkPreviewPresentation(surface, nextPhase)
      if (nextPhase === 'preview' && surface.descriptor.url) {
        if (!surface.view.webContents.getURL()) loadWorkPreviewContent(surface)
        else if (surface.loadedContentRevision < surface.descriptor.contentRevision) {
          loadWorkPreviewContent(surface, true)
        }
      }
    } else if (!hosted.view.webContents.isDestroyed()) {
      hosted.view.webContents.close({ waitForBeforeUnload: false })
    }
  }
  return { ok: true, status: 'closed', detail: '' }
})
ipcMain.handle('work-overlay.open', (event) => {
  if (!isMainRenderer(event.sender)) return false
  createWorkOverlayWindow()
  return true
})
ipcMain.handle('work-overlay.close', (event) => {
  if (!isPrimaryDesktopRenderer(event.sender)) return false
  closeWorkOverlayWindow()
  return true
})
ipcMain.handle('work-overlay.set-mouse-ignore', (event, ignore: boolean) => {
  if (!isWorkPanelRenderer(event.sender)) return false
  if (!workPanelWindow) return false
  setWorkOverlayMousePassthrough(Boolean(ignore))
  return true
})
ipcMain.handle('work-overlay.set-panel-bounds', (event, bounds: Electron.Rectangle) => {
  if (!isWorkPanelRenderer(event.sender)) return false
  if (!bounds) return false
  const display = wallpaperDisplay().bounds
  const next = {
    x: Math.round(display.x + Number(bounds.x || 0)),
    y: Math.round(display.y + Number(bounds.y || 0)),
    width: Math.round(Number(bounds.width || 0)),
    height: Math.round(Number(bounds.height || 0)),
  }
  if (next.width <= 0 || next.height <= 0) return false
  workOverlayPanelBounds = next
  workOverlayHitRegions = [next]
  return true
})
ipcMain.handle('work-overlay.set-hit-regions', (event, boundsList: Electron.Rectangle[]) => {
  if (!isWorkPanelRenderer(event.sender)) return false
  if (!Array.isArray(boundsList)) return false
  const display = wallpaperDisplay().bounds
  const next = boundsList
    .map(bounds => ({
      x: Math.round(display.x + Number(bounds.x || 0)),
      y: Math.round(display.y + Number(bounds.y || 0)),
      width: Math.round(Number(bounds.width || 0)),
      height: Math.round(Number(bounds.height || 0)),
    }))
    .filter(bounds => bounds.width > 0 && bounds.height > 0)
  if (next.length === 0) return false
  workOverlayHitRegions = next
  workOverlayPanelBounds = next[0]
  return true
})

// app lifecycle.

if (!app.isPackaged && process.argv.includes('--amadeus-dev-launcher')) {
  // Electron owns cleanup. Launcher IPC disconnect also covers a lost terminal
  // or crashed launcher; Windows Electron's stdin is not a usable lifetime pipe.
  const requestQuit = () => { if (!applicationLifecycle.isQuitting) app.quit() }
  process.on('message', message => { if (message === 'amadeus-dev-quit') requestQuit() })
  process.once('disconnect', requestQuit)
  process.on('SIGINT', requestQuit)
  process.on('SIGTERM', requestQuit)
  if (!process.connected) requestQuit()
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
}

app.on('second-instance', (_event, commandLine) => {
  if (wantsWorkOverlay(commandLine)) {
    createWorkOverlayWindow()
    return
  }
  const request = applicationLifecycle.requestMainWindow(Boolean(mainWindow && !mainWindow.isDestroyed()))
  if (request === 'defer') return
  if (request === 'create') {
    createWindow()
  }
  if (!mainWindow) return
  mainWindow.show()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
})

async function restoreBuiltinTheme(): Promise<void> {
  try {
    await extensionInstaller.restoreBuiltinTheme()
    setMainWindowTheme('classic')
  } catch (error) {
    dialog.showErrorBox('Cannot restore the interface theme',
      `${error instanceof Error ? error.message : String(error)}\nIf AMADEUS_UI_THEME is set by your launch environment, remove that override and restart Amadeus.`)
  }
}

function ensureWindowsWallpaperTray(): void {
  if (windowsWallpaperTray) return
  const showMain = () => {
    if (!mainWindow || mainWindow.isDestroyed()) createWindow()
    if (mainWindow?.isMinimized()) mainWindow.restore()
    mainWindow?.show()
    mainWindow?.focus()
  }
  windowsWallpaperTray = new WindowsWallpaperTray(APP_ICON_PATH, showMain, () => app.quit(), () => { void restoreBuiltinTheme() })
}

// before-quit is not emitted for Windows shutdown/logoff. Start best-effort
// cleanup at the query event, without treating a cancelled query as quit intent.
// Durable process evidence and boot retirement handle termination at any point.
app.on('browser-window-created', (_event, window) => {
  if (process.platform !== 'win32') return
  const endSession = (confirmed: boolean) => {
    if (confirmed) extensionCatalog.stopAutomaticChecking()
    void applicationLifecycle.handleSessionEnd(confirmed, async () => {
      try { await windowsWallpaper?.stop() }
      finally { await stopBackend() }
    }, error => console.error('[electron] session-end cleanup failed:', error))
  }
  window.on('query-session-end', () => endSession(false))
  window.on('session-end', () => endSession(true))
})

app.whenReady().then(async () => {
  if (applicationLifecycle.isQuitting) return
  // This change owns Windows startup only; retain the existing non-Windows
  // second-instance lifecycle until that path is qualified independently.
  if (process.platform === 'win32' && !gotSingleInstanceLock) return
  if (process.platform === 'win32' && wantsWallpaper()) {
    ensureWindowsWallpaperTray()
  }
  let backendStartFailed = false
  try {
    await extensionInstaller.prepareStartup()
    if (extensionCatalog.hasScheduled()) await extensionCatalog.applyScheduled(extensionUpdateBoundary)
  }
  catch (error) { desktopSettings.reportExtensionWarning(error instanceof Error ? error.message : 'Scheduled plugin installation failed; review Manage plugins.') }
  try {
    await startBackend()
  } catch (error) {
    backendStartFailed = true
    console.error('[electron] backend failed to become ready', error)
  }
  if (applicationLifecycle.isQuitting) return
  if (!mainWindow || mainWindow.isDestroyed()) createWindow()
  extensionCatalog.startAutomaticChecking()
  if (process.platform === 'win32' && (backendStartFailed || windowsWallpaperTray?.hasIcon === false)) mainWindow?.show()
  if (applicationLifecycle.completeStartup()) {
    mainWindow?.show()
    mainWindow?.focus()
  }
  if (wantsWorkOverlay()) createWorkOverlayWindow()
  screen.on('display-metrics-changed', updateElectronSliceBounds)
  screen.on('display-added', updateElectronSliceBounds)
  screen.on('display-removed', updateElectronSliceBounds)

  app.on('activate', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show()
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    } else {
      createWindow()
      mainWindow?.show()
      mainWindow?.focus()
    }
  })
})

app.on('window-all-closed', () => {
  app.quit()
})

app.on('before-quit', (event) => {
  extensionCatalog.stopAutomaticChecking()
  closeElectronSliceWindow()
  closeWorkOverlayWindow()
  closeAllWorkPreviewSurfaces()
  for (const appWindow of auipAppWindows) appWindow.close()
  auipAppWindows.clear()
  auipAppSurfacesById.clear()
  if (!applicationLifecycle.beginQuit(Boolean(pythonProcess) || windowsWallpaper !== null)) return
  event.preventDefault()
  void applicationLifecycle.finishQuit(async () => {
    try { await windowsWallpaper?.stop() }
    catch (error) {
      console.error('[windows-wallpaper] exit cleanup failed:', error)
      dialog.showErrorBox('Amadeus wallpaper recovery', `Wallpaper restoration failed. Recovery will resume on the next wallpaper start.\n${String(error)}`)
    }
    await stopBackend()
  }, error => console.error('[electron] exit cleanup failed:', error), () => app.quit())
})
