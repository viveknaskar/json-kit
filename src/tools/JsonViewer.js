/* ============================================
   JsonViewer.js — Explore JSON as a collapsible tree
   ============================================ */

import { copyToClipboard, countStats } from '../core/Utils.js'

// Children are rendered in batches, and only once their parent is opened,
// so large documents don't flood the page with elements.
const BATCH_SIZE      = 200
const EXPAND_LIMIT    = 5000
const MAX_MATCHES     = 1000
const MAX_VALUE_CHARS = 300

export function init() {
  const input    = document.getElementById('jv-input')
  const tree     = document.getElementById('jv-tree')
  const status   = document.getElementById('jv-status')
  const stats    = document.getElementById('jv-input-stats')
  const searchEl = document.getElementById('jv-search')
  const countEl  = document.getElementById('jv-count')
  const pathEl   = document.getElementById('jv-path')

  if (!input) return

  // Rendered rows, so events and searches can get back to the data
  const nodes = new WeakMap()
  let root     = null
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

  document.getElementById('jv-expand').addEventListener('click', expandAll)
  document.getElementById('jv-collapse').addEventListener('click', () => {
    if (!root) return
    tree.querySelectorAll('details[open]').forEach(d => { if (d !== root) d.open = false })
  })

  document.getElementById('jv-copy-path').addEventListener('click', () => {
    if (selected) copyToClipboard(formatPath(selected.keys))
  })
  document.getElementById('jv-copy-value').addEventListener('click', () => {
    if (!selected) return
    const { value } = selected
    copyToClipboard(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
  })

  tree.addEventListener('click', (e) => {
    const row = e.target.closest('.jv-row')
    if (row) select(row)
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
    let data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      reset()
      setStatus(`✕ Invalid JSON: ${e.message}`, 'error')
      return
    }

    reset()
    tree.className = 'output-area jv-tree'
    root = createNode([], data)
    tree.append(root)
    if (isContainer(data)) open(root)
    setStatus('✓ Click a row to see its path', 'success')
    search()
  }

  function reset() {
    root = selected = null
    tree.textContent = ''
    tree.className = 'output-area empty'
    pathEl.textContent = ''
    matches = []
    matchIdx = -1
    countEl.textContent = ''
  }

  // ---- Rendering ----

  function createNode(keys, value) {
    const row = document.createElement(isContainer(value) ? 'summary' : 'button')
    row.className = 'jv-row'
    if (keys.length) row.append(span('jv-key', String(keys.at(-1))), ': ')

    if (!isContainer(value)) {
      row.type = 'button'
      const text = JSON.stringify(value)
      const short = text.length > MAX_VALUE_CHARS ? text.slice(0, MAX_VALUE_CHARS) + '…' : text
      row.append(span(`jv-${value === null ? 'null' : typeof value}`, short))
      nodes.set(row, { keys, value })
      return row
    }

    const size = Object.keys(value).length
    const unit = Array.isArray(value) ? 'item' : 'key'
    const brackets = Array.isArray(value) ? '[ ]' : '{ }'
    row.append(span('jv-meta', `${brackets} ${size} ${unit}${size !== 1 ? 's' : ''}`))

    const details = document.createElement('details')
    details.className = 'jv-node'
    const children = document.createElement('div')
    children.className = 'jv-children'
    details.append(row, children)

    const node = { keys, value, entries: Object.entries(value), rendered: 0, children, childEls: [] }
    nodes.set(row, node)
    nodes.set(details, node)
    details.addEventListener('toggle', () => { if (details.open && !node.rendered) renderMore(node) })
    return details
  }

  function renderMore(node, upTo = node.rendered + BATCH_SIZE) {
    node.children.querySelector(':scope > .jv-more')?.remove()

    const end = Math.min(upTo, node.entries.length)
    const isArray = Array.isArray(node.value)
    const fragment = document.createDocumentFragment()
    for (; node.rendered < end; node.rendered++) {
      const [key, value] = node.entries[node.rendered]
      const el = createNode([...node.keys, isArray ? node.rendered : key], value)
      node.childEls.push(el)
      fragment.append(el)
    }

    const left = node.entries.length - node.rendered
    if (left > 0) {
      const more = document.createElement('button')
      more.type = 'button'
      more.className = 'btn btn-ghost btn-sm jv-more'
      more.textContent = `Show ${Math.min(left, BATCH_SIZE)} more (${left.toLocaleString()} left)`
      more.addEventListener('click', () => renderMore(node))
      fragment.append(more)
    }
    node.children.append(fragment)
  }

  // The toggle event fires later, so render straight away when opening in code
  function open(details) {
    const node = nodes.get(details)
    if (!node.rendered) renderMore(node)
    details.open = true
  }

  function expandAll() {
    if (root?.tagName !== 'DETAILS') return
    const queue = [root]
    let shown = 0
    let complete = true
    for (let i = 0; i < queue.length; i++) {
      if (shown >= EXPAND_LIMIT) { complete = false; break }
      open(queue[i])
      const node = nodes.get(queue[i])
      shown += node.rendered
      if (node.rendered < node.entries.length) complete = false
      for (const el of node.childEls) if (el.tagName === 'DETAILS') queue.push(el)
    }
    if (complete) setStatus('✓ Expanded everything', 'success')
    else setStatus('Large document: only part of it was expanded. Open the rest by hand or use search.', 'info')
  }

  function select(row) {
    selected?.row.classList.remove('selected')
    const { keys, value } = nodes.get(row)
    selected = { row, keys, value }
    row.classList.add('selected')
    pathEl.textContent = formatPath(keys)
  }

  // ---- Search ----

  function search() {
    const query = searchEl.value.trim()
    matches = root && query ? findMatches(nodes.get(root).value, query, MAX_MATCHES) : []
    matchIdx = -1
    if (matches.length) step(1)
    else countEl.textContent = root && query ? 'No matches' : ''
  }

  function step(direction) {
    if (!matches.length) return
    matchIdx = (matchIdx + direction + matches.length) % matches.length
    const total = matches.length === MAX_MATCHES ? `${MAX_MATCHES}+` : matches.length
    countEl.textContent = `${matchIdx + 1} of ${total}`
    reveal(matches[matchIdx])
  }

  /** Open every ancestor of a path, then select and scroll to it. */
  function reveal(keys) {
    let el = root
    for (const key of keys) {
      open(el)
      const node = nodes.get(el)
      const index = Array.isArray(node.value) ? key : node.entries.findIndex(([k]) => k === key)
      if (index >= node.rendered) renderMore(node, index + 1)
      el = node.childEls[index]
    }
    const row = el.tagName === 'DETAILS' ? el.firstElementChild : el
    select(row)
    row.scrollIntoView({ block: 'nearest' })
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

function span(className, text) {
  const el = document.createElement('span')
  el.className = className
  el.textContent = text
  return el
}

function isContainer(val) {
  return val !== null && typeof val === 'object'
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
