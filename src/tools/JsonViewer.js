/* ============================================
   JsonViewer.js — Explore JSON as a collapsible tree
   ============================================ */

import { copyToClipboard, countStats } from '../core/Utils.js'
import { createTree, isContainer } from '../core/JsonTree.js'

const MAX_MATCHES = 1000

export function init() {
  const input    = document.getElementById('jv-input')
  const status   = document.getElementById('jv-status')
  const stats    = document.getElementById('jv-input-stats')
  const searchEl = document.getElementById('jv-search')
  const countEl  = document.getElementById('jv-count')
  const pathEl   = document.getElementById('jv-path')

  if (!input) return

  const tree = createTree(document.getElementById('jv-tree'), (selection) => {
    selected = selection
    pathEl.textContent = formatPath(selection.keys)
  })
  let data     // undefined until a document is shown
  let selected = null
  let matches  = []
  let matchIdx = -1

  input.addEventListener('input', () => {
    const s = countStats(input.value)
    stats.innerHTML = `<span>${s.chars.toLocaleString()} chars</span><span>${s.lines} lines</span><span>${s.size}</span>`
  })

  document.getElementById('jv-btn').addEventListener('click', run)

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run()
  })

  document.getElementById('jv-clear').addEventListener('click', () => {
    input.value = ''
    searchEl.value = ''
    reset()
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('jv-expand').addEventListener('click', () => {
    if (data === undefined) return
    if (tree.expandAll()) setStatus('✓ Expanded everything', 'success')
    else setStatus('Large document: only part of it was expanded. Open the rest by hand or use search.', 'info')
  })
  document.getElementById('jv-collapse').addEventListener('click', tree.collapseAll)

  document.getElementById('jv-copy-path').addEventListener('click', () => {
    if (selected) copyToClipboard(formatPath(selected.keys))
  })
  document.getElementById('jv-copy-value').addEventListener('click', () => {
    if (!selected) return
    const { value } = selected
    copyToClipboard(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
  })

  searchEl.addEventListener('input', search)
  searchEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    step(e.shiftKey ? -1 : 1)
  })
  document.getElementById('jv-prev').addEventListener('click', () => step(-1))
  document.getElementById('jv-next').addEventListener('click', () => step(1))

  function run() {
    const raw = input.value.trim()
    if (!raw) { setStatus('Paste some JSON to explore.', 'info'); return }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (e) {
      reset()
      setStatus(`✕ Invalid JSON: ${e.message}`, 'error')
      return
    }

    reset()
    data = parsed
    tree.render(data)
    setStatus('✓ Click a row to see its path', 'success')
    search()
  }

  function reset() {
    data = undefined
    selected = null
    tree.clear()
    pathEl.textContent = ''
    matches = []
    matchIdx = -1
    countEl.textContent = ''
  }

  // ---- Search ----

  function search() {
    const query = searchEl.value.trim()
    matches = data !== undefined && query ? findMatches(data, query, MAX_MATCHES) : []
    matchIdx = -1
    if (matches.length) step(1)
    else countEl.textContent = data !== undefined && query ? 'No matches' : ''
  }

  function step(direction) {
    if (!matches.length) return
    matchIdx = (matchIdx + direction + matches.length) % matches.length
    const total = matches.length === MAX_MATCHES ? `${MAX_MATCHES}+` : matches.length
    countEl.textContent = `${matchIdx + 1} of ${total}`
    tree.reveal(matches[matchIdx])
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

/**
 * Write a list of keys as a path that the JSON Query tool accepts.
 * e.g. ['users', 0, 'full name'] → $.users[0]["full name"]
 * @param {(string|number)[]} keys
 * @returns {string}
 */
export function formatPath(keys) {
  return '$' + keys.map(key => {
    if (typeof key === 'number') return `[${key}]`
    return /^[a-zA-Z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`
  }).join('')
}

/**
 * Find keys and primitive values containing the query, ignoring case.
 * Returns the matching paths in document order.
 * @param {*} data
 * @param {string} query
 * @param {number} [limit]
 * @returns {(string|number)[][]}
 */
export function findMatches(data, query, limit = Infinity) {
  const needle = query.toLowerCase()
  const found = []

  function visit(value, keys) {
    if (found.length >= limit) return
    const key = keys.at(-1)
    const keyHit = typeof key === 'string' && key.toLowerCase().includes(needle)
    const valueHit = !isContainer(value) && String(value).toLowerCase().includes(needle)
    if (keyHit || valueHit) found.push(keys)

    if (Array.isArray(value)) value.forEach((v, i) => visit(v, [...keys, i]))
    else if (isContainer(value)) for (const [k, v] of Object.entries(value)) visit(v, [...keys, k])
  }

  visit(data, [])
  return found
}
