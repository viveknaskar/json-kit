/* ============================================
   JsonToYaml.js — Convert JSON to YAML (no external lib)
   ============================================ */

import { copyToClipboard, downloadText, countStats } from '../core/Utils.js'

export function init() {
  const input  = document.getElementById('j2y-input')
  const output = document.getElementById('j2y-output')
  const status = document.getElementById('j2y-status')
  const stats  = document.getElementById('j2y-input-stats')

  if (!input) return

  input.addEventListener('input', () => {
    const s = countStats(input.value)
    stats.innerHTML = `<span>${s.chars.toLocaleString()} chars</span><span>${s.lines} lines</span><span>${s.size}</span>`
  })

  document.getElementById('j2y-btn').addEventListener('click', runConvert)

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runConvert()
  })

  document.getElementById('j2y-clear').addEventListener('click', () => {
    input.value = ''
    output.textContent = ''
    output.className = 'output-area empty'
    output.dataset.raw = ''
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('j2y-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  document.getElementById('j2y-download').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) downloadText(text, 'config.yaml', 'text/yaml')
  })

  function runConvert() {
    const raw = input.value.trim()
    if (!raw) {
      setStatus('Paste JSON to convert to YAML.', 'info')
      return
    }

    try {
      const parsed = JSON.parse(raw)
      const yaml = jsonToYaml(parsed)
      output.textContent = yaml
      output.className = 'output-area'
      output.dataset.raw = yaml
      const lines = yaml.split('\n').length
      setStatus(`✓ Converted · ${lines} YAML lines`, 'success')
    } catch (e) {
      output.textContent = ''
      output.className = 'output-area empty'
      output.dataset.raw = ''
      setStatus(`✕ Invalid JSON: ${e.message}`, 'error')
    }
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

// Characters and words that mean something else to YAML when left unquoted
const YAML_SPECIAL = /[:{}\[\],&*#?|<>=!%@`\-]/
const YAML_NEEDS_QUOTE = /^[\s"'\d.+]|\s$|^(true|false|null|yes|no|on|off|y|n|~)$/i
// Line breaks, tabs and control characters only survive as escapes
const YAML_NEEDS_ESCAPE = /[\x00-\x1f\x7f-\x9f\u2028\u2029\ufeff]/

/**
 * Convert a JSON value to a YAML string.
 * @param {any} val
 * @returns {string}
 */
export function jsonToYaml(val) {
  return isBlock(val) ? blockLines(val).join('\n') : inline(val)
}

// Empty objects and arrays are written inline, as {} and []
function isBlock(val) {
  return val !== null && typeof val === 'object' && Object.keys(val).length > 0
}

function inline(val) {
  if (typeof val === 'string') return quote(val)
  if (Array.isArray(val)) return '[]'
  if (val !== null && typeof val === 'object') return '{}'
  if (val === Infinity) return '.inf'
  return String(val)
}

/** The lines of a non-empty object or array, without outer indentation. */
function blockLines(val) {
  const lines = []
  if (Array.isArray(val)) {
    for (const item of val) {
      if (!isBlock(item)) { lines.push(`- ${inline(item)}`); continue }
      // The first line shares a row with the dash; the rest line up under it
      blockLines(item).forEach((line, i) => lines.push((i ? '  ' : '- ') + line))
    }
    return lines
  }
  for (const [key, item] of Object.entries(val)) {
    const name = /\s/.test(key) && !YAML_NEEDS_ESCAPE.test(key) && !key.includes("'") ? `'${key}'` : quote(key)
    if (!isBlock(item)) { lines.push(`${name}: ${inline(item)}`); continue }
    lines.push(`${name}:`)
    for (const line of blockLines(item)) lines.push('  ' + line)
  }
  return lines
}

function quote(str) {
  if (str === '') return "''"
  if (YAML_NEEDS_ESCAPE.test(str)) return doubleQuote(str)
  if (!YAML_NEEDS_QUOTE.test(str) && !YAML_SPECIAL.test(str)) return str
  return str.includes("'") ? doubleQuote(str) : `'${str}'`
}

// JSON's escapes are also valid in a double-quoted YAML string
function doubleQuote(str) {
  return JSON.stringify(str).replace(/[\x7f-\x9f\u2028\u2029\ufeff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
}
