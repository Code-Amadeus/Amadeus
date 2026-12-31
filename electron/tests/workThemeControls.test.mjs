import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { loadTypeScript } from './helpers/loadTypeScript.mjs'

const { themeTokenNames } = loadTypeScript(new URL('../src/shared/themeTokens.generated.ts', import.meta.url))
const css = fs.readFileSync(new URL('../src/renderer/styles/workSurface.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')

// Top-level rules only; the themed Work controls are not inside media queries.
function rules(source) {
  const found = []
  let depth = 0, start = 0, selector = ''
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '{') {
      if (depth === 0) { selector = source.slice(start, i).trim(); start = i + 1 }
      depth++
    } else if (source[i] === '}') {
      depth--
      if (depth === 0) { found.push({ selector, body: source.slice(start, i) }); start = i + 1 }
    }
  }
  return found
}

const themed = rules(css).filter(rule => rule.selector.includes('[data-theme-extension]'))
const COLOR_PROPERTIES = /^(color|background|background-color|border-color|box-shadow)$/

test('themed Work controls take every colour from allowed theme tokens', () => {
  assert.ok(themed.length > 0)
  for (const rule of themed) {
    for (const declaration of rule.body.split(';').map(part => part.trim()).filter(Boolean)) {
      const [property, ...rest] = declaration.split(':')
      const value = rest.join(':')
      assert.match(property.trim(), COLOR_PROPERTIES, `${rule.selector}: only colours change`)
      assert.doesNotMatch(value, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, `${rule.selector}: no literal colour`)
      for (const [, token] of value.matchAll(/var\((--[\w-]+)\)/g)) {
        assert.ok(themeTokenNames.includes(token), `${rule.selector}: ${token} is not a theme protocol token`)
      }
    }
  }
})

test('the themed set covers default, hover and selected button states', () => {
  const selectors = themed.flatMap(rule => rule.selector.split(',').map(part => part.trim()))
  for (const expected of [
    'html[data-theme-extension] .crt-command-bar button',
    'html[data-theme-extension] .crt-command-bar button:not(:disabled):hover',
    'html[data-theme-extension] .crt-action-grid button',
    'html[data-theme-extension] .crt-action-grid button:not(:disabled):hover',
    'html[data-theme-extension] .crt-stage-index button',
    'html[data-theme-extension] .crt-stage-index button:hover',
    'html[data-theme-extension] .crt-stage-index button.active',
  ]) assert.ok(selectors.includes(expected), expected)
})

test('without a theme extension the built-in Work control rules stay literal', () => {
  // The default look must not start depending on tokens a theme could change.
  const builtIn = rules(css).filter(rule => !rule.selector.includes('[data-theme-extension]')
    && /\.crt-(command-bar|action-grid|stage-index) button/.test(rule.selector))
  assert.ok(builtIn.length > 0)
  for (const rule of builtIn) {
    for (const token of themeTokenNames) assert.ok(!rule.body.includes(`var(${token})`), `${rule.selector} uses ${token}`)
  }
})

test('the completed-stage status colour is not overridden by the theme', () => {
  for (const rule of themed) assert.ok(!/\.complete(?!\))/.test(rule.selector.replace(/:not\(\.complete\)/g, '')), rule.selector)
})
