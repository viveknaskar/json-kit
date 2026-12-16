/* ============================================
   JsonToSql.js — Convert a JSON array to SQL INSERT statements
   ============================================ */

import { copyToClipboard, downloadText, countStats } from '../core/Utils.js'

export function init() {
  const input     = document.getElementById('j2sql-input')
  const output    = document.getElementById('j2sql-output')
  const status    = document.getElementById('j2sql-status')
  const stats     = document.getElementById('j2sql-input-stats')
  const tableEl   = document.getElementById('j2sql-table')
  const dialectEl = document.getElementById('j2sql-dialect')
  const createEl  = document.getElementById('j2sql-create')

  if (!input) return

  input.addEventListener('input', () => {
    const s = countStats(input.value)
    stats.innerHTML = `<span>${s.chars.toLocaleString()} chars</span><span>${s.lines} lines</span><span>${s.size}</span>`
  })

  document.getElementById('j2sql-btn').addEventListener('click', run)

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run()
  })

  // Re-run when an option changes, once there is something to update
  ;[tableEl, dialectEl, createEl].forEach(el => {
    el.addEventListener('change', () => { if (output.dataset.raw) run() })
  })

  document.getElementById('j2sql-clear').addEventListener('click', () => {
    input.value = ''
    clearOutput()
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('j2sql-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  document.getElementById('j2sql-download').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) downloadText(text, 'data.sql', 'application/sql')
  })

  function run() {
    const raw = input.value.trim()
    if (!raw) { setStatus('Paste a JSON array of objects to convert.', 'info'); return }
    try {
      const data = JSON.parse(raw)
      const sql = jsonToSql(data, {
        table:       tableEl.value.trim() || 'my_table',
        dialect:     dialectEl.value,
        createTable: createEl.checked,
      })
      output.textContent = sql
      output.className = 'output-area'
      output.dataset.raw = sql

      const count = Array.isArray(data) ? data.length : 1
      if (hasUnsafeInteger(data)) {
        setStatus('⚠ Some integers are too large for JavaScript and may have been rounded. Quote them as strings to keep every digit.', 'error')
      } else {
        setStatus(`✓ Converted ${count} row${count !== 1 ? 's' : ''}`, 'success')
      }
    } catch (e) {
      clearOutput()
      setStatus(`✕ ${e.message}`, 'error')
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

const DIALECTS = {
  postgres: {
    quote: id => `"${id.replace(/"/g, '""')}"`,
    types: { integer: 'BIGINT', number: 'DOUBLE PRECISION', boolean: 'BOOLEAN', json: 'JSONB', text: 'TEXT' },
  },
  mysql: {
    quote: id => `\`${id.replace(/`/g, '``')}\``,
    types: { integer: 'BIGINT', number: 'DOUBLE', boolean: 'BOOLEAN', json: 'JSON', text: 'TEXT' },
    // MySQL treats a backslash inside a string literal as an escape character
    string: s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`,
  },
  sqlite: {
    quote: id => `"${id.replace(/"/g, '""')}"`,
    types: { integer: 'INTEGER', number: 'REAL', boolean: 'INTEGER', json: 'TEXT', text: 'TEXT' },
    boolean: b => (b ? '1' : '0'),
  },
  sqlserver: {
    quote: id => `[${id.replace(/]/g, ']]')}]`,
    types: { integer: 'BIGINT', number: 'FLOAT', boolean: 'BIT', json: 'NVARCHAR(MAX)', text: 'NVARCHAR(MAX)' },
    string: s => `N'${s.replace(/'/g, "''")}'`,
    boolean: b => (b ? '1' : '0'),
  },
}

// SQL Server rejects more than 1000 rows in one VALUES list
const ROWS_PER_INSERT = 1000

/**
 * Convert an array of JSON objects (or one object) to SQL INSERT statements.
 * Columns are the union of all keys; missing keys become NULL and nested
 * values are stored as JSON text.
 *
 * @param {object|object[]} data
 * @param {{ table?: string, dialect?: 'postgres'|'mysql'|'sqlite'|'sqlserver', createTable?: boolean }} [options]
 * @returns {string}
 */
export function jsonToSql(data, { table = 'my_table', dialect = 'postgres', createTable = false } = {}) {
  const d = DIALECTS[dialect]
  if (!d) throw new Error(`Unknown SQL dialect: ${dialect}`)

  const rows = Array.isArray(data) ? data : [data]
  if (rows.length === 0) throw new Error('Array is empty — nothing to convert')
  if (rows.some(r => r === null || typeof r !== 'object' || Array.isArray(r))) {
    throw new Error('Input must be a JSON object or an array of objects')
  }

  const columns = [...new Set(rows.flatMap(r => Object.keys(r)))]
  if (columns.length === 0) throw new Error('Objects have no keys — nothing to convert')

  // "schema.table" is quoted part by part
  const tableName  = table.split('.').map(d.quote).join('.')
  const statements = []

  if (createTable) {
    const defs = columns.map(col => `  ${d.quote(col)} ${d.types[columnType(rows, col)]}`)
    statements.push(`CREATE TABLE ${tableName} (\n${defs.join(',\n')}\n);`)
  }

  const columnList = columns.map(d.quote).join(', ')
  for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
    const values = rows
      .slice(i, i + ROWS_PER_INSERT)
      .map(row => `  (${columns.map(col => sqlValue(cell(row, col), d)).join(', ')})`)
    statements.push(`INSERT INTO ${tableName} (${columnList}) VALUES\n${values.join(',\n')};`)
  }

  return statements.join('\n\n')
}

function cell(row, col) {
  return Object.hasOwn(row, col) ? row[col] : null
}

function sqlValue(val, d) {
  const string = d.string || (s => `'${s.replace(/'/g, "''")}'`)
  if (val === null) return 'NULL'
  if (typeof val === 'number')  return String(val)
  if (typeof val === 'boolean') return d.boolean ? d.boolean(val) : String(val).toUpperCase()
  return string(typeof val === 'string' ? val : JSON.stringify(val))
}

/** Pick the narrowest type that fits every non-null value in a column. */
function columnType(rows, col) {
  const kinds = new Set()
  for (const row of rows) {
    const val = cell(row, col)
    if (val === null) continue
    if (typeof val === 'number') kinds.add(Number.isSafeInteger(val) ? 'integer' : 'number')
    else if (typeof val === 'object') kinds.add('json')
    else kinds.add(typeof val === 'boolean' ? 'boolean' : 'text')
  }
  if (kinds.size === 1) return [...kinds][0]
  if (kinds.size === 2 && kinds.has('integer') && kinds.has('number')) return 'number'
  return 'text'
}

function hasUnsafeInteger(val) {
  if (typeof val === 'number') return Number.isInteger(val) && !Number.isSafeInteger(val)
  return val !== null && typeof val === 'object' && Object.values(val).some(hasUnsafeInteger)
}
