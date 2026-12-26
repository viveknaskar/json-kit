/* ============================================
   MockJson.js — Generate mock data from a list of fields or a JSON Schema
   ============================================ */

import { copyToClipboard, downloadText, showPreview, showUndo } from '../core/Utils.js'
import { isNumber, parseJson, stringifyJson } from '../core/Json.js'
import { jsonToCsv } from './JsonToCsv.js'
import { jsonToSql } from './JsonToSql.js'

const MAX_RECORDS = 50000

const DEFAULT_FIELDS = [
  { name: 'id',        type: 'row' },
  { name: 'name',      type: 'name' },
  { name: 'email',     type: 'email' },
  { name: 'age',       type: 'integer', min: '18', max: '80' },
  { name: 'plan',      type: 'enum', options: 'free, pro, team' },
  { name: 'createdAt', type: 'datetime' },
]

const FORMATS = {
  json: { ext: 'json', mime: 'application/json', write: rows => stringifyJson(rows.length === 1 ? rows[0] : rows, 2) },
  csv:  { ext: 'csv',  mime: 'text/csv',         write: rows => jsonToCsv(rows) },
  sql:  { ext: 'sql',  mime: 'application/sql',  write: (rows, sql) => jsonToSql(rows, { ...sql, createTable: true }) },
  ts:   { ext: 'ts',   mime: 'text/plain',       write: rows => rowsToTypeScript(rows) },
}

export function init() {
  const schemaEl  = document.getElementById('mg-schema')
  const fieldsEl  = document.getElementById('mg-fields')
  const countEl   = document.getElementById('mg-count')
  const formatEl  = document.getElementById('mg-format')
  const tableEl   = document.getElementById('mg-table')
  const dialectEl = document.getElementById('mg-dialect')
  const output    = document.getElementById('mg-output')
  const status    = document.getElementById('mg-status')
  const modeBtns  = [...document.querySelectorAll('#mg-mode [data-mode]')]

  if (!schemaEl) return

  let mode = 'fields'
  let rows = null         // kept, so switching format shows the same records
  let text = ''           // full output, which may be shown cut short
  let builtSchema = ''    // the last schema the field editor wrote

  DEFAULT_FIELDS.forEach(addField)

  document.getElementById('mg-btn').addEventListener('click', run)
  document.getElementById('mg-add').addEventListener('click', () => {
    addField({ name: '', type: 'text' }).querySelector('input').focus()
  })

  schemaEl.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run()
  })

  modeBtns.forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)))

  document.getElementById('mg-reset').addEventListener('click', () => {
    const previous = { schema: schemaEl.value, built: builtSchema, fields: [...fieldsEl.children] }
    schemaEl.value = ''
    fieldsEl.textContent = ''
    DEFAULT_FIELDS.forEach(addField)
    if (mode === 'schema') fillSchema()
    rows = null
    clearOutput()
    setStatus('', '')
    showUndo('Fields reset', () => {
      schemaEl.value = previous.schema
      builtSchema = previous.built
      fieldsEl.replaceChildren(...previous.fields)
    })
  })

  formatEl.addEventListener('change', () => {
    document.getElementById('mg-sql-opts').hidden = formatEl.value !== 'sql'
    if (rows) show()
  })
  ;[tableEl, dialectEl].forEach(el => el.addEventListener('change', () => { if (rows) show() }))

  document.getElementById('mg-copy').addEventListener('click', () => {
    if (text) copyToClipboard(text)
  })

  document.getElementById('mg-download').addEventListener('click', () => {
    const { ext, mime } = FORMATS[formatEl.value]
    if (text) downloadText(text, `mock.${ext}`, mime)
  })

  // ---- Describing the data ----

  function setMode(next) {
    mode = next
    for (const btn of modeBtns) {
      btn.classList.toggle('active', btn.dataset.mode === mode)
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode))
    }
    document.getElementById('mg-fields-pane').hidden = mode !== 'fields'
    document.getElementById('mg-schema-pane').hidden = mode !== 'schema'
    if (mode === 'schema') fillSchema()
  }

  /** Show the fields as a schema, unless that would replace one the user wrote. */
  function fillSchema() {
    if (schemaEl.value.trim() && schemaEl.value !== builtSchema) return
    try {
      builtSchema = stringifyJson(fieldsToSchema(readFields()), 2)
      schemaEl.value = builtSchema
    } catch {
      // Unfinished fields: leave the schema as it is
    }
  }

  function addField({ name, type, min = '', max = '', options = '' }) {
    const row = document.createElement('div')
    row.className = 'mg-field'
    row.innerHTML = `
      <input class="inline-input" data-part="name" type="text" placeholder="Field name" aria-label="Field name" spellcheck="false" autocomplete="off" />
      <select class="inline-input" data-part="type" aria-label="Type">
        ${Object.entries(FIELD_TYPES).map(([id, t]) => `<option value="${id}">${t.label.replace('&', '&amp;')}</option>`).join('')}
      </select>
      <span class="mg-field-extra">
        <input class="inline-input" data-part="min" type="number" step="any" placeholder="Min" aria-label="Minimum" />
        <input class="inline-input" data-part="max" type="number" step="any" placeholder="Max" aria-label="Maximum" />
        <input class="inline-input" data-part="options" type="text" placeholder="red, green, blue" aria-label="Choices, separated by commas" />
      </span>
      <select class="inline-input" data-part="nullRate" aria-label="How often it is empty">
        <option value="0">No nulls</option>
        <option value="0.1">10% null</option>
        <option value="0.3">30% null</option>
      </select>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Remove field">✕</button>
    `
    const part = key => row.querySelector(`[data-part="${key}"]`)
    Object.entries({ name, type, min, max, options }).forEach(([key, value]) => { part(key).value = value })

    const showParts = () => {
      const spec = FIELD_TYPES[part('type').value]
      part('min').hidden = part('max').hidden = !spec.range
      part('options').hidden = !spec.options
      part('nullRate').hidden = part('type').value === 'row'
    }
    part('type').addEventListener('change', showParts)
    row.querySelector('button').addEventListener('click', () => {
      const next = row.nextElementSibling ?? row.previousElementSibling
      row.remove()
      ;(next?.querySelector('button') ?? document.getElementById('mg-add')).focus()
    })
    showParts()
    fieldsEl.append(row)
    return row
  }

  function readFields() {
    return [...fieldsEl.children].map(row => {
      const field = Object.fromEntries([...row.querySelectorAll('[data-part]')].map(el => [el.dataset.part, el.value]))
      return { ...field, nullRate: field.type === 'row' ? 0 : Number(field.nullRate) }
    })
  }

  function readSchema() {
    if (mode === 'fields') return fieldsToSchema(readFields())
    try {
      return parseJson(schemaEl.value)
    } catch (e) {
      throw new Error(`Schema parse error: ${e.message.split('\n')[0]}`)
    }
  }

  // ---- Generating ----

  function run() {
    if (mode === 'schema' && !schemaEl.value.trim()) {
      setStatus('Paste a JSON Schema to generate mock data.', 'info')
      return
    }
    const count = Math.max(1, Math.min(MAX_RECORDS, parseInt(countEl.value, 10) || 10))
    countEl.value = count
    try {
      rows = generateRows(readSchema(), count)
      show()
    } catch (e) {
      rows = null
      clearOutput()
      setStatus(`✕ ${e.message}`, 'error')
    }
  }

  function show() {
    const format = formatEl.value
    try {
      if (format === 'csv' && rows.some(r => r === null || typeof r !== 'object' || Array.isArray(r))) {
        throw new Error('CSV needs a schema that describes an object')
      }
      text = FORMATS[format].write(rows, { table: tableEl.value.trim() || 'my_table', dialect: dialectEl.value })
      const cut = showPreview(output, text)
      setStatus(`✓ Generated ${rows.length.toLocaleString()} record${rows.length !== 1 ? 's' : ''}${cut ? ' · showing the first part' : ''}`, 'success')
    } catch (e) {
      clearOutput()
      setStatus(`✕ ${e.message}`, 'error')
    }
  }

  function clearOutput() {
    text = ''
    output.textContent = ''
    output.className = 'output-area empty'
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

// ---- Mock generation engine ----

const FIRST_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry', 'Iris', 'Jack']
const LAST_NAMES  = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Moore']
const DOMAINS     = ['example.com', 'example.org', 'example.net']   // reserved, so they never reach anyone
const WORDS       = ['lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do']

/**
 * Generate a mock value conforming to a JSON Schema.
 * @param {object} schema
 * @param {string} [key] — parent property name, used for semantic hints
 * @returns {*}
 */
export function generateValue(schema, key = '') {
  if (!schema || typeof schema !== 'object') return null

  if (Math.random() < schema['x-nullRate']) return null
  if (schema['x-hint']) key = schema['x-hint']

  if ('const' in schema) return schema.const
  if (schema.enum)  return pick(schema.enum)
  if (schema.anyOf) return generateValue(pick(schema.anyOf), key)
  if (schema.oneOf) return generateValue(pick(schema.oneOf), key)

  if (schema.allOf) {
    const safe = schema.allOf.filter(s => s && typeof s === 'object' && !Array.isArray(s))
    const merged = {}
    for (const s of safe) {
      for (const k of Object.keys(s)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
        merged[k] = s[k]
      }
    }
    return generateValue(merged, key)
  }

  const type = resolveType(schema, key)

  switch (type) {
    case 'object':  return generateObject(schema)
    case 'array':   return generateArray(schema)
    case 'string':  return generateString(schema, key)
    case 'number':  return generateNumber(schema)
    case 'integer': return generateInteger(schema, key)
    case 'boolean': return Math.random() < 0.5
    case 'null':    return null
    default:        return null
  }
}

function resolveType(schema, key) {
  if (schema.type) {
    return Array.isArray(schema.type) ? pick(schema.type.filter(t => t !== 'null')) : schema.type
  }
  if (schema.properties || schema.additionalProperties) return 'object'
  if (schema.items) return 'array'
  return guessTypeFromKey(key)
}

function guessTypeFromKey(key) {
  if (!key) return 'string'
  const k = key.toLowerCase()
  if (/^(is|has|can|was|did|enabled|active|visible|checked|flag)/.test(k)) return 'boolean'
  if (/(count|num|number|total|amount|qty|quantity|size|length|age|year|price|cost)/.test(k)) return 'integer'
  return 'string'
}

function generateObject(schema) {
  const obj = {}
  const props    = schema.properties || {}
  const required = new Set(schema.required || [])

  for (const [key, subSchema] of Object.entries(props)) {
    if (required.has(key) || Math.random() > 0.2) {
      obj[key] = generateValue(subSchema, key)
    }
  }

  return obj
}

function generateArray(schema) {
  const min = schema.minItems ?? 2
  const max = schema.maxItems ?? Math.max(min, 4)
  const n   = randInt(min, max)
  const itemSchema = Array.isArray(schema.items)
    ? schema.items[0] || {}
    : (schema.items || {})
  return Array.from({ length: n }, () => generateValue(itemSchema))
}

function generateString(schema, key = '') {
  if (schema.format) return generateFormat(schema.format)

  const k = key.toLowerCase()

  if (/email/.test(k))                                return generateFormat('email')
  if (/url|uri|href|link/.test(k))                    return generateFormat('uri')
  if (/(created|updated|modified|timestamp)_?at/.test(k)) return generateFormat('date-time')
  if (/date/.test(k))                                 return generateFormat('date')
  if (/time/.test(k))                                 return generateFormat('time')
  if (/uuid|guid/.test(k))                            return generateFormat('uuid')
  if (/phone|tel/.test(k))                            return `+1-555-${randInt(100, 999)}-${randInt(1000, 9999)}`
  if (/(first.?name|given.?name|fname)/.test(k))      return pick(FIRST_NAMES)
  if (/(last.?name|surname|lname|family.?name)/.test(k)) return pick(LAST_NAMES)
  if (/\bname\b/.test(k))                             return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  if (/(title|label|heading)/.test(k))                return `${capitalize(pick(WORDS))} ${capitalize(pick(WORDS))}`
  if (/(description|desc|summary|bio|about|text|body|content)/.test(k))
    return WORDS.slice(0, 4 + randInt(0, 4)).map(capitalize).join(' ')
  if (/city/.test(k))     return pick(['New York', 'London', 'Tokyo', 'Paris', 'Sydney'])
  if (/country/.test(k))  return pick(['US', 'GB', 'JP', 'FR', 'AU'])
  if (/(street|address)/.test(k)) return `${randInt(1, 999)} ${capitalize(pick(WORDS))} St`
  if (/(zip|postal)/.test(k))     return String(randInt(10000, 99999))
  if (/(color|colour)/.test(k))   return pick(['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'])
  if (/status|state/.test(k))     return pick(['active', 'inactive', 'pending', 'archived'])
  if (/(type|kind|category)/.test(k)) return pick(['typeA', 'typeB', 'typeC'])
  if (/\bid\b|_id$/.test(k))      return generateFormat('uuid')
  if (/(token|secret)/.test(k))   return randomHex(32)
  if (/password|pass/.test(k))    return `P@ss${randInt(1000, 9999)}`
  if (/version|ver/.test(k))      return `${randInt(1, 3)}.${randInt(0, 9)}.${randInt(0, 9)}`
  if (/tag/.test(k))              return pick(['alpha', 'beta', 'v1', 'stable', 'latest'])
  if (/lang/.test(k))             return pick(['en', 'fr', 'de', 'es', 'ja'])
  if (/currency/.test(k))         return pick(['USD', 'EUR', 'GBP', 'JPY'])

  const min = schema.minLength ?? 5
  const max = schema.maxLength ?? Math.max(min, 12)
  return randomAlpha(randInt(min, max))
}

function generateFormat(format) {
  switch (format) {
    case 'email':
      return `${pick(FIRST_NAMES).toLowerCase()}${randInt(1, 99)}@${pick(DOMAINS)}`
    case 'uri':
    case 'url':
      return `https://${pick(DOMAINS)}/${randomAlpha(6)}`
    case 'uri-reference':
      return `/${randomAlpha(4)}/resource`
    case 'date':
      return randomDate()
    case 'date-time':
      return `${randomDate()}T${randomTime()}Z`
    case 'time':
      return randomTime()
    case 'uuid':
      return randomUuid()
    case 'hostname':
      return pick(DOMAINS)
    case 'ipv4':
      return `${randInt(1, 254)}.${randInt(0, 255)}.${randInt(0, 255)}.${randInt(1, 254)}`
    case 'ipv6':
      return '::1'
    case 'json-pointer':
      return '/path/to/value'
    case 'regex':
      return '^[a-z]+$'
    default:
      return randomAlpha(8)
  }
}

const LIMITS = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum']

// Limits past the exact range arrive as BigInt, which can't mix with plain numbers
function withPlainLimits(schema) {
  const plain = { ...schema }
  for (const name of LIMITS) if (typeof plain[name] === 'bigint') plain[name] = Number(plain[name])
  return plain
}

function generateNumber(schema) {
  schema = withPlainLimits(schema)
  const min = schema.minimum ?? (schema.exclusiveMinimum ?? 0)
  const max = schema.maximum ?? (schema.exclusiveMaximum ?? Math.max(100, min + 100))
  return parseFloat((Math.random() * (max - min) + min).toFixed(2))
}

function generateInteger(schema, key = '') {
  schema = withPlainLimits(schema)
  const bounded = LIMITS.some(b => b in schema)
  const k = bounded ? '' : key.toLowerCase()   // limits in the schema beat a guess from the name
  if (/age/.test(k))              return randInt(18, 80)
  if (/year/.test(k))             return randInt(2000, 2025)
  if (/(price|cost|amount)/.test(k)) return randInt(1, 500)
  if (/(count|num|total|qty)/.test(k)) return randInt(0, 100)

  const hasExcMin = typeof schema.exclusiveMinimum === 'number'
  const hasExcMax = typeof schema.exclusiveMaximum === 'number'
  const min = schema.minimum ?? (hasExcMin ? schema.exclusiveMinimum + 1 : 1)
  const max = schema.maximum ?? (hasExcMax ? schema.exclusiveMaximum - 1 : Math.max(1000, min + 1000))
  return randInt(Math.ceil(min), Math.floor(max))
}

/**
 * Generate several records. Top-level properties marked `x-rowNumber` count up from 1.
 * @param {object} schema
 * @param {number} count
 * @returns {Array}
 */
export function generateRows(schema, count) {
  const counters = Object.keys(schema?.properties ?? {}).filter(k => schema.properties[k]?.['x-rowNumber'])
  return Array.from({ length: count }, (_, i) => {
    const row = generateValue(schema)
    if (row && typeof row === 'object') for (const key of counters) row[key] = i + 1
    return row
  })
}

/** Field types offered by the field editor, and the schema each one stands for. */
export const FIELD_TYPES = {
  row:      { label: 'Row number',   schema: { type: 'integer', 'x-rowNumber': true } },
  uuid:     { label: 'UUID',         schema: { type: 'string', format: 'uuid' } },
  name:     { label: 'Full name',    schema: { type: 'string', 'x-hint': 'name' } },
  email:    { label: 'Email',        schema: { type: 'string', format: 'email' } },
  phone:    { label: 'Phone',        schema: { type: 'string', 'x-hint': 'phone' } },
  text:     { label: 'Text',         schema: { type: 'string', 'x-hint': 'text' } },
  city:     { label: 'City',         schema: { type: 'string', 'x-hint': 'city' } },
  country:  { label: 'Country',      schema: { type: 'string', 'x-hint': 'country' } },
  url:      { label: 'URL',          schema: { type: 'string', format: 'uri' } },
  integer:  { label: 'Whole number', schema: { type: 'integer' }, range: [1, 100] },
  price:    { label: 'Price',        schema: { type: 'number' },  range: [1, 500] },
  boolean:  { label: 'True / false', schema: { type: 'boolean' } },
  enum:     { label: 'Choice',       schema: {}, options: true },
  date:     { label: 'Date',         schema: { type: 'string', format: 'date' } },
  datetime: { label: 'Date & time',  schema: { type: 'string', format: 'date-time' } },
}

/**
 * Build a JSON Schema from the rows of the field editor.
 * @param {{ name: string, type: string, min?: string, max?: string, options?: string, nullRate?: number }[]} fields
 * @returns {object}
 */
export function fieldsToSchema(fields) {
  if (!fields.length) throw new Error('Add at least one field')
  const entries = fields.map(({ name, type, min = '', max = '', options = '', nullRate = 0 }) => {
    const field = name.trim()
    if (!field) throw new Error('Every field needs a name')
    const spec = FIELD_TYPES[type]
    const schema = { ...spec.schema }

    if (spec.range) {
      schema.minimum = min === '' ? Math.min(spec.range[0], max === '' ? Infinity : Number(max)) : Number(min)
      schema.maximum = max === '' ? Math.max(spec.range[1], schema.minimum) : Number(max)
      if (schema.minimum > schema.maximum) throw new Error(`"${field}" has a minimum above its maximum`)
      if (type === 'integer' && Math.ceil(schema.minimum) > Math.floor(schema.maximum)) {
        throw new Error(`"${field}" has no whole number between its minimum and maximum`)
      }
    }
    if (spec.options) {
      schema.enum = options.split(',').map(o => o.trim()).filter(Boolean)
      if (!schema.enum.length) throw new Error(`"${field}" needs some choices, separated by commas`)
    }
    if (nullRate > 0) {
      if (schema.type) schema.type = [schema.type, 'null']
      if (schema.enum) schema.enum.push(null)
      schema['x-nullRate'] = nullRate
    }
    return [field, schema]
  })

  const names = entries.map(([name]) => name)
  const repeated = names.find((name, i) => names.indexOf(name) !== i)
  if (repeated) throw new Error(`Two fields are named "${repeated}"`)
  return { type: 'object', required: names, properties: Object.fromEntries(entries) }
}

/**
 * Write records as a TypeScript interface and a typed array.
 * Fields missing from some records become optional.
 * @param {object[]} rows
 * @param {string} [name]
 * @returns {string}
 */
export function rowsToTypeScript(rows, name = 'Row') {
  const body = unionType(rows, '')
  const declaration = rows.length && rows.every(isPlainObject)
    ? `export interface ${name} ${body}`
    : `export type ${name} = ${body}`
  return `${declaration}\n\nexport const data: ${name}[] = ${stringifyJson(rows, 2)}\n`
}

/** The TypeScript type that covers every one of the values. */
function unionType(values, indent) {
  const types = new Set()
  const objects = values.filter(isPlainObject)
  const arrays  = values.filter(Array.isArray)

  if (objects.length) {
    const inner = indent + '  '
    const keys = [...new Set(objects.flatMap(o => Object.keys(o)))]
    const lines = keys.map(key => {
      const present = objects.filter(o => Object.hasOwn(o, key))
      const label = /^[a-zA-Z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
      return `${inner}${label}${present.length < objects.length ? '?' : ''}: ${unionType(present.map(o => o[key]), inner)};`
    })
    types.add(lines.length ? `{\n${lines.join('\n')}\n${indent}}` : 'Record<string, never>')
  }
  if (arrays.length) {
    const inner = unionType(arrays.flat(), indent)
    types.add(inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`)
  }
  for (const value of values) if (value !== null && typeof value !== 'object') types.add(isNumber(value) ? 'number' : typeof value)
  if (values.includes(null)) types.add('null')
  return [...types].join(' | ') || 'unknown'
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// ---- Helpers ----

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function randomAlpha(len) {
  const chars = 'abcdefghijklmnopqrstuvwxyz'
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function randomHex(len) {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('')
}

function randomUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
  })
}

function randomDate() {
  const y = randInt(2020, 2025)
  const m = String(randInt(1, 12)).padStart(2, '0')
  const d = String(randInt(1, 28)).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function randomTime() {
  return [randInt(0, 23), randInt(0, 59), randInt(0, 59)]
    .map(n => String(n).padStart(2, '0'))
    .join(':')
}
