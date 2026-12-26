/* ============================================
   JsonStudio.js — One workspace to format, explore and convert JSON
   ============================================ */

import { copyToClipboard, downloadText, countStats, formatBytes, locateJsonError, goToPosition, showPreview } from '../core/Utils.js'
import { createTree, isContainer } from '../core/JsonTree.js'
import { formatPath } from './JsonViewer.js'
import { sortKeys } from './SortKeys.js'
import { generateSchema } from './JsonSchemaGenerator.js'
import { jsonToYaml } from './JsonToYaml.js'
import { jsonToCsv } from './JsonToCsv.js'

const TABLE_BATCH = 500
const TYPING_DELAY = 250

const NO_TABLE = 'No array of objects found, so there is nothing to show as rows.'

// Each text view turns the data into a string; `table` and `tree` draw themselves
const TEXT_VIEWS = {
  json:   { ext: 'json',        mime: 'application/json',     write: (data, indent) => JSON.stringify(data, null, indent) },
  schema: { ext: 'schema.json', mime: 'application/json',     write: data => JSON.stringify(generateSchema(data), null, 2) },
  yaml:   { ext: 'yaml',        mime: 'application/yaml',     write: data => jsonToYaml(data) },
  csv:    { ext: 'csv',         mime: 'text/csv',             write: tableCsv },
  jsonl:  { ext: 'jsonl',       mime: 'application/x-ndjson', write: toJsonLines },
}

export function init() {
  const input   = document.getElementById('js-input')
  const status  = document.getElementById('js-status')
  const stats   = document.getElementById('js-input-stats')
  const output  = document.getElementById('js-output')
  const treeEl  = document.getElementById('js-tree')
  const tableEl = document.getElementById('js-table')
  const pathEl  = document.getElementById('js-path')
  const indent  = document.getElementById('js-indent')
  const sort    = document.getElementById('js-sort')
  const fileEl  = document.getElementById('js-file')
  const goto    = document.getElementById('js-goto')
  const tabs    = [...document.querySelectorAll('#view-json-studio [data-view]')]

  if (!input) return

  const tree = createTree(treeEl, ({ keys }) => { pathEl.textContent = formatPath(keys) })
  let data          // undefined while there is no valid document
  let parsed = null // result of parseDocument for the current input
  let view   = 'json'
  let text   = ''   // full text of the current view, which may be shown cut short
  let error  = null
  let timer

  input.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(update, TYPING_DELAY)
  })

  indent.addEventListener('change', () => { if (data !== undefined) showView() })
  sort.addEventListener('change', () => { if (data !== undefined) applyData() })
  goto.addEventListener('click', () => { if (error) goToPosition(input, error.pos) })

  // ---- Tabs ----

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectView(tab))
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!step) return
      e.preventDefault()
      const next = tabs[(i + step + tabs.length) % tabs.length]
      next.focus()
      selectView(next)
    })
  })

  function selectView(tab) {
    view = tab.dataset.view
    for (const t of tabs) {
      t.classList.toggle('active', t === tab)
      t.setAttribute('aria-selected', String(t === tab))
      t.tabIndex = t === tab ? 0 : -1
    }
    showView()
  }

  // ---- Files ----

  document.getElementById('js-open').addEventListener('click', () => fileEl.click())
  fileEl.addEventListener('change', () => {
    if (fileEl.files[0]) openFile(fileEl.files[0])
    fileEl.value = ''   // so the same file can be opened again
  })
  input.addEventListener('dragover', (e) => {
    if (e.dataTransfer.types.includes('Files')) e.preventDefault()
  })
  input.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0]
    if (!file) return
    e.preventDefault()
    openFile(file)
  })

  async function openFile(file) {
    try {
      input.value = await file.text()
      update()
    } catch {
      setStatus(`✕ Could not read ${file.name}`, 'error')
    }
  }

  // ---- Actions ----

  document.getElementById('js-clear').addEventListener('click', () => {
    input.value = ''
    update()
  })
  document.getElementById('js-copy').addEventListener('click', () => { if (text) copyToClipboard(text) })
  document.getElementById('js-download').addEventListener('click', () => {
    if (!text) return
    const { ext, mime } = TEXT_VIEWS[view] ?? TEXT_VIEWS[view === 'table' ? 'csv' : 'json']
    downloadText(text, `data.${ext}`, mime)
  })

  // ---- Showing the document ----

  function update() {
    clearTimeout(timer)
    const raw = input.value
    error = null
    goto.hidden = true

    if (!raw.trim()) {
      data = undefined
      stats.innerHTML = '<span>0 chars</span>'
      setStatus('', '')
      showView()
      return
    }

    parsed = parseDocument(raw)
    if (parsed.error) {
      data = undefined
      error = parsed.error
      goto.hidden = error.pos === undefined
      const s = countStats(raw)
      stats.innerHTML = `<span>${s.lines.toLocaleString()} lines</span><span>${s.size}</span>`
      setStatus(error.line ? `✕ Line ${error.line}, column ${error.col}: ${error.message}` : `✕ ${error.message}`, 'error')
      showView()
      return
    }

    const s = jsonStats(parsed.data)
    const size = formatBytes(new TextEncoder().encode(raw).length)
    stats.innerHTML = [size, `depth ${s.depth}`, count(s.keys, 'key'), count(s.objects, 'object'), count(s.arrays, 'array')]
      .map(part => `<span>${part}</span>`).join('')
    applyData()
  }

  function applyData() {
    data = sort.checked ? sortKeys(parsed.data) : parsed.data
    showView()
  }

  function showView() {
    text = ''
    pathEl.textContent = ''
    tree.clear()
    tableEl.textContent = ''
    treeEl.hidden  = view !== 'tree' || data === undefined
    tableEl.hidden = view !== 'table' || data === undefined
    output.hidden  = !(treeEl.hidden && tableEl.hidden)
    pathEl.parentElement.hidden = treeEl.hidden

    if (data === undefined) {
      showEmpty(input.value.trim() ? 'Fix the error to see the result.' : 'Results will appear here…')
      return
    }

    setStatus(parsed.lines ? `✓ Valid JSON Lines · ${count(parsed.data.length, 'record')}` : '✓ Valid JSON', 'success')
    try {
      if (view === 'tree') {
        tree.render(data)
        text = JSON.stringify(data, null, indentValue())
      } else if (view === 'table') {
        showTable()
      } else {
        text = TEXT_VIEWS[view].write(data, indentValue())
        showPreview(output, text)
      }
    } catch (e) {
      treeEl.hidden = tableEl.hidden = true
      output.hidden = false
      showEmpty(e.message)
    }
  }

  function showEmpty(message) {
    output.className = 'output-area empty'
    output.textContent = message
  }

  function indentValue() {
    return indent.value === 'tab' ? '\t' : Number(indent.value)
  }

  function showTable() {
    const table = findTable(data)
    if (!table) throw new Error(NO_TABLE)
    const rows = table.rows.map(flattenRow)
    const columns = [...new Set(rows.flatMap(row => Object.keys(row)))]
    text = tableCsv(data)

    const caption = element('p', 'js-table-note', `${count(rows.length, 'row')} from ${formatPath(table.path)}`)
    const el = element('table', 'js-table-grid')
    const head = element('tr')
    head.append(...columns.map(c => {
      const th = element('th', '', c)
      th.scope = 'col'
      return th
    }))
    const thead = element('thead')
    thead.append(head)
    const body = element('tbody')
    el.append(thead, body)

    const more = element('button', 'btn btn-ghost btn-sm')
    more.type = 'button'
    more.addEventListener('click', addRows)
    tableEl.append(caption, el, more)

    let shown = 0
    addRows()

    function addRows() {
      for (const row of rows.slice(shown, shown + TABLE_BATCH)) {
        const tr = element('tr')
        tr.append(...columns.map(c => {
          const value = row[c]
          return element('td', value === null ? 'jv-null' : '', value === undefined ? '' : String(value))
        }))
        body.append(tr)
      }
      shown = Math.min(shown + TABLE_BATCH, rows.length)
      more.hidden = shown === rows.length
      more.textContent = `Show more (${(rows.length - shown).toLocaleString()} left)`
    }
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

function element(tag, className = '', text = '') {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (text) el.textContent = text
  return el
}

function count(n, noun) {
  return `${n.toLocaleString()} ${noun}${n !== 1 ? 's' : ''}`
}

/**
 * Parse a JSON document, or JSON Lines (one document per line) into an array.
 * @param {string} raw
 * @returns {{ data: *, lines: boolean, error?: undefined } | { error: { message: string, pos?: number, line?: number, col?: number } }}
 */
export function parseDocument(raw) {
  const text = raw.replace(/^\uFEFF/, ' ')   // a byte order mark; the space keeps positions the same
  try {
    return { data: JSON.parse(text), lines: false }
  } catch (e) {
    const rows = []
    let pos = 0
    for (const [i, line] of text.split('\n').entries()) {
      if (line.trim()) {
        try {
          rows.push(JSON.parse(line))
        } catch {
          // Only JSON Lines if at least one whole line came before the error
          if (!rows.length) break
          const error = locateJsonError(line)
          if (!error) break
          return { error: { ...error, pos: pos + error.pos, line: i + 1 } }
        }
      }
      pos += line.length + 1
      if (pos > text.length) return { data: rows, lines: true }
    }
    return { error: locateJsonError(text) ?? { message: e.message } }
  }
}

/**
 * Count what a document contains. A lone primitive has depth 0.
 * @param {*} data
 * @returns {{ depth: number, keys: number, objects: number, arrays: number }}
 */
export function jsonStats(data) {
  const totals = { depth: 0, keys: 0, objects: 0, arrays: 0 }
  const queue = [[data, 1]]
  while (queue.length) {
    const [value, depth] = queue.pop()
    if (!isContainer(value)) continue
    totals.depth = Math.max(totals.depth, depth)
    const children = Object.values(value)
    if (Array.isArray(value)) totals.arrays++
    else { totals.objects++; totals.keys += children.length }
    for (const child of children) queue.push([child, depth + 1])
  }
  return totals
}

/**
 * Find the array of objects closest to the top of the document.
 * @param {*} data
 * @returns {{ path: (string|number)[], rows: object[] }|null}
 */
export function findTable(data) {
  let level = [[[], data]]
  while (level.length) {
    const next = []
    for (const [path, value] of level) {
      if (!isContainer(value)) continue
      if (Array.isArray(value)) {
        if (value.length && value.every(v => isContainer(v) && !Array.isArray(v))) return { path, rows: value }
        value.forEach((v, i) => next.push([[...path, i], v]))
      } else {
        for (const [k, v] of Object.entries(value)) next.push([[...path, k], v])
      }
    }
    level = next
  }
  return null
}

/**
 * Flatten nested objects to dot-path columns. Arrays stay together as JSON text.
 * @param {object} row
 * @returns {object}
 */
export function flattenRow(row) {
  const flat = Object.create(null)   // no prototype, so any key is safe
  const visit = (value, path) => {
    for (const [key, v] of Object.entries(value)) {
      const name = path ? `${path}.${key}` : key
      if (Array.isArray(v)) flat[name] = JSON.stringify(v)
      else if (isContainer(v) && Object.keys(v).length) visit(v, name)
      else flat[name] = isContainer(v) ? '{}' : v
    }
  }
  visit(row, '')
  return flat
}

function tableCsv(data) {
  const table = findTable(data)
  if (!table) throw new Error(NO_TABLE)
  return jsonToCsv(table.rows.map(flattenRow))
}

/**
 * Write JSON Lines: one line per array item, or a single line for anything else.
 * @param {*} data
 * @returns {string}
 */
export function toJsonLines(data) {
  return (Array.isArray(data) ? data : [data]).map(item => JSON.stringify(item)).join('\n')
}
