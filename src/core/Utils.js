/* ============================================
   Utils.js — Shared utility functions
   ============================================ */

/**
 * Copy text to clipboard, fallback to execCommand for older browsers.
 * @param {string} text
 * @returns {Promise<void>}
 */
export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      const el = document.createElement('textarea')
      el.value = text
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.focus()
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    showSuccess('Copied to clipboard')
  } catch {
    showError('Failed to copy — please select and copy manually')
  }
}

/**
 * Trigger a browser download for a text file.
 * @param {string} content
 * @param {string} filename
 * @param {string} [mimeType]
 */
export function downloadText(content, filename, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: mimeType + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }, 100)
  showSuccess(`Downloaded ${filename}`)
}

/**
 * Show an error toast.
 * @param {string} msg
 */
export function showError(msg) {
  showToast(msg, 'error')
}

/**
 * Show a success toast.
 * @param {string} msg
 */
export function showSuccess(msg) {
  showToast(msg, 'success')
}

/**
 * Show a toast notification.
 * @param {string} msg
 * @param {'success'|'error'|'info'|'warning'} type
 * @param {number} [duration]
 */
export function showToast(msg, type = 'info', duration = 3000) {
  let container = document.getElementById('toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'toast-container'
    container.setAttribute('role', 'status')
    document.body.appendChild(container)
  }

  const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '!' }
  const toast = document.createElement('div')
  toast.className = `toast toast-${type}`
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span>${escapeHtml(msg)}</span>`
  container.appendChild(toast)

  // Auto-dismiss
  const timer = setTimeout(() => dismiss(toast), duration)
  toast.addEventListener('click', () => {
    clearTimeout(timer)
    dismiss(toast)
  })
}

function dismiss(toast) {
  toast.classList.remove('toast-undo')
  toast.classList.add('leaving')
  toast.addEventListener('animationend', () => toast.remove(), { once: true })
}

const UNDO_TIME = 10000

/**
 * Offer to undo what just happened, by button or with Ctrl/Cmd+Z. The offer
 * ends after a while, or once the person edits something, as undoing would
 * then replace newer work.
 * @param {string} msg
 * @param {() => void} undo
 */
export function showUndo(msg, undo) {
  document.querySelector('.toast-undo')?.dispatchEvent(new Event('expire'))

  const toast = document.createElement('div')
  toast.className = 'toast toast-info toast-undo'
  toast.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" class="toast-action">Undo</button>`
  document.getElementById('toast-container').appendChild(toast)

  let timer
  const wait  = () => { clearTimeout(timer); timer = setTimeout(end, UNDO_TIME) }
  const pause = () => clearTimeout(timer)
  const onKey = (e) => {
    if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return
    e.preventDefault()
    accept()
  }

  function end() {
    clearTimeout(timer)
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('input', end)
    dismiss(toast)
  }
  function accept() {
    end()
    undo()
  }

  toast.querySelector('button').addEventListener('click', accept)
  toast.addEventListener('expire', end)
  // Don't take the button away while someone is on it
  toast.addEventListener('mouseenter', pause)
  toast.addEventListener('mouseleave', wait)
  toast.addEventListener('focusin', pause)
  toast.addEventListener('focusout', wait)
  document.addEventListener('keydown', onKey)
  document.addEventListener('input', end)
  wait()
}

/**
 * Format bytes into human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
}

/**
 * Count characters, lines, and byte size of a string.
 * @param {string} text
 * @returns {{ chars: number, lines: number, size: string }}
 */
export function countStats(text) {
  if (!text) return { chars: 0, lines: 0, size: '0 B' }
  const chars = text.length
  const lines = text.split('\n').length
  const bytes = new TextEncoder().encode(text).length
  return { chars, lines, size: formatBytes(bytes) }
}

/**
 * A count with its noun, such as "1 line" or "1,200 lines".
 * @param {number} count
 * @param {string} noun
 * @param {string} [many]
 */
export function plural(count, noun, many = noun + 's') {
  return `${count.toLocaleString()} ${count === 1 ? noun : many}`
}

/**
 * The counter shown under an editor.
 * @param {string} text
 */
export function statsHTML(text) {
  const { chars, lines, size } = countStats(text)
  if (!chars) return '<span>0 chars</span>'
  return `<span>${plural(chars, 'char')}</span><span>${plural(lines, 'line')}</span><span>${size}</span>`
}

/**
 * Safely escape HTML for insertion into innerHTML.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/**
 * Parse JSON safely, returning {data, error}.
 * @param {string} text
 * @returns {{ data: any, error: string|null }}
 */
export function safeParseJson(text) {
  try {
    return { data: JSON.parse(text), error: null }
  } catch (e) {
    return { data: null, error: e.message }
  }
}

/**
 * Pretty-print JSON with a given indent.
 * @param {any} data
 * @param {number|string} indent
 * @returns {string}
 */
export function prettyJson(data, indent = 2) {
  return JSON.stringify(data, null, indent)
}

/**
 * Find the first syntax error in a JSON text. Browsers word their parse errors
 * differently and often leave out the position, so this scans the text itself.
 * @param {string} text
 * @returns {{ pos: number, line: number, col: number, message: string }|null} null if no error was found
 */
export function locateJsonError(text) {
  const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  const stack = []   // closing brackets still to come
  let i = 0

  const fail = (message, pos = i) => {
    const before = text.slice(0, pos)
    return {
      pos,
      line: before.split('\n').length,
      col:  pos - before.lastIndexOf('\n'),
      message,
    }
  }
  const skipSpace = () => { while (i < text.length && ' \t\n\r'.includes(text[i])) i++ }
  const found = () => (i < text.length ? `found ${JSON.stringify(String.fromCodePoint(text.codePointAt(i)))}` : 'reached the end')

  // Moves past a string, or returns an error
  function string() {
    const start = i++
    while (i < text.length) {
      const c = text[i]
      if (c === '"') { i++; return null }
      if (c < ' ') return fail(c === '\n' || c === '\r' ? 'String is missing its closing quote' : 'Control characters must be escaped inside a string')
      if (c === '\\') {
        const isEscape = /["\\/bfnrt]/.test(text[i + 1] ?? '') || /^u[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 6))
        if (!isEscape) return fail('Invalid escape sequence')
        i++
      }
      i++
    }
    return fail('String is missing its closing quote', start)
  }

  // Moves past a key and its colon, or returns an error
  function key() {
    skipSpace()
    if (text[i] !== '"') return fail(`Expected a key in double quotes but ${found()}`)
    const error = string()
    if (error) return error
    skipSpace()
    if (text[i] !== ':') return fail(`Expected ":" after the key but ${found()}`)
    i++
    return null
  }

  while (true) {
    // A value
    skipSpace()
    const c = text[i]
    if (c === '{' || c === '[') {
      const close = c === '{' ? '}' : ']'
      i++
      skipSpace()
      if (text[i] !== close) {
        stack.push(close)
        const error = c === '{' ? key() : null
        if (error) return error
        continue
      }
      i++
    } else if (c === '"') {
      const error = string()
      if (error) return error
    } else {
      const word = ['true', 'false', 'null'].find(w => text.startsWith(w, i))
      NUMBER.lastIndex = i
      const length = word?.length ?? NUMBER.exec(text)?.[0].length
      if (!length) return fail(`Expected a value but ${found()}`)
      i += length
    }

    // Whatever may follow a value
    skipSpace()
    while (stack.length && text[i] === stack.at(-1)) { stack.pop(); i++; skipSpace() }
    if (!stack.length) return i < text.length ? fail(`Expected the end of the document but ${found()}`) : null
    if (text[i] !== ',') return fail(`Expected "," or "${stack.at(-1)}" but ${found()}`)
    i++
    const error = stack.at(-1) === '}' ? key() : null
    if (error) return error
  }
}

/**
 * Focus a textarea with the character at a position selected and in view.
 * @param {HTMLTextAreaElement} textarea
 * @param {number} pos
 */
export function goToPosition(textarea, pos) {
  const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight) || 20
  const line = textarea.value.slice(0, pos).split('\n').length
  textarea.focus()
  textarea.setSelectionRange(pos, Math.min(pos + 1, textarea.value.length))
  textarea.scrollTop = Math.max(0, line * lineHeight - textarea.clientHeight / 2)
}

const PREVIEW_CHARS = 200_000

/**
 * Show text in an output area, cut short when it is too long to lay out quickly.
 * @param {HTMLElement} output
 * @param {string} text
 * @returns {boolean} whether the text was cut short
 */
export function showPreview(output, text) {
  const cut = text.length > PREVIEW_CHARS
  output.className = 'output-area'
  output.textContent = cut
    ? `${text.slice(0, PREVIEW_CHARS)}\n\n… Preview cut short. Copy and Download include everything.`
    : text
  return cut
}
