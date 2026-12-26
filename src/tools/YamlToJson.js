/* ============================================
   YamlToJson.js — Parse YAML to JSON
   ============================================ */

import { copyToClipboard, downloadText, statsHTML } from '../core/Utils.js'
import { isNumber, stringifyJson, toNumber } from '../core/Json.js'

export function init() {
  const input  = document.getElementById('y2j-input')
  const output = document.getElementById('y2j-output')
  const status = document.getElementById('y2j-status')
  const stats  = document.getElementById('y2j-input-stats')

  if (!input) return

  input.addEventListener('input', () => {
    stats.innerHTML = statsHTML(input.value)
  })

  document.getElementById('y2j-btn').addEventListener('click', runConvert)

  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runConvert()
  })

  document.getElementById('y2j-clear').addEventListener('click', () => {
    input.value = ''
    output.textContent = ''
    output.className = 'output-area empty'
    output.dataset.raw = ''
    setStatus('', '')
    stats.innerHTML = '<span>0 chars</span>'
  })

  document.getElementById('y2j-copy').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) copyToClipboard(text)
  })

  document.getElementById('y2j-download').addEventListener('click', () => {
    const text = output.dataset.raw
    if (text) downloadText(text, 'output.json', 'application/json')
  })

  function runConvert() {
    const raw = input.value
    if (!raw.trim()) {
      setStatus('Paste YAML to convert.', 'info')
      return
    }

    try {
      const parsed = parseYaml(raw)
      const json = stringifyJson(parsed, 2)
      output.textContent = json
      output.className = 'output-area'
      output.dataset.raw = json
      setStatus(`✓ Converted successfully`, 'success')
    } catch (e) {
      output.textContent = ''
      output.className = 'output-area empty'
      output.dataset.raw = ''
      setStatus(`✕ ${e.message}`, 'error')
    }
  }

  function setStatus(msg, type) {
    status.textContent = msg
    status.className = `status-message${msg ? ' show ' + type : ''}`
  }
}

/**
 * Parse a YAML document into a JavaScript value.
 *
 * Covers the YAML that config files use: nested and inline lists and objects,
 * quoted, plain and block text, comments, anchors, aliases and merge keys.
 * Anything it can't represent throws an error naming the line, so the result
 * is never quietly wrong.
 * @param {string} text
 * @returns {any}
 */
export function parseYaml(text) {
  const { src, firstLine } = onlyDocument(text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'))
  const anchors = new Map()
  let pos = 0

  const value = blockNode(-1)
  skip()
  if (pos < src.length) failUnexpected()
  return value

  // ---- Position ----

  function fail(message, at = pos) {
    const before = src.slice(0, at).split('\n')
    throw new Error(`Line ${firstLine + before.length - 1}: ${message}`)
  }

  function failUnexpected() {
    if (src[pos] === '\t' || /\t/.test(lineBefore())) fail("use spaces, not tabs, to indent")
    if (lineBefore().trim() === '') fail("this line's indentation doesn't match the lines above it")
    fail(`unexpected text: ${excerpt()}`)
  }

  function excerpt() {
    const line = src.slice(pos, lineEnd(pos)).trimEnd()
    return line.length > 40 ? line.slice(0, 40) + '…' : line
  }

  function lineStart(at) { return at === 0 ? 0 : src.lastIndexOf('\n', at - 1) + 1 }
  function lineEnd(at) { const end = src.indexOf('\n', at); return end === -1 ? src.length : end }
  function lineBefore() { return src.slice(lineStart(pos), pos) }
  function column() { return pos - lineStart(pos) }
  function isSpace(c) { return c === ' ' || c === '\t' }
  function isBreak(c) { return c === undefined || c === '\n' || isSpace(c) }
  function isDash() { return src[pos] === '-' && isBreak(src[pos + 1]) }

  /** Move past spaces, comments and line breaks. True if a line was crossed. */
  function skip() {
    let crossed = false
    for (;;) {
      const c = src[pos]
      if (isSpace(c)) pos++
      else if (c === '\n') { pos++; crossed = true }
      else if (c === '#' && (pos === 0 || isBreak(src[pos - 1]))) pos = lineEnd(pos)
      else return crossed
    }
  }

  // ---- Block layout ----

  /**
   * Read the value that follows a "key:" or "-", or the whole document.
   * @param {number} parent - indentation of what holds it, or -1 at the top
   * @param {boolean} [afterKey]
   */
  function blockNode(parent, afterKey = false) {
    let sameLine = !skip()
    const isEmpty = () => pos >= src.length || (!sameLine && column() <= parent &&
      !(afterKey && column() === parent && isDash()))   // a list may line up with its key

    if (isEmpty()) return null

    const { anchor, tag, crossed } = properties()
    const described = anchor !== undefined || tag !== undefined
    if (crossed) sameLine = false

    let value
    if (described && isEmpty()) {
      value = resolve('', true, tag)
    } else {
      if (!sameLine && /\t/.test(lineBefore())) fail('use spaces, not tabs, to indent')
      value = blockContent(parent, afterKey && sameLine, described && !crossed, tag)
    }
    if (anchor !== undefined) anchors.set(anchor, value)
    return value
  }

  function blockContent(parent, besideKey, besideProperties, tag) {
    const c = src[pos]
    if (isDash()) {
      if (besideKey) fail('start the list on the line below its key')
      return checkTag(blockList(column()), tag)
    }
    if (c === '|' || c === '>') return resolve(blockText(parent), false, tag)
    if (c === '*') return alias()

    const start = pos
    if (readKey() !== undefined) {
      pos = start
      if (besideKey) fail('a value containing ": " needs quotes around it')
      if (besideProperties) fail("anchors and tags on keys aren't supported")
      return checkTag(blockMap(column()), tag)
    }
    pos = start

    if (c === '[' || c === '{') return checkTag(flowNode().value, tag)
    if (c === '"' || c === "'") return resolve(quoted(), false, tag)
    return resolve(plainText(parent), true, tag)
  }

  function blockList(indent) {
    const list = []
    do {
      pos++
      list.push(blockNode(indent))
    } while (nextEntry(indent) && isDash())
    return list
  }

  function blockMap(indent) {
    const map = {}
    const merges = []
    do {
      const start = pos
      const key = readKey()
      if (key === undefined) fail(`expected "key: value" but found: ${excerpt()}`)
      const isMerge = src.startsWith('<<', start)
      if (!isMerge && Object.hasOwn(map, key)) fail(`the key "${key}" appears twice`, start)
      const value = blockNode(indent, true)
      if (isMerge) merges.push({ value, start })
      else setKey(map, key, value)
    } while (nextEntry(indent))
    return applyMerges(map, merges)
  }

  /** Move to the next entry. False when this list or object has ended. */
  function nextEntry(indent) {
    skip()
    if (pos >= src.length) return false
    if (lineBefore().trim() !== '' || column() > indent) failUnexpected()
    return column() === indent
  }

  /** Read `key:` and move past the colon, or return undefined if there is none. */
  function readKey() {
    if (isDash()) return undefined
    const c = src[pos]
    if (c === '"' || c === "'") {
      const end = lineEnd(pos)
      const key = quoted()
      while (isSpace(src[pos])) pos++
      if (pos > end || src[pos] !== ':' || !isBreak(src[pos + 1])) return undefined
      pos++
      return key
    }
    if (c === '[' || c === '{') return undefined
    const { text } = plainLine()
    const colon = text.search(/:(?=[ \t]|$)/)
    if (colon === -1) return undefined
    checkPlainStart()
    if (colon === 0) fail('there is no key before this ":"')
    pos += colon + 1
    return text.slice(0, colon).replace(/[ \t]+$/, '')
  }

  function setKey(map, key, value) {
    // Plain assignment would lose a key named __proto__
    Object.defineProperty(map, key, { value, enumerable: true, configurable: true, writable: true })
  }

  function applyMerges(map, merges) {
    for (const { value, start } of merges) {
      for (const source of Array.isArray(value) ? value : [value]) {
        if (source === null || typeof source !== 'object' || Array.isArray(source)) {
          fail('"<<" can only merge objects', start)
        }
        for (const key of Object.keys(source)) {
          if (!Object.hasOwn(map, key)) setKey(map, key, source[key])
        }
      }
    }
    return map
  }

  // ---- Anchors, aliases and tags ----

  function properties() {
    let anchor, tag, crossed = false
    for (;;) {
      const c = src[pos]
      if (c === '&' && anchor === undefined) anchor = name()
      else if (c === '!' && tag === undefined) {
        const start = pos
        tag = name()
        if (!/^(!(str|int|float|bool|null|map|seq))?$/.test(tag)) {
          fail(`the tag !${tag} has no JSON equivalent`, start)
        }
      }
      else return { anchor, tag, crossed }
      if (skip()) crossed = true
    }
  }

  function alias() {
    const start = pos
    const id = name()
    if (!anchors.has(id)) fail(`nothing above is named &${id}. If *${id} is text, put it in quotes`, start)
    return anchors.get(id)
  }

  /** The name after a &, * or ! */
  function name() {
    const start = ++pos
    while (!isBreak(src[pos]) && !',[]{}'.includes(src[pos])) pos++
    return src.slice(start, pos)
  }

  function resolve(text, isPlain, tag) {
    if (tag === '' || tag === '!str' || (tag === undefined && !isPlain)) return text
    const value = parseScalar(text)
    // JSON.stringify would quietly turn these into null
    if (typeof value === 'number' && !Number.isFinite(value)) fail(`JSON can't hold the number ${text}`)
    if (tag === undefined) return value
    const matches = {
      '!int': Number.isInteger(value) || typeof value === 'bigint',
      '!float': isNumber(value),
      '!bool': typeof value === 'boolean',
      '!null': value === null,
    }[tag]
    if (!matches) fail(`this value doesn't match its tag !${tag}`)
    return value
  }

  function checkTag(value, tag) {
    if (tag && tag !== (Array.isArray(value) ? '!seq' : '!map')) fail(`this value doesn't match its tag !${tag}`)
    return value
  }

  // ---- Text ----

  /** The unquoted text from here to the end of the line or a comment. */
  function plainLine() {
    const line = src.slice(pos, lineEnd(pos))
    const comment = line.search(/[ \t]#/)
    const text = (comment === -1 ? line : line.slice(0, comment)).replace(/[ \t]+$/, '')
    return { text, hasComment: comment !== -1 }
  }

  function checkPlainStart() {
    if ('&*!|>@`%,[]{}"\''.includes(src[pos])) fail(`text starting with ${src[pos]} needs quotes around it`)
    if (src[pos] === '?' && isBreak(src[pos + 1])) fail('keys written with "? " aren\'t supported')
  }

  /** Unquoted text, which carries on over any deeper lines that follow. */
  function plainText(parent) {
    checkPlainStart()
    let { text, hasComment } = plainLine()
    pos += text.length
    while (!hasComment) {
      const end = pos
      const breaks = skipBreaks()
      if (!breaks || pos >= src.length || src[pos] === '#' || lineBefore().search(/[^ ]|$/) <= parent) {
        pos = end
        break
      }
      const next = plainLine()
      if (/:([ \t]|$)/.test(next.text)) failUnexpected()
      text += fold(breaks) + next.text
      hasComment = next.hasComment
      pos += next.text.length
    }
    return text
  }

  /** Move past line breaks and the space around them. Returns how many there were. */
  function skipBreaks() {
    let breaks = 0
    for (; isSpace(src[pos]) || src[pos] === '\n'; pos++) if (src[pos] === '\n') breaks++
    return breaks
  }

  // One line break joins lines with a space; blank lines in between are kept
  function fold(breaks) { return breaks === 1 ? ' ' : '\n'.repeat(breaks - 1) }

  function quoted() {
    const start = pos
    const quote = src[pos++]
    let text = ''
    let kept = 0   // text up to here is never trimmed, as it came from an escape
    for (;;) {
      const c = src[pos]
      if (c === undefined) fail(`this ${quote} is never closed`, start)
      if (c === quote) {
        pos++
        if (quote === '"' || src[pos] !== "'") return text
        text += "'"
        pos++
      } else if (c === '\n') {
        text = text.slice(0, kept) + text.slice(kept).replace(/[ \t]+$/, '') + fold(skipBreaks())
        kept = text.length
      } else if (c === '\\' && quote === '"') {
        text += escape()
        kept = text.length
      } else {
        text += c
        pos++
      }
    }
  }

  function escape() {
    const start = pos
    const c = src[pos + 1]
    pos += 2
    if (c === '\n') {   // joins the next line without a space
      return '\n'.repeat(skipBreaks())
    }
    const digits = { x: 2, u: 4, U: 8 }[c]
    if (digits) {
      const hex = src.slice(pos, pos + digits)
      const code = /^[\da-f]+$/i.test(hex) && hex.length === digits ? parseInt(hex, 16) : Infinity
      if (code > 0x10ffff) fail(`\\${c} needs ${digits} hex digits after it`, start)
      pos += digits
      return String.fromCodePoint(code)
    }
    if (c === undefined || !Object.hasOwn(ESCAPES, c)) {
      fail(`\\${c ?? ''} isn't an escape YAML knows. Write \\\\ for a backslash, or use single quotes`, start)
    }
    return ESCAPES[c]
  }

  /** Text after | (line breaks kept) or > (lines joined). */
  function blockText(parent) {
    const header = plainLine().text.match(/^([|>])(?:([+-])([1-9])?|([1-9])([+-])?)?$/)
    if (!header) fail(`text starting with ${src[pos]} needs quotes around it`)
    const isFolded = header[1] === '>'
    const chomp = header[2] ?? header[5]
    const digit = header[3] ?? header[4]
    pos = lineEnd(pos) + 1

    let indent = digit ? Math.max(parent, 0) + Number(digit) : null
    const lines = []
    let endsWithBreak = false
    while (pos < src.length) {
      const end = lineEnd(pos)
      const line = src.slice(pos, end)
      const spaces = line.search(/[^ ]|$/)
      const isBlank = spaces === line.length
      if (indent === null && !isBlank && spaces > parent) indent = spaces
      if (!isBlank && (indent === null || spaces < indent)) {
        if (line[spaces] === '\t') fail('use spaces, not tabs, to indent')
        break
      }
      lines.push(indent === null ? '' : line.slice(indent))
      endsWithBreak = end < src.length
      pos = end + 1
    }
    pos = Math.min(pos, src.length)

    let count = lines.length
    while (count > 0 && lines[count - 1] === '') count--
    const blanks = lines.length - count
    const body = isFolded ? foldLines(lines.slice(0, count)) : lines.slice(0, count).join('\n')
    if (chomp === '-') return body
    if (chomp === '+') return body + '\n'.repeat(blanks + (count > 0 ? 1 : 0) - (endsWithBreak ? 0 : 1))
    return body + (count > 0 && (endsWithBreak || blanks > 0) ? '\n' : '')
  }

  // Lines that are indented further keep the breaks around them
  function foldLines(lines) {
    let text = ''
    let breaks = 0
    let previous
    for (const line of lines) {
      if (line === '') { breaks++; continue }
      if (previous === undefined) text += '\n'.repeat(breaks)
      else if (isSpace(line[0]) || isSpace(previous[0])) text += '\n'.repeat(breaks + 1)
      else text += fold(breaks + 1)
      text += line
      previous = line
      breaks = 0
    }
    return text
  }

  // ---- Inline lists and objects ----

  /** Read a value inside [ ] or { }. `key` is its text, for use as a key. */
  function flowNode() {
    const start = pos
    const { anchor, tag } = properties()
    const c = src[pos]
    let value, key
    if (c === '[') value = checkTag(flowList(), tag)
    else if (c === '{') value = checkTag(flowMap(), tag)
    else if (c === '*') value = alias()
    else {
      const isPlain = c !== '"' && c !== "'"
      key = isPlain ? flowText() : quoted()
      value = resolve(key, isPlain, tag)
    }
    if (anchor !== undefined) anchors.set(anchor, value)
    return { value, key, start }
  }

  function flowList() {
    const start = pos++
    const list = []
    while (!flowEnd(']', start)) {
      const item = flowNode()
      skip()
      // [a: 1] is short for [{a: 1}]
      list.push(src[pos] === ':' ? applyFlowPairs([flowPair(item)]) : item.value)
      flowComma(']', start)
    }
    return list
  }

  function flowMap() {
    const start = pos++
    const pairs = []
    while (!flowEnd('}', start)) {
      const item = flowNode()
      skip()
      pairs.push(flowPair(item))
      flowComma('}', start)
    }
    return applyFlowPairs(pairs)
  }

  function flowPair({ key, start }) {
    if (key === undefined) fail('only text can be a key here', start)
    let value = null
    if (src[pos] === ':') {
      pos++
      skip()
      if (pos < src.length && !',]}'.includes(src[pos])) value = flowNode().value
    }
    return { key, value, start }
  }

  function applyFlowPairs(pairs) {
    const map = {}
    const merges = []
    for (const pair of pairs) {
      if (src.startsWith('<<', pair.start)) { merges.push(pair); continue }
      if (Object.hasOwn(map, pair.key)) fail(`the key "${pair.key}" appears twice`, pair.start)
      setKey(map, pair.key, pair.value)
    }
    return applyMerges(map, merges)
  }

  function flowEnd(close, start) {
    skip()
    if (pos >= src.length) fail(`this ${src[start]} is never closed`, start)
    if (src[pos] !== close) return false
    pos++
    return true
  }

  function flowComma(close, start) {
    skip()
    if (pos >= src.length) fail(`this ${src[start]} is never closed`, start)
    if (src[pos] === ',') pos++
    else if (src[pos] !== close) fail(`expected a comma or ${close} before: ${excerpt()}`)
  }

  function flowText() {
    checkPlainStart()
    if (isDash()) fail('a "- " list can\'t go inside [ ] or { }')
    let text = ''
    for (;;) {
      const start = pos
      while (pos < src.length && src[pos] !== '\n' && !',[]{}'.includes(src[pos]) && !flowColon() &&
        !(src[pos] === '#' && isBreak(src[pos - 1]))) pos++
      text += src.slice(start, pos).replace(/[ \t]+$/, '')
      if (src[pos] !== '\n') return text
      const breaks = skipBreaks()
      if (pos >= src.length || ',[]{}#'.includes(src[pos]) || flowColon()) return text
      text += fold(breaks)
    }
  }

  function flowColon() {
    return src[pos] === ':' && (isBreak(src[pos + 1]) || ',[]{}'.includes(src[pos + 1]))
  }
}

const ESCAPES = {
  0: '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b',
  ' ': ' ', '"': '"', '/': '/', '\\': '\\', N: '\x85', _: '\xa0', L: '\u2028', P: '\u2029',
}

/**
 * Find the one document in a YAML file, between its --- and ... markers.
 * @returns {{ src: string, firstLine: number }}
 */
function onlyDocument(text) {
  const documents = [{ lines: [], firstLine: 1 }]
  text.split('\n').forEach((line, i) => {
    const current = documents.at(-1)
    if (/^---(?=[ \t]|$)/.test(line)) documents.push({ lines: ['   ' + line.slice(3)], firstLine: i + 1 })
    else if (/^\.\.\.(?=[ \t]|$)/.test(line)) documents.push({ lines: ['   ' + line.slice(3)], firstLine: i + 1 })
    // %YAML and %TAG lines sit above the first ---
    else if (line[0] === '%' && current.lines.every(l => /^\s*(#|$)/.test(l))) current.lines.push('')
    else current.lines.push(line)
  })

  const used = documents.filter(doc => doc.lines.some(line => !/^[ \t]*(#|$)/.test(line)))
  if (used.length > 1) {
    throw new Error(`Line ${used[1].firstLine}: a second document starts here. Convert one document at a time`)
  }
  const doc = used[0] ?? documents[0]
  const isLast = doc === documents.at(-1)
  return { src: doc.lines.join('\n') + (isLast ? '' : '\n'), firstLine: doc.firstLine }
}

/**
 * Turn unquoted YAML text into a number, boolean or null, or leave it as text.
 * @param {string} text
 * @returns {string | number | bigint | boolean | null}
 */
export function parseScalar(text) {
  if (/^(~|null|Null|NULL)?$/.test(text)) return null
  if (/^(true|True|TRUE|yes|Yes|YES|on|On|ON)$/.test(text)) return true
  if (/^(false|False|FALSE|no|No|NO|off|Off|OFF)$/.test(text)) return false

  if (/^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(text)) return toNumber(text)
  if (/^0x[\da-fA-F]+$/.test(text) || /^0o[0-7]+$/.test(text)) return toNumber(text)
  if (/^\+?\.(inf|Inf|INF)$/.test(text)) return Infinity
  if (/^-\.(inf|Inf|INF)$/.test(text)) return -Infinity
  if (/^\.(nan|NaN|NAN)$/.test(text)) return NaN
  return text
}
