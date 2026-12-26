/* ============================================
   JsonTree.js — Collapsible JSON tree, shared by the viewer tools
   ============================================ */

import { isNumber, stringifyJson } from './Json.js'

// Children are rendered in batches, and only once their parent is opened,
// so large documents don't flood the page with elements.
const BATCH_SIZE      = 200
const EXPAND_LIMIT    = 5000
const MAX_VALUE_CHARS = 300

/**
 * Turn an element into a JSON tree.
 * @param {HTMLElement} tree
 * @param {(selection: { keys: (string|number)[], value: * }) => void} [onSelect]
 */
export function createTree(tree, onSelect = () => {}) {
  // Rendered rows, so events and searches can get back to the data
  const nodes = new WeakMap()
  let root     = null
  let selected = null

  tree.addEventListener('click', (e) => {
    const row = e.target.closest('.jv-row')
    if (row) select(row)
  })

  function render(data) {
    clear()
    tree.className = 'output-area jv-tree'
    root = createNode([], data)
    tree.append(root)
    if (isContainer(data)) open(root)
  }

  function clear() {
    root = selected = null
    tree.textContent = ''
    tree.className = 'output-area empty'
  }

  function collapseAll() {
    if (!root) return
    tree.querySelectorAll('details[open]').forEach(d => { if (d !== root) d.open = false })
  }

  // ---- Rendering ----

  function createNode(keys, value) {
    const row = document.createElement(isContainer(value) ? 'summary' : 'button')
    row.className = 'jv-row'
    if (keys.length) row.append(span('jv-key', String(keys.at(-1))), ': ')

    if (!isContainer(value)) {
      row.type = 'button'
      const text = stringifyJson(value)
      const short = text.length > MAX_VALUE_CHARS ? text.slice(0, MAX_VALUE_CHARS) + '…' : text
      row.append(span(`jv-${value === null ? 'null' : isNumber(value) ? 'number' : typeof value}`, short))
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

  /** Returns false when the document was too large to open completely. */
  function expandAll() {
    if (root?.tagName !== 'DETAILS') return true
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
    return complete
  }

  function select(row) {
    selected?.classList.remove('selected')
    selected = row
    row.classList.add('selected')
    const { keys, value } = nodes.get(row)
    onSelect({ keys, value })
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

  return { render, clear, expandAll, collapseAll, reveal }
}

function span(className, text) {
  const el = document.createElement('span')
  el.className = className
  el.textContent = text
  return el
}

export function isContainer(val) {
  return val !== null && typeof val === 'object'
}
