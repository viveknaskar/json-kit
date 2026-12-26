/* ============================================
   HeroDemo.js — The live sample on the home page
   ============================================ */

import { showPreview, showUndo } from './Utils.js'
import { initTabs } from './Tabs.js'
import { parseDocument, findTable, flattenRow } from '../tools/JsonStudio.js'
import { jsonToYaml } from '../tools/JsonToYaml.js'

export const SAMPLE = `[
  {"city":"Kyoto","temp":9,"rain":true},
  {"city":"Oslo","temp":-4,"rain":false},
  {"city":"Mumbai","temp":31,"rain":false},
  {"city":"Lima","temp":24,"rain":false},
  {"city":"Nairobi","temp":26,"rain":true},
  {"city":"Lisbon","temp":14,"rain":true}
]`

const MAX_ROWS = 50   // plenty for a sample; JSON Studio shows everything

/**
 * @param {{ openTool: (id: string) => void }} actions
 */
export function initHeroDemo({ openTool }) {
  const input  = document.getElementById('demo-input')
  const output = document.getElementById('demo-output')
  const table  = document.getElementById('demo-table')
  const status = document.getElementById('demo-status')
  let view = 'json'

  input.value = SAMPLE
  input.addEventListener('input', show)
  initTabs([...document.querySelectorAll('.hero-demo [data-view]')], (next) => { view = next; show() })

  document.getElementById('demo-open').addEventListener('click', () => {
    const studio = document.getElementById('js-input')
    const previous = studio.value
    fill(studio, input.value)
    openTool('json-studio')
    if (previous.trim() && previous !== input.value) {
      showUndo('Replaced what was in JSON Studio', () => fill(studio, previous))
    }
  })

  show()

  function show() {
    input.hidden = view !== 'json'
    output.hidden = view !== 'yaml'
    table.hidden = view !== 'table'

    const doc = parseDocument(input.value)
    if (doc.error) {
      const { line, col, message } = doc.error
      status.textContent = line ? `✕ Line ${line}, column ${col}: ${message}` : `✕ ${message}`
      status.classList.add('error')
      output.textContent = 'Fix the JSON to see it here.'
      table.textContent = 'Fix the JSON to see it here.'
      return
    }

    status.classList.remove('error')
    status.textContent = view === 'json' ? '✓ Valid JSON. Try editing it.' : '✓ Made from the JSON, in your browser'
    if (view === 'yaml') showPreview(output, jsonToYaml(doc.data))
    if (view === 'table') showTable(doc.data)
  }

  function showTable(data) {
    const rows = findTable(data)?.rows.slice(0, MAX_ROWS).map(flattenRow)
    if (!rows) {
      table.textContent = 'A table needs a list of objects.'
      return
    }
    const columns = [...new Set(rows.flatMap(row => Object.keys(row)))]
    const el = document.createElement('table')
    el.className = 'js-table-grid'
    const head = el.createTHead().insertRow()
    for (const column of columns) {
      const th = document.createElement('th')
      th.scope = 'col'
      th.textContent = column
      head.append(th)
    }
    const body = el.createTBody()
    for (const row of rows) {
      const tr = body.insertRow()
      for (const column of columns) tr.insertCell().textContent = row[column] === undefined ? '' : String(row[column])
    }
    table.replaceChildren(el)
  }
}

function fill(field, value) {
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
}
