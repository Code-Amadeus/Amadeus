import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalogRoot = path.join(root, 'config/catalog')
const check = process.argv.includes('--check')
const files = fs.readdirSync(catalogRoot, { recursive: true }).filter(name => name.endsWith('.json')).sort()
const groups = files.map(name => JSON.parse(fs.readFileSync(path.join(catalogRoot, name), 'utf8')))
const extensionProfile = JSON.parse(fs.readFileSync(path.join(root, 'server/extensions/profile.json'), 'utf8'))
const ids = new Set()
const backendIds = new Set()
const keys = new Set()
const translations = {}
const runtimeKeys = new Set()
const applications = ['frontend', 'host', 'backend_restart', 'desktop_restart']
function knownKeys(value, allowed) {
  for (const key of Object.keys(value)) assert.ok(allowed.includes(key), `Unknown declaration property ${key}`)
}
function localized(text) {
  knownKeys(text, ['en-US', 'zh-CN'])
  for (const locale of ['en-US', 'zh-CN']) assert.equal(typeof text?.[locale], 'string', `Missing ${locale} text`)
  assert.ok(text['en-US'] && text['zh-CN'], 'Empty localized text')
  assert.ok(!translations[text['en-US']] || translations[text['en-US']] === text['zh-CN'], `Conflicting translation: ${text['en-US']}`)
  translations[text['en-US']] = text['zh-CN']
}
for (const group of groups) {
  knownKeys(group, ['id', 'title', 'description', 'ui_description', 'desktop', 'apply', 'config', 'section', 'voice_backend', 'order'])
  assert.match(group.id, /^[a-z][a-z0-9_]*$/)
  assert.ok(!ids.has(group.id), `Duplicate group ${group.id}`)
  ids.add(group.id)
  localized(group.title)
  localized(group.description)
  if (group.ui_description !== undefined) localized(group.ui_description)
  if (group.section) assert.ok(['output', 'remote', 'input', 'roles', 'providers', 'routing'].includes(group.section))
  if (group.order !== undefined) assert.ok(Number.isInteger(group.order))
  if (group.voice_backend) {
    const backend = group.voice_backend
    knownKeys(backend, ['id', 'label', 'deployment', 'factory', 'probe', 'summary', 'order', 'streaming', 'reference_conditioning'])
    assert.match(backend.id, /^[a-z][a-z0-9_]*$/)
    assert.ok(backend.id !== 'disabled' && !backendIds.has(backend.id), `Duplicate/reserved voice backend ${backend.id}`)
    backendIds.add(backend.id)
    localized(backend.label)
    assert.ok(['embedded', 'remote'].includes(backend.deployment))
    assert.ok(group.section)
    assert.ok(Number.isInteger(backend.order))
    assert.equal(typeof backend.summary, 'string')
    assert.equal(typeof backend.reference_conditioning, 'boolean')
    const entry = /^tts\.backends\.[a-z_]+:[A-Za-z_]\w*$/
    assert.match(backend.factory, entry)
    assert.match(backend.probe, entry)
    if (typeof backend.streaming !== 'boolean') assert.match(backend.streaming, entry)
  }
  assert.equal(typeof group.desktop, 'boolean')
  assert.ok(applications.includes(group.apply), `Missing/invalid application policy for ${group.id}`)
  assert.ok(Object.keys(group.config).length, 'Empty configuration group')
  for (const [key, field] of Object.entries(group.config)) {
    knownKeys(field, ['type', 'title', 'description', 'ui_description', 'icon', 'default', 'desktop_default', 'secret', 'options', 'schemes', 'min', 'max', 'step', 'computed_default', 'example', 'example_active', 'accepted_values', 'true_values', 'aliases', 'setting', 'control', 'scope', 'visible_when', 'apply', 'runtime_key', 'identifier', 'max_length', 'allow_empty', 'trim', 'extension_selection'])
    if (field.extension_selection) {
      knownKeys(field.extension_selection, ['kind', 'role'])
      assert.ok(extensionProfile.some(row => row.kind === field.extension_selection.kind && row.role === field.extension_selection.role
        && row.select_keys.includes(key)), `Invalid extension selector for ${key}`)
    }
    assert.match(key, /^[A-Z][A-Z0-9_]*$/)
    assert.ok(!keys.has(key), `Duplicate setting ${key}`)
    keys.add(key)
    if (field.setting) assert.match(field.setting, /^[A-Za-z_]\w*$/)
    if (field.aliases) for (const alias of field.aliases) {
      assert.match(alias, /^[A-Z][A-Z0-9_]*$/)
      assert.ok(!keys.has(alias), `Duplicate setting alias ${alias}`)
      keys.add(alias)
    }
    if (field.control) assert.ok(['string', 'integer', 'number'].includes(field.type) && ['number', 'select'].includes(field.control))
    if (field.apply) assert.ok(applications.includes(field.apply))
    const application = field.apply ?? group.apply
    if (['frontend', 'desktop_restart'].includes(application)) assert.equal(field.scope, 'desktop', `${key} must stay out of backend startup inputs`)
    if (application === 'host' && group.id !== 'tts_runtime') assert.ok(field.runtime_key, `${key} needs its one-to-one runtime key`)
    if (field.runtime_key) {
      assert.match(field.runtime_key, /^[a-z][a-z0-9_]*$/)
      assert.ok(!runtimeKeys.has(field.runtime_key), `Duplicate runtime key ${field.runtime_key}`)
      runtimeKeys.add(field.runtime_key)
      assert.equal(field.apply ?? group.apply, 'host')
      assert.ok(!field.secret, `Secret ${key} cannot be a public live setting`)
    }
    for (const name of ['identifier', 'allow_empty', 'trim']) if (name in field) assert.equal(typeof field[name], 'boolean')
    if (field.max_length !== undefined) assert.ok(Number.isSafeInteger(field.max_length) && field.max_length > 0)
    if (field.scope) assert.ok(['backend', 'session', 'virtual', 'desktop'].includes(field.scope))
    if (field.visible_when) for (const [selector, choices] of Object.entries(field.visible_when)) {
      assert.ok(selector in group.config, `Unknown visibility selector ${selector}`)
      assert.ok(Array.isArray(choices) && choices.length && choices.every(value => typeof value === 'string'))
    }
    localized(field.title)
    if (field.description) localized(field.description)
    if (field.ui_description !== undefined && field.ui_description !== null) localized(field.ui_description)
    if (field.icon !== undefined) assert.match(field.icon, /^[A-Z][A-Za-z0-9]*$/)
    assert.ok(['string', 'path', 'url', 'enum', 'boolean', 'integer', 'number'].includes(field.type), `Unsupported type for ${key}`)
    if ('secret' in field) assert.equal(typeof field.secret, 'boolean')
    if ('options' in field) assert.ok(field.type === 'enum' || field.control === 'select')
    if ('schemes' in field) assert.equal(field.type, 'url')
    if (field.accepted_values) {
      assert.equal(field.type, 'boolean')
      assert.ok(field.accepted_values.every(value => ['true', 'false', '1', '0', 'yes', 'no'].includes(value)))
    }
    if (field.true_values) {
      assert.equal(field.type, 'boolean')
      assert.ok(Array.isArray(field.true_values) && field.true_values.length)
      assert.ok(field.true_values.every(value => ['true', '1', 'yes', 'on'].includes(value)))
    }
    if (field.secret) {
      assert.equal(field.type, 'string')
      assert.ok(!('default' in field), `Secret ${key} must not declare a default`)
      assert.ok(!('example' in field) && !field.computed_default, `Secret ${key} must not contain example/default values`)
    } else if (field.computed_default) {
      assert.equal(field.computed_default, true)
      assert.ok(!('default' in field), `Computed ${key} must not declare a static default`)
      assert.ok('example' in field, `Computed ${key} needs an env example`)
    } else {
      const type = ['integer', 'number'].includes(field.type) ? 'number' : field.type === 'boolean' ? 'boolean' : 'string'
      assert.equal(typeof field.default, type, `Missing/invalid static default for ${key}`)
    }
    if (field.example_active !== undefined) assert.equal(typeof field.example_active, 'boolean')
    if (field.desktop_default !== undefined) {
      knownKeys(field.desktop_default, ['value', 'platforms'])
      assert.ok(group.desktop && !field.secret && !field.computed_default && (field.scope ?? 'backend') === 'backend')
      assert.equal(typeof field.desktop_default.value, typeof field.default)
      if (field.desktop_default.platforms) assert.ok(field.desktop_default.platforms.length && field.desktop_default.platforms.every(value => ['win32', 'darwin', 'linux'].includes(value)))
    }
    for (const value of [field.default, field.example, field.desktop_default?.value].filter(value => value !== undefined)) {
      assert.ok(!/[\r\n\0]/.test(String(value)), `Invalid env example for ${key}`)
      if (field.type === 'boolean') assert.equal(typeof value, 'boolean')
      if (['integer', 'number'].includes(field.type)) {
        assert.ok(Number.isFinite(value) && (field.min === undefined || value >= field.min) && (field.max === undefined || value <= field.max), `Invalid numeric default/example for ${key}`)
        if (field.type === 'integer') assert.ok(Number.isInteger(value))
      }
    }
    if (['min', 'max', 'step'].some(name => name in field)) {
      assert.ok(['integer', 'number'].includes(field.type) || field.control === 'number')
      if (field.min !== undefined) assert.ok(Number.isFinite(field.min))
      if (field.max !== undefined) assert.ok(Number.isFinite(field.max))
      if (field.min !== undefined && field.max !== undefined) assert.ok(field.min <= field.max)
      assert.ok(Number.isFinite(field.step) && field.step > 0)
    }
    if (field.type === 'enum' || field.control === 'select' && field.options) {
      assert.ok(Array.isArray(field.options) && field.options.length)
      const values = field.options.map(option => {
        if (typeof option === 'string') return option
        knownKeys(option, ['value', 'label', 'description', 'hidden'])
        localized(option.label)
        if (option.description !== undefined) localized(option.description)
        if (option.hidden !== undefined) assert.equal(typeof option.hidden, 'boolean')
        assert.equal(typeof option.value, 'string')
        return option.value
      })
      assert.equal(new Set(values).size, values.length)
      if (field.default !== undefined) assert.ok(values.includes(String(field.default)), `Invalid enum default for ${key}`)
      if (field.example !== undefined) assert.ok(values.includes(String(field.example)))
      if (field.desktop_default) assert.ok(values.includes(String(field.desktop_default.value)))
    }
    if (field.type === 'url') {
      assert.ok(Array.isArray(field.schemes) && field.schemes.length)
      assert.ok(field.schemes.every(value => ['http', 'https', 'ws', 'wss'].includes(value)))
      for (const value of [field.default, field.example, field.desktop_default?.value].filter(value => value !== undefined && value !== '')) {
        assert.ok(field.schemes.includes(new URL(value).protocol.slice(0, -1)), `Invalid URL default for ${key}`)
      }
    }
  }
}

function output(relative, expected) {
  const target = path.join(root, relative)
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replaceAll('\r\n', '\n') : ''
  if (current === expected) return
  if (check) throw new Error(`${relative} is stale; run npm run generate:config in electron`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, expected)
}

const envPath = path.join(root, '.env.example')
let env = fs.readFileSync(envPath, 'utf8').replaceAll('\r\n', '\n')
const seen = new Set()
const block = /^# BEGIN GENERATED CONFIG: ([a-z][a-z0-9_]*)\n[\s\S]*?^# END GENERATED CONFIG: \1(?:\n|$)/gm
const markers = env.match(/^# (?:BEGIN|END) GENERATED CONFIG:.*$/gm) || []
const matches = [...env.matchAll(block)]
assert.equal(matches.length * 2, markers.length, 'Unpaired or nested .env.example markers')
function renderGroup(group) {
  const lines = [`# BEGIN GENERATED CONFIG: ${group.id}`, `# ${group.title['en-US']}`]
  for (const [key, field] of Object.entries(group.config)) {
    if (['virtual', 'desktop'].includes(field.scope)) continue
    const value = field.secret ? '<your-api-key>' : field.example ?? field.default
    const rendered = typeof value === 'string' && (value === '' || /[\s#"'\\]/.test(value)) ? JSON.stringify(value) : String(value)
    const options = field.options ? `  # ${field.options.map(option => typeof option === 'string' ? option : option.value).join(' | ')}` : ''
    lines.push(`${field.example_active && !field.secret ? '' : '# '}${key}=${rendered}${options}`)
  }
  return [...lines, `# END GENERATED CONFIG: ${group.id}`, ''].join('\n')
}
const outside = env.replace(block, '')
for (const [, key] of outside.matchAll(/^\s*(?:#\s*)?(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)) {
  assert.ok(!keys.has(key), `Declared setting ${key} duplicated outside generated sections`)
}
env = env.replace(block, (_, id) => {
  assert.ok(!seen.has(id), `Duplicate .env.example section ${id}`)
  seen.add(id)
  const group = groups.find(group => group.id === id)
  return group ? renderGroup(group) : ''
})
// A new group lands beside its nearest placed sibling (in file-name order) from the same catalog
// directory: after the preceding one, else before the following one, else at the end. Existing
// blocks never move.
for (const [index, group] of groups.entries()) {
  if (seen.has(group.id)) continue
  const siblings = [...groups.keys()].filter(other => seen.has(groups[other].id) && path.dirname(files[other]) === path.dirname(files[index]))
  const previous = siblings.findLast(other => other < index)
  const anchor = groups[previous ?? siblings.find(other => other > index)]
  const match = anchor && [...env.matchAll(block)].find(([, id]) => id === anchor.id)
  const rendered = renderGroup(group)
  if (!match) env += `\n${rendered}`
  else if (previous === undefined) env = `${env.slice(0, match.index)}${rendered}\n${env.slice(match.index)}`
  else {
    const end = match.index + match[0].length
    env = `${env.slice(0, end)}\n${rendered}${env.slice(end)}`
  }
  seen.add(group.id)
}
// Keep the public Python facade statically visible without handwritten bindings.
const bindings = groups.flatMap(group => Object.entries(group.config))
  .filter(([, field]) => (field.scope ?? 'backend') === 'backend' && !field.computed_default)
  .map(([key, field]) => `${key}: ${{ boolean: 'bool', integer: 'int', number: 'float' }[field.type] ?? 'str'} = _catalog_values["${key}"]`)
const settingsPath = path.join(root, 'config/settings.py')
const settings = fs.readFileSync(settingsPath, 'utf8').replaceAll('\r\n', '\n')
const bindingBlock = /^# BEGIN GENERATED CATALOG BINDINGS\n[\s\S]*?^# END GENERATED CATALOG BINDINGS/gm
assert.equal([...settings.matchAll(bindingBlock)].length, 1, 'Missing/duplicate Python catalog binding markers')
output('config/settings.py', settings.replace(bindingBlock, [
  '# BEGIN GENERATED CATALOG BINDINGS',
  '# Generated from config/catalog/**/*.json. Run npm run generate:config; do not edit.',
  '_catalog_values = read_catalog_environment(_ENV)', ...bindings, 'del _catalog_values',
  '# END GENERATED CATALOG BINDINGS',
].join('\n')))
output('electron/src/shared/configCatalog.generated.ts',
  '// Generated from config/catalog/**/*.json. Run npm run generate:config; do not edit.\n'
  + "import type { CatalogGroup } from './configCatalog.js'\n"
  + `export const catalogGroups: CatalogGroup[] = ${JSON.stringify(groups, null, 2)}\n`)

output('.env.example', env)
