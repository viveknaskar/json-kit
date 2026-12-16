/* ============================================
   JsonQuery.js — Query JSON with path expressions
   ============================================ */

import { copyToClipboard, downloadText, countStats } from '../core/Utils.js'

export function init() {
  const input   = document.getElementById('query-input')
  const pathEl  = document.getElementById('query-path')
  const output  = document.getElementById('query-output')
  const status  = document.getElementById('query-status')
  const stats   = document.getElementById('query-input-stats')

  if (!input) return

  input.addEventListener('input', () => {
    const s = countStats(input.value)
    stats.innerHTML = `<span>${s.chars.toLocaleString()} chars</span><span>${s.lines} lines</span><span>${s.size}</span>`
  })

  document.getElementById('query-btn').addEventListener('click', runQuery)

  ;[input, pathEl].forEach(el => {
    el.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runQuery()
    })
  })

  // Also run on Enter in path input
  pathEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runQuery()
  })

  document.getElementById('query-clear').addEventListener('click', () => {
    input.value = ''
    pathEl.value = ''
    output.textContent = ''
    output.className = 'output-area empty'
    output.dataset.raw = ''
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('query-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  document.getElementById('query-download').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) downloadText(text, 'query-result.json', 'application/json')
  })

  function runQuery() {
    const raw  = input.value.trim()
    const path = pathEl.value.trim()

    if (!raw) {
      setStatus('Paste JSON data first.', 'info')
      return
    }

    let data
    try {
      data = JSON.parse(raw)
    } catch (e) {
      setStatus(`✕ Invalid JSON: ${e.message}`, 'error')
      return
    }

    if (!path) {
      // No path: just pretty-print
      const result = JSON.stringify(data, null, 2)
      output.textContent = result
      output.className = 'output-area'
      output.dataset.raw = result
      setStatus('Showing root (no path specified)', 'info')
      return
    }

    try {
      const result = queryJson(data, path)
      const json   = JSON.stringify(result, null, 2)
      output.textContent = json
      output.className = 'output-area'
      output.dataset.raw = json

      const desc = Array.isArray(result) && result.length !== 1 ? `${result.length} results` : '1 result'
      setStatus(`✓ Query returned ${desc}`, 'success')
    } catch (e) {
      output.textContent = ''
      output.className = 'output-area empty'
      output.dataset.raw = ''
      setStatus(`✕ Query error: ${e.message}`, 'error')
    }
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

/**
 * Query JSON data using a path expression (a practical subset of JSONPath).
 * Supports:
 *   - dot notation:       "a.b.c"
 *   - quoted keys:        "a['some key']"
 *   - array index:        "arr[0]", "arr[-1]"
 *   - slice:              "arr[0:5]", "arr[::2]"
 *   - union:              "arr[0,2]", "a['x','y']"
 *   - wildcard:           "arr[*]", "obj.*"
 *   - recursive descent:  "$..price"
 *   - filter:             "books[?(@.price < 10 && @.stock)]"
 *   - root:               "", "." or "$"  → returns the whole document
 *
 * A path that can only match one value returns that value; anything else
 * returns an array of matches.
 * @param {any}    data
 * @param {string} path
 * @returns {any}
 */
export function queryJson(data, path) {
  const src = (path || '').trim()
  if (!src || src === '.' || src === '$') return data

  const segments = new PathParser(src).parseQuery()
  return evalSegments(data, segments)
}

/* ---- Parser ---- */

const COMPARISONS = ['==', '!=', '<=', '>=', '<', '>']

class PathParser {
  constructor(src) {
    this.src = src
    this.pos = 0
  }

  parseQuery() {
    // A leading "$" is the root marker only when a path follows it, so that
    // keys such as "$ref" can still be queried by name.
    if (/^\$(?=[.[])/.test(this.src)) this.pos = 1
    const segments = this.parseSegments(/[^.[]+/y)
    if (this.pos < this.src.length) this.fail()
    return segments
  }

  /**
   * Parse consecutive segments. `nameRe` decides which characters may appear in
   * an unquoted key: filters need a stricter set than the top-level path.
   */
  parseSegments(nameRe, allowBareStart = true) {
    const segments = []
    while (this.pos < this.src.length) {
      if (this.take('..')) {
        segments.push({ type: 'descend' })
        segments.push(this.peek('[') ? this.parseBracket() : this.parseName(nameRe))
      } else if (this.take('.')) {
        if (this.pos >= this.src.length) break
        segments.push(this.peek('[') ? this.parseBracket() : this.parseName(nameRe))
      } else if (this.peek('[')) {
        segments.push(this.parseBracket())
      } else if (allowBareStart) {
        segments.push(this.parseName(nameRe))
      } else {
        break
      }
    }
    return segments
  }

  parseName(nameRe) {
    const name = this.match(nameRe)
    if (!name) this.fail('expected a key name')
    return name === '*' ? { type: 'wildcard' } : { type: 'key', key: name }
  }

  parseBracket() {
    this.expect('[')
    this.skipSpace()

    let segment
    if (this.take('*')) {
      segment = { type: 'wildcard' }
    } else if (this.take('?')) {
      segment = { type: 'filter', test: this.parseOr() }
    } else {
      const items = [this.parseSelector()]
      while (this.skipSpace().take(',')) {
        this.skipSpace()
        items.push(this.parseSelector())
      }
      segment = items.length === 1 ? items[0] : { type: 'union', items }
    }

    this.skipSpace()
    this.expect(']')
    return segment
  }

  parseSelector() {
    if (this.peek('"') || this.peek("'")) return { type: 'key', key: this.parseString() }

    const slice = this.match(/(-?\d+)?\s*:\s*(-?\d+)?(?:\s*:\s*(-?\d+)?)?/y)
    if (slice) {
      const [start, end, step] = slice.split(':').map(s => (s.trim() ? parseInt(s, 10) : undefined))
      if (step === 0) throw new Error('Slice step cannot be 0')
      return { type: 'slice', start, end, step: step ?? 1 }
    }

    const index = this.match(/-?\d+/y)
    if (index) return { type: 'index', index: parseInt(index, 10) }
    this.fail('expected an index, slice, quoted key, * or ?filter')
  }

  parseString() {
    const quote = this.src[this.pos++]
    let out = ''
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos++]
      if (ch === quote) return out
      if (ch !== '\\') { out += ch; continue }

      const esc = this.src[this.pos++]
      if (esc === 'u') {
        const hex = this.match(/[0-9a-fA-F]{4}/y)
        if (!hex) this.fail('bad \\u escape')
        out += String.fromCharCode(parseInt(hex, 16))
      } else {
        out += { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' }[esc] ?? esc ?? ''
      }
    }
    throw new Error('Unterminated string in path')
  }

  /* ---- Filter expressions ---- */

  parseOr() {
    let left = this.parseAnd()
    while (this.skipSpace().take('||')) left = { op: '||', left, right: this.parseAnd() }
    return left
  }

  parseAnd() {
    let left = this.parseUnary()
    while (this.skipSpace().take('&&')) left = { op: '&&', left, right: this.parseUnary() }
    return left
  }

  parseUnary() {
    this.skipSpace()
    if (this.take('!')) return { op: '!', expr: this.parseUnary() }
    if (this.take('(')) {
      const expr = this.parseOr()
      this.skipSpace()
      this.expect(')')
      return expr
    }

    const left = this.parseOperand()
    this.skipSpace()
    const op = COMPARISONS.find(c => this.take(c))
    if (!op) {
      if (left.op !== 'path') this.fail('expected a comparison')
      return { op: 'exists', path: left }
    }
    this.skipSpace()
    return { op, left, right: this.parseOperand() }
  }

  parseOperand() {
    if (this.peek('"') || this.peek("'")) return { op: 'literal', value: this.parseString() }

    const root = this.match(/[@$]/y)
    if (root) return { op: 'path', root, segments: this.parseSegments(/\*|[^\s.[\]()=!<>&|,'"]+/y, false) }

    const num = this.match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y)
    if (num) return { op: 'literal', value: Number(num) }

    const word = this.match(/(?:true|false|null)\b/y)
    if (word) return { op: 'literal', value: JSON.parse(word) }
    this.fail('expected @, a string, a number, true, false or null')
  }

  /* ---- Scanning helpers ---- */

  peek(str) { return this.src.startsWith(str, this.pos) }

  take(str) {
    if (!this.peek(str)) return false
    this.pos += str.length
    return true
  }

  match(re) {
    re.lastIndex = this.pos
    const m = re.exec(this.src)
    if (!m) return null
    this.pos = re.lastIndex
    return m[0]
  }

  skipSpace() {
    this.match(/\s*/y)
    return this
  }

  expect(str) {
    if (!this.take(str)) this.fail(`expected "${str}"`)
  }

  fail(why = 'unexpected character') {
    const found = this.pos < this.src.length ? `"${this.src[this.pos]}"` : 'end of path'
    throw new Error(`${why} at position ${this.pos + 1}, found ${found}`)
  }
}

/* ---- Evaluator ---- */

const MULTI = new Set(['wildcard', 'slice', 'union', 'filter', 'descend'])

function evalSegments(data, segments) {
  let current = [data]
  let multi = false
  let selective = false   // a filter or slice may legitimately match nothing

  segments.forEach((seg, i) => {
    const afterDescend = segments[i - 1]?.type === 'descend'
    if (MULTI.has(seg.type)) multi = true
    if (seg.type === 'filter' || seg.type === 'slice') selective = true

    const next = []
    for (const val of current) {
      // Like jq, a key applied to an array reads that key from every element.
      if (seg.type === 'key' && Array.isArray(val) && !afterDescend) {
        multi = true
        for (const item of val) pushAll(next, select(item, seg, data))
      } else {
        const found = select(val, seg, data)
        // With a single candidate, say exactly what went wrong. With many,
        // values that don't match are simply skipped.
        if (found.length === 0 && !multi) throw new Error(describeMiss(val, seg))
        pushAll(next, found)
      }
    }

    if (next.length === 0 && !selective) throw new Error('Path produced no results')
    current = next
  })

  return multi ? current : current[0]
}

/** Return the list of values that one segment selects from one value. */
function select(val, seg, root) {
  if (val === null || typeof val !== 'object') return seg.type === 'descend' ? [val] : []

  switch (seg.type) {
    case 'key':
      return !Array.isArray(val) && Object.hasOwn(val, seg.key) ? [val[seg.key]] : []
    case 'index': {
      if (!Array.isArray(val)) return []
      const idx = seg.index < 0 ? val.length + seg.index : seg.index
      return idx >= 0 && idx < val.length ? [val[idx]] : []
    }
    case 'wildcard':
      return Object.values(val)
    case 'slice':
      return Array.isArray(val) ? sliceArray(val, seg) : []
    case 'union':
      return seg.items.flatMap(item => select(val, item, root))
    case 'filter':
      return Object.values(val).filter(item => testFilter(seg.test, item, root))
    case 'descend': {
      const all = []
      const stack = [val]
      while (stack.length) {
        const node = stack.pop()
        all.push(node)
        const children = Object.values(node)
        for (let i = children.length - 1; i >= 0; i--) {
          if (children[i] !== null && typeof children[i] === 'object') stack.push(children[i])
        }
      }
      return all
    }
  }
}

function sliceArray(arr, { start, end, step }) {
  const len = arr.length
  const abs = n => (n < 0 ? len + n : n)
  const out = []
  if (step > 0) {
    const to = Math.min(abs(end ?? len), len)
    for (let i = Math.max(abs(start ?? 0), 0); i < to; i += step) out.push(arr[i])
  } else {
    const to = end === undefined ? -1 : Math.max(abs(end), -1)
    for (let i = Math.min(abs(start ?? len - 1), len - 1); i > to; i += step) out.push(arr[i])
  }
  return out
}

function testFilter(node, item, root) {
  switch (node.op) {
    case '||':     return testFilter(node.left, item, root) || testFilter(node.right, item, root)
    case '&&':     return testFilter(node.left, item, root) && testFilter(node.right, item, root)
    case '!':      return !testFilter(node.expr, item, root)
    case 'exists': return resolvePath(node.path, item, root).length > 0
  }

  const a = resolveOperand(node.left, item, root)
  const b = resolveOperand(node.right, item, root)
  if (node.op === '==') return a === b
  if (node.op === '!=') return a !== b

  // Ordering only makes sense between two numbers or two strings
  if (typeof a !== typeof b || (typeof a !== 'number' && typeof a !== 'string')) return false
  if (node.op === '<')  return a < b
  if (node.op === '<=') return a <= b
  if (node.op === '>')  return a > b
  return a >= b
}

function resolveOperand(node, item, root) {
  return node.op === 'literal' ? node.value : resolvePath(node, item, root)[0]
}

function resolvePath(node, item, root) {
  let values = [node.root === '@' ? item : root]
  for (const seg of node.segments) values = values.flatMap(v => select(v, seg, root))
  return values
}

function describeMiss(val, seg) {
  const kind = val === null ? 'null' : Array.isArray(val) ? 'array' : typeof val
  if (seg.type === 'key') {
    return kind === 'object' ? `Key "${seg.key}" not found` : `Cannot access key "${seg.key}" on ${kind}`
  }
  if (kind !== 'array') return `Cannot index ${kind} with [${seg.index}]`
  return `Index [${seg.index}] out of bounds (length ${val.length})`
}

// push(...items) overflows the call stack on very large arrays
function pushAll(target, items) {
  for (const item of items) target.push(item)
}
