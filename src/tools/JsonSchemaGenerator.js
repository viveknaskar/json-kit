/* ============================================
   JsonSchemaGenerator.js — Infer a JSON Schema from sample JSON
   ============================================ */

import { copyToClipboard, downloadText, countStats } from '../core/Utils.js'

export function init() {
  const input      = document.getElementById('sg-input')
  const output     = document.getElementById('sg-output')
  const status     = document.getElementById('sg-status')
  const stats      = document.getElementById('sg-input-stats')
  const requiredEl = document.getElementById('sg-required')
  const formatsEl  = document.getElementById('sg-formats')

  if (!input) return

  input.addEventListener('input', () => {
    const s = countStats(input.value)
    stats.innerHTML = `<span>${s.chars.toLocaleString()} chars</span><span>${s.lines} lines</span><span>${s.size}</span>`
  })

  document.getElementById('sg-btn').addEventListener('click', run)

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run()
  })

  // Re-run when an option changes, once there is something to update
  ;[requiredEl, formatsEl].forEach(el => {
    el.addEventListener('change', () => { if (output.dataset.raw) run() })
  })

  document.getElementById('sg-clear').addEventListener('click', () => {
    input.value = ''
    clearOutput()
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('sg-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  document.getElementById('sg-download').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) downloadText(text, 'schema.json', 'application/schema+json')
  })

  function run() {
    const raw = input.value.trim()
    if (!raw) { setStatus('Paste sample JSON to generate a schema.', 'info'); return }
    try {
      const schema = generateSchema(JSON.parse(raw), {
        required: requiredEl.checked,
        formats:  formatsEl.checked,
      })
      const result = JSON.stringify(schema, null, 2)
      output.textContent = result
      output.className = 'output-area'
      output.dataset.raw = result
      setStatus('✓ Schema generated (draft 2020-12)', 'success')
    } catch (e) {
      clearOutput()
      setStatus(`✕ Invalid JSON: ${e.message}`, 'error')
    }
  }

  function clearOutput() {
    output.textContent = ''
    output.className = 'output-area empty'
    output.dataset.raw = ''
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

/**
 * Infer a JSON Schema (draft 2020-12) that the sample validates against.
 * Array elements are merged into one item schema, so a key is only required
 * when every element has it.
 *
 * @param {*} data
 * @param {{ required?: boolean, formats?: boolean }} [options]
 * @returns {object}
 */
export function generateSchema(data, { required = true, formats = true } = {}) {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    ...inferSchema([data], { required, formats }),
  }
}

/** Infer one schema that covers every sample. */
function inferSchema(samples, options) {
  const types = new Set(samples.map(typeOf))
  if (types.has('number')) types.delete('integer')

  const schema = { type: types.size === 1 ? [...types][0] : [...types] }

  if (types.has('string') && options.formats) {
    const format = commonFormat(samples.filter(s => typeof s === 'string'))
    if (format) schema.format = format
  }

  if (types.has('object')) {
    const objects = samples.filter(s => typeOf(s) === 'object')
    const byKey = new Map()
    for (const obj of objects) {
      for (const [key, val] of Object.entries(obj)) {
        if (!byKey.has(key)) byKey.set(key, [])
        byKey.get(key).push(val)
      }
    }
    // fromEntries defines own properties, so a "__proto__" key stays plain data
    schema.properties = Object.fromEntries(
      [...byKey].map(([key, vals]) => [key, inferSchema(vals, options)])
    )
    if (options.required) {
      const always = [...byKey].filter(([, vals]) => vals.length === objects.length).map(([key]) => key)
      if (always.length) schema.required = always
    }
  }

  if (types.has('array')) {
    const items = samples.filter(Array.isArray).flat(1)
    if (items.length) schema.items = inferSchema(items, options)
  }

  return schema
}

function typeOf(val) {
  if (val === null) return 'null'
  if (Array.isArray(val)) return 'array'
  if (typeof val === 'number') return Number.isInteger(val) ? 'integer' : 'number'
  return typeof val
}

const FORMATS = [
  ['date-time', s => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(s) && !isNaN(Date.parse(s))],
  ['date',      s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s))],
  ['uuid',      s => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)],
  ['email',     s => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(s)],
  ['uri',       s => /^https?:\/\/[^\s]+$/i.test(s)],
]

/** The format shared by every string, if there is one. */
function commonFormat(strings) {
  return FORMATS.find(([, matches]) => strings.every(matches))?.[0]
}
