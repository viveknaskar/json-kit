/* ============================================
   Json.js — Read and write JSON without rounding long whole numbers
   ============================================ */

// JavaScript numbers are only exact up to 9007199254740991, so JSON.parse turns
// 12345678901234567890 into 12345678901234567000. Whole numbers past that limit
// are kept as BigInt here; every other value is what JSON.parse would give.

/**
 * JSON.parse, with whole numbers too long for a JavaScript number as BigInt.
 * @param {string} text
 * @returns {any}
 */
export function parseJson(text) {
  const data = JSON.parse(text)   // also reports any syntax error
  if (!/\d{16}/.test(text)) return data

  // Swap each long number for a marked string, then turn those into BigInt
  const mark = newMark()
  const token = /"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
  let marked = ''
  let copied = 0
  for (let match; (match = token.exec(text));) {
    if (match[0] === '"') {
      token.lastIndex = endOfString(text, match.index)
    } else if (typeof toNumber(match[0]) === 'bigint') {
      marked += `${text.slice(copied, match.index)}"${mark}${match[0]}"`
      copied = token.lastIndex
    }
  }
  if (!copied) return data
  return JSON.parse(marked + text.slice(copied), (_, value) =>
    typeof value === 'string' && value.startsWith(mark) ? BigInt(value.slice(mark.length)) : value)
}

/**
 * JSON.stringify for values from parseJson, writing BigInt as a plain number.
 * @param {any} data
 * @param {number|string} [indent]
 * @returns {string}
 */
export function stringifyJson(data, indent) {
  try {
    return JSON.stringify(data, null, indent)
  } catch (e) {
    if (!(e instanceof TypeError)) throw e   // a TypeError is how JSON.stringify refuses BigInt
    const mark = newMark()
    return JSON.stringify(data, (_, value) => (typeof value === 'bigint' ? mark + value : value), indent)
      .replace(new RegExp(`"${mark}(-?\\d+)"`, 'g'), '$1')
  }
}

/**
 * Turn the text of a number into a number, or a BigInt if it would be rounded.
 * @param {string} text
 * @returns {number|bigint} NaN if it isn't a number
 */
export function toNumber(text) {
  const number = Number(text)
  const isRounded = Number.isInteger(number) ? !Number.isSafeInteger(number) : Math.abs(number) === Infinity
  return isRounded && /^\s*([-+]?\d+|0x[\da-f]+|0o[0-7]+)\s*$/i.test(text) ? BigInt(text) : number
}

/**
 * Read a CSV cell or XML text as a number, if writing it as one loses nothing.
 * ZIP codes (02134), phone numbers (+1555) and codes like 0x10 stay as text.
 * @param {string} text
 * @returns {string|number|bigint}
 */
export function numberOrText(text) {
  if (!/^\s*-?(0|[1-9]\d*)?(\.\d+)?([eE][-+]?\d+)?\s*$/.test(text) || !/^\s*-?\.?\d/.test(text)) return text
  const number = toNumber(text)
  return typeof number === 'bigint' || Number.isFinite(number) ? number : text
}

/** @param {any} value */
export function isNumber(value) {
  return typeof value === 'number' || typeof value === 'bigint'
}

// Random, so it can't match anything in the document
function newMark() {
  return `long${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}:`
}

/** The position after the string that opens at `start`, in valid JSON. */
function endOfString(text, start) {
  for (let end = text.indexOf('"', start + 1); ; end = text.indexOf('"', end + 1)) {
    let slashes = 0
    while (text[end - 1 - slashes] === '\\') slashes++
    if (slashes % 2 === 0) return end + 1
  }
}
