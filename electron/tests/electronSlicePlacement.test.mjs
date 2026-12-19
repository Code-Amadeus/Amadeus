import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import ts from 'typescript'
import { wallpaperWindowPolicy } from '../src/main/wallpaperWindowPolicy.ts'

// Exercise the real main-process bounds functions against inert synthetic displays.
const source = fs.readFileSync(new URL('../src/main/index.ts', import.meta.url), 'utf8')
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.ES2022, true)
const names = new Set(['electronSliceDisplay', 'electronSliceBounds', 'electronCanvasBounds'])
const functions = ast.statements
  .filter(s => ts.isFunctionDeclaration(s) && names.has(s.name?.text))
  .map(s => s.getText(ast))
  .join('\n')
const compiled = ts.transpileModule(functions, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText

const primary = {
  id: 101,
  label: 'Synthetic Primary',
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
}
const secondary = {
  id: 202,
  label: 'Synthetic Secondary',
  bounds: { x: 1920, y: -240, width: 2560, height: 1440 },
}
const layout = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }

function loadGeometry(wanted, draggable) {
  const screen = {
    getPrimaryDisplay: () => primary,
    getAllDisplays: () => [primary, secondary],
  }
  const fakeProcess = {
    platform: 'win32',
    env: wanted ? { AMADEUS_WALLPAPER_MONITOR: wanted } : {},
  }
  return new Function(
    'electronSliceLayout',
    'wallpaperWindowPolicy',
    'process',
    'screen',
    'wantsSliceDraggableControls',
    `${compiled}; return { electronSliceBounds, electronCanvasBounds };`,
  )(
    layout,
    wallpaperWindowPolicy,
    fakeProcess,
    screen,
    () => draggable,
  )
}

for (const wanted of ['Synthetic Secondary', '202']) {
  test(`monitor lookup text cannot move slice placement off the existing Slice display (${wanted})`, () => {
    const geometry = loadGeometry(wanted, true)

    assert.deepEqual(geometry.electronSliceBounds(), primary.bounds)
    assert.deepEqual(geometry.electronCanvasBounds(), { x: 480, y: 270, width: 960, height: 540 })
  })
}

test('default slice placement remains the authored canvas on the existing Slice display', () => {
  const geometry = loadGeometry(undefined, false)

  assert.deepEqual(geometry.electronSliceBounds(), { x: 480, y: 270, width: 960, height: 540 })
  assert.deepEqual(geometry.electronCanvasBounds(), { x: 480, y: 270, width: 960, height: 540 })
})
