import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import path from 'node:path'
import test from 'node:test'
import {
  dotenvConfiguredTarget,
  enumerateWindowsWallpaperMonitors,
  parseWallpaperMonitors,
  rectsMatchWithin,
  resolveWallpaperStartupTarget,
  resolveWallpaperTargetDisplay,
  wallpaperMonitorOptions,
  wallpaperMonitorTarget,
  wallpaperTargetProblem,
  windowsWallpaperHelperScript,
} from '../src/main/wallpaperTarget.ts'

// The persisted identity is Lively's display DeviceId — the device-interface
// path GetScreens reports, shaped here like a real one; the GDI device name
// only feeds labels. Electron displays contribute labels and bounds.
const primary = {
  monitor: '\\\\.\\DISPLAY1',
  deviceId: '\\\\?\\DISPLAY#SAM0A8F#5&2618d42e&0&UID512#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}',
  x: 0, y: 0, width: 1920, height: 1080, primary: true,
}
const secondary = {
  monitor: '\\\\.\\DISPLAY2',
  deviceId: '\\\\?\\DISPLAY#GSM5BC7#5&2f3a2e4f&0&UID4352#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}',
  x: 1920, y: 0, width: 2560, height: 1440, primary: false,
}
const left = {
  monitor: '\\\\.\\DISPLAY3',
  deviceId: '\\\\?\\DISPLAY#DELA1B2#7&9f1c30ab&1&UID8960#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}',
  x: -1600, y: 0, width: 1600, height: 900, primary: false,
}
const monitors = [primary, secondary, left]
const wire = monitors.map(m => ({
  Monitor: m.monitor, DeviceId: m.deviceId, X: m.x, Y: m.y, Width: m.width, Height: m.height, Primary: m.primary,
}))

// Synthetic screen topology: a display's DIP bounds are the conversion of its
// physical Win32 rectangle at its own scale factor — exactly how Electron
// derives display.bounds — and the converter answers like
// screen.screenToDipRect: the display whose physical area contains the rect's
// center contributes the scale factor, and fractional ratios round up.
const scale = factor => ({ x, y, width, height }) => ({
  x: Math.round(x * factor), y: Math.round(y * factor),
  width: Math.round(width * factor), height: Math.round(height * factor),
})
const dip = factor => ({ x, y, width, height }) => ({
  x: Math.round(x / factor), y: Math.round(y / factor),
  width: Math.round(width / factor), height: Math.round(height / factor),
})
const ceilDip = factor => ({ x, y, width, height }) => ({
  x: Math.ceil(x / factor), y: Math.ceil(y / factor),
  width: Math.ceil(width / factor), height: Math.ceil(height / factor),
})
const topology = [
  { id: 1, label: 'Main', scaleFactor: 1, physical: primary },
  { id: 2, label: 'Right', scaleFactor: 1.5, physical: secondary },
  { id: 3, label: 'Left', scaleFactor: 1, physical: left },
]
const displays = topology.map(({ physical, scaleFactor, ...rest }) => ({
  ...rest, scaleFactor, dipBounds: ceilDip(scaleFactor)(physical),
}))
const dipBoundsOf = display => display.dipBounds
const win32RectToDip = rect => {
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  const host = topology.find(({ physical }) => cx >= physical.x && cx < physical.x + physical.width
    && cy >= physical.y && cy < physical.y + physical.height)
  return ceilDip(host?.scaleFactor ?? 1)(rect)
}

test('blank or absent choices keep the historical primary-display behavior', () => {
  assert.equal(wallpaperMonitorTarget(undefined), undefined)
  assert.equal(wallpaperMonitorTarget(''), undefined)
  assert.equal(wallpaperMonitorTarget('   '), undefined)
  assert.equal(resolveWallpaperTargetDisplay(undefined, monitors, displays, dipBoundsOf, win32RectToDip).status, 'default')
  assert.equal(resolveWallpaperTargetDisplay('', monitors, displays, dipBoundsOf, win32RectToDip).status, 'default')
})

test('an explicit choice resolves to exactly one Electron display', () => {
  const target = wallpaperMonitorTarget(` ${secondary.deviceId} `)
  const resolution = resolveWallpaperTargetDisplay(target, monitors, displays, dipBoundsOf, win32RectToDip)
  assert.equal(resolution.status, 'resolved')
  assert.equal(resolution.display.id, 2)
  assert.equal(resolution.descriptor.deviceId, secondary.deviceId)
})

test('negative display origins participate in correlation', () => {
  const resolution = resolveWallpaperTargetDisplay(left.deviceId, monitors, displays, dipBoundsOf, win32RectToDip)
  assert.equal(resolution.status, 'resolved')
  assert.equal(resolution.display.id, 3)
})

test('a GDI device name is never a resolvable target', () => {
  const resolution = resolveWallpaperTargetDisplay('\\\\.\\DISPLAY2', monitors, displays, dipBoundsOf, win32RectToDip)
  assert.equal(resolution.status, 'disconnected')
})

test('a disconnected or ambiguous target reports without choosing a display', () => {
  for (const [monitorList, displayList, target, status] of [
    [[primary, left], displays, secondary.deviceId, 'disconnected'],
    [[primary, { ...primary, monitor: '\\\\.\\DISPLAY9' }, { ...primary, monitor: '\\\\.\\DISPLAY9' }],
      displays, primary.deviceId, 'ambiguous'],
    [[primary, { ...secondary, x: 3840 }], displays, secondary.deviceId, 'unmatched'],
    [[primary, secondary, { ...secondary, monitor: '\\\\.\\DISPLAY4' }],
      [...displays, { id: 4, label: 'Dup', scale: 1.5, dipBounds: dip(1.5)(secondary) }],
      secondary.deviceId, 'ambiguous'],
  ]) {
    const resolution = resolveWallpaperTargetDisplay(target, monitorList, displayList, dipBoundsOf, win32RectToDip)
    assert.equal(resolution.status, status)
    assert.ok(wallpaperTargetProblem(status, target).includes('DISPLAY'))
    assert.ok(!('display' in resolution))
  }
})

test('physical conversion absorbs one-pixel DIP rounding in both directions', () => {
  assert.equal(rectsMatchWithin(scale(1.5)(dip(1.5)(secondary)), secondary), true)
  assert.equal(rectsMatchWithin({ x: 0, y: 0, width: 2560, height: 1440 }, secondary), false)
  assert.equal(rectsMatchWithin({ ...secondary, x: secondary.x + 2 }, secondary), false)
})

test('parseWallpaperMonitors rejects missing or malformed entries', () => {
  assert.deepEqual(parseWallpaperMonitors({ monitors: wire }), monitors)
  for (const bad of [{}, { monitors: null },
    { monitors: [{ Monitor: '\\\\.\\DISPLAY1', DeviceId: primary.deviceId, X: 0, Y: 0, Width: 0, Height: 1080 }] }]) {
    assert.throws(() => parseWallpaperMonitors(bad))
  }
})

test('a monitor without a DeviceId is omitted while valid monitors stay selectable', () => {
  const unidentified = { Monitor: '\\\\.\\DISPLAY7', DeviceId: '', X: 0, Y: 0, Width: 800, Height: 600, Primary: false }
  const parsed = parseWallpaperMonitors({ monitors: [unidentified, wire[1], wire[0]] })
  assert.deepEqual(parsed, [secondary, primary], 'the unidentified entry never reaches resolution')
  // The valid secondary remains resolvable to its Electron display.
  const resolution = resolveWallpaperTargetDisplay(secondary.deviceId, parsed, displays, dipBoundsOf, win32RectToDip)
  assert.equal(resolution.status, 'resolved')
  assert.equal(resolution.display.id, 2)
  // Even the unidentified entry's own GDI name cannot become a target.
  assert.equal(parseWallpaperMonitors({ monitors: [unidentified] }).length, 0)
  assert.deepEqual(parseWallpaperMonitors({ monitors: [unidentified, wire[0]] }), [primary])
})

test('a dotenv-only configured target resolves as the effective startup value', () => {
  const dotenv = [
    '# synthetic project dotenv — no real monitor identifiers',
    'AMADEUS_OTHER_SETTING=1',
    `AMADEUS_WALLPAPER_MONITOR=${secondary.deviceId}`,
  ].join('\n')
  const startup = resolveWallpaperStartupTarget({}, { AMADEUS_WALLPAPER_MONITOR: 'dotenv' }, dotenv)
  assert.equal(startup.error, undefined)
  assert.equal(startup.target, secondary.deviceId)
  // …and that resolved value selects the secondary display, not the primary.
  const resolution = resolveWallpaperTargetDisplay(startup.target, monitors, displays, dipBoundsOf, win32RectToDip)
  assert.equal(resolution.status, 'resolved')
  assert.equal(resolution.display.id, 2)
})

test('dotenv parsing covers quoting, comments, duplicates and blank values', () => {
  const id = secondary.deviceId
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR=${id}`), { status: 'value', value: id })
  assert.deepEqual(dotenvConfiguredTarget(`export AMADEUS_WALLPAPER_MONITOR=${id}`), { status: 'value', value: id })
  // Single quotes process only the \\ and \' escapes in python-dotenv, so a
  // DeviceId's backslashes must be doubled there too — writing them unescaped
  // collapses the leading pair and the value no longer matches any display.
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR='${id.replace(/\\/g, '\\\\')}'`), { status: 'value', value: id })
  assert.notEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR='${id}'`).value, id)
  // Double quotes decode python-dotenv escapes, so backslashes must be doubled there.
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR="${id.replace(/\\/g, '\\\\')}"`), { status: 'value', value: id })
  // DeviceIds contain '#'; only whitespace-preceded hashes start comments.
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR=${id}  # secondary screen`),
    { status: 'value', value: id })
  // Last assignment wins, matching python-dotenv dict semantics.
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR=obsolete\nAMADEUS_WALLPAPER_MONITOR=${id}`),
    { status: 'value', value: id })
  assert.deepEqual(dotenvConfiguredTarget('AMADEUS_OTHER_SETTING=1\n'), { status: 'absent' })
  assert.deepEqual(dotenvConfiguredTarget('AMADEUS_WALLPAPER_MONITOR=\n'), { status: 'value', value: '' })
  // Variable interpolation belongs to the backend parser; the desktop must not guess it.
  assert.deepEqual(dotenvConfiguredTarget('AMADEUS_WALLPAPER_MONITOR=${DISPLAY_TARGET}'), { status: 'interpolated' })
})

test('an interpolated dotenv target fails before mount with a clear error', () => {
  const startup = resolveWallpaperStartupTarget({}, { AMADEUS_WALLPAPER_MONITOR: 'dotenv' },
    'AMADEUS_WALLPAPER_MONITOR=${DISPLAY_TARGET}')
  assert.equal(startup.target, undefined)
  assert.match(startup.error, /AMADEUS_WALLPAPER_MONITOR/)
  assert.match(startup.error, /interpolation/)
})

test('environment and user startup values win over the dotenv target', () => {
  const dotenv = `AMADEUS_WALLPAPER_MONITOR=${secondary.deviceId}`
  for (const source of ['environment', 'user']) {
    const startup = resolveWallpaperStartupTarget(
      { AMADEUS_WALLPAPER_MONITOR: ` ${primary.deviceId} ` },
      { AMADEUS_WALLPAPER_MONITOR: source }, dotenv)
    assert.equal(startup.target, primary.deviceId, `${source} precedence`)
  }
})

test('no configuration anywhere keeps the primary-display default', () => {
  for (const sources of [{}, { AMADEUS_WALLPAPER_MONITOR: 'default' }]) {
    const startup = resolveWallpaperStartupTarget({}, sources, 'AMADEUS_OTHER_SETTING=1')
    assert.equal(startup.target, undefined)
    assert.equal(startup.error, undefined)
  }
  // A blank dotenv value is a deliberate unset, not an error.
  const blank = resolveWallpaperStartupTarget({}, { AMADEUS_WALLPAPER_MONITOR: 'dotenv' },
    'AMADEUS_WALLPAPER_MONITOR=   ')
  assert.equal(blank.target, undefined)
  assert.equal(blank.error, undefined)
})

test('monitor options persist the DeviceId and label by device name', () => {
  const options = wallpaperMonitorOptions(monitors, displays, dipBoundsOf, win32RectToDip)
  assert.equal(options.length, 3)
  assert.deepEqual(options.map(o => o.monitor), monitors.map(m => m.deviceId))
  assert.match(options[0].label, /DISPLAY1/)
  assert.match(options[0].label, /Primary/)
  assert.match(options[1].label, /DISPLAY2/)
  assert.match(options[1].label, /2560×1440/)
  assert.doesNotMatch(options[2].label, /Primary/)
})

function fakeSpawn(lines) {
  return () => {
    const child = new EventEmitter()
    child.stdout = new EventEmitter()
    child.stderr = new EventEmitter()
    queueMicrotask(() => queueMicrotask(() => {
      for (const line of lines) child.stdout.emit('data', line)
      child.emit('exit', 0)
    }))
    return child
  }
}

test('enumeration parses the helper screens report', async () => {
  const parsed = await enumerateWindowsWallpaperMonitors('python', 'helper.py',
    fakeSpawn([JSON.stringify({ monitors: wire })]))
  assert.deepEqual(parsed, monitors)
})

test('helper script path follows packaged resources layout', () => {
  assert.equal(windowsWallpaperHelperScript('root', 'res', false),
    path.join('root', 'electron', 'resources', 'windows-wallpaper', 'helper.py'))
  assert.equal(windowsWallpaperHelperScript('root', 'res', true),
    path.join('res', 'windows-wallpaper', 'helper.py'))
})

// --- Regression reproductions for Lucas1479's review cases (red until fixed) ---

test('REPRO 175pct: connected 4K monitor at 175% scaling must resolve, not report unmatched', () => {
  // Lucas1479's measured topology: Win32 physical 3840x2160, Electron DIP bounds
  // 2195x1235, and screen.dipToScreenRect(null, bounds) inflates to 3842x2162.
  const mon4k = {
    monitor: '\\\\.\\DISPLAY1',
    deviceId: '\\\\?\\DISPLAY#SAM4K175#1&a1b2c3d4&0&UID100#{e6f07b5f-ee97-4a90-b076-33f57bf4eaa7}',
    x: 0, y: 0, width: 3840, height: 2160, primary: true,
  }
  // The maintainer-measured values: DIP bounds 2195x1235 are the exact
  // screenToDipRect conversion of the physical rectangle (ceil of 3840/1.75
  // and 2160/1.75), while the inverse dipToScreenRect inflates to 3842x2162 —
  // beyond the one-pixel tolerance, which is why comparing in DIP is required.
  assert.deepEqual(ceilDip(1.75)(mon4k), { x: 0, y: 0, width: 2195, height: 1235 })
  assert.deepEqual(scale(1.75)(ceilDip(1.75)(mon4k)).width > mon4k.width - 1, true)
  const dipBounds175 = ceilDip(1.75)(mon4k)
  const display175 = { id: 11, label: '4K', scaleFactor: 1.75, dipBounds: dipBounds175 }
  const resolution = resolveWallpaperTargetDisplay(mon4k.deviceId, [mon4k], [display175],
    display => display.dipBounds, rect => ceilDip(1.75)(rect))
  assert.equal(resolution.status, 'resolved')
  if (resolution.status === 'resolved') assert.equal(resolution.display.id, 11)
})

test('REPRO dotenv: single-quoted escaped backslashes collapse like python-dotenv', () => {
  const id = secondary.deviceId
  const doubled = id.replace(/\\/g, '\\\\')
  // python-dotenv parses the single-quoted doubled-backslash form to the real DeviceId.
  assert.deepEqual(dotenvConfiguredTarget(`AMADEUS_WALLPAPER_MONITOR='${doubled}'`), { status: 'value', value: id })
})
