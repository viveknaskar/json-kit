import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { repairJson } from '../../src/tools/RepairJson.js'
import { countStats, formatBytes, escapeHtml, safeParseJson, prettyJson, locateJsonError, showUndo } from '../../src/core/Utils.js'
import { sortKeys } from '../../src/tools/SortKeys.js'
import { flattenJson } from '../../src/tools/FlattenJson.js'
import { unflattenJson } from '../../src/tools/UnflattenJson.js'
import { jsonToCsv } from '../../src/tools/JsonToCsv.js'
import { csvToJson } from '../../src/tools/CsvToJson.js'
import { computeDiff } from '../../src/tools/JsonDiff.js'
import { validate } from '../../src/tools/JsonSchema.js'
import { queryJson } from '../../src/tools/JsonQuery.js'
import { parseScalar, parseYaml } from '../../src/tools/YamlToJson.js'
import { jsonToYaml } from '../../src/tools/JsonToYaml.js'
import { escapeJson, unescapeJson } from '../../src/tools/EscapeJson.js'
import { deepMerge } from '../../src/tools/JsonMerge.js'
import { jsonToXml } from '../../src/tools/JsonToXml.js'
import { xmlToJson } from '../../src/tools/XmlToJson.js'
import { jsonToTypeScript } from '../../src/tools/JsonToTypeScript.js'
import { jsonToMarkdownTable } from '../../src/tools/JsonToMarkdownTable.js'
import { encodeBase64, decodeBase64 } from '../../src/tools/Base64Json.js'
import { removeNulls } from '../../src/tools/RemoveNulls.js'
import { pickKeys, omitKeys } from '../../src/tools/PickOmitKeys.js'
import { generateValue, generateRows, fieldsToSchema, rowsToTypeScript, FIELD_TYPES } from '../../src/tools/MockJson.js'
import { decodeJwt } from '../../src/tools/JwtDecode.js'
import { signJwt } from '../../src/tools/JwtEncode.js'
import { generateSchema } from '../../src/tools/JsonSchemaGenerator.js'
import { jsonToSql } from '../../src/tools/JsonToSql.js'
import { formatPath, findMatches } from '../../src/tools/JsonViewer.js'
import { parseDocument, jsonStats, findTable, flattenRow, toJsonLines } from '../../src/tools/JsonStudio.js'
import { initUndoClear } from '../../src/core/UndoClear.js'
import { plural, statsHTML } from '../../src/core/Utils.js'
import { parseJson, stringifyJson, toNumber, isNumber, numberOrText } from '../../src/core/Json.js'
import { icon } from '../../src/core/Icons.js'
import { SAMPLE } from '../../src/core/HeroDemo.js'
import { matchTools } from '../../src/core/ToolSearch.js'
import { tools } from '../../src/core/App.js'

/* ===========================
   countStats
   =========================== */
describe('countStats', () => {
  it('returns zeros for empty string', () => {
    const s = countStats('')
    expect(s.chars).toBe(0)
    expect(s.lines).toBe(0)
    expect(s.size).toBe('0 B')
  })

  it('counts characters correctly', () => {
    const s = countStats('hello')
    expect(s.chars).toBe(5)
  })

  it('counts lines correctly', () => {
    const s = countStats('a\nb\nc')
    expect(s.lines).toBe(3)
  })

  it('reports byte size', () => {
    const s = countStats('hello')
    expect(s.size).toBe('5 B')
  })

  it('handles multi-line JSON', () => {
    const json = '{\n  "a": 1\n}'
    const s = countStats(json)
    expect(s.lines).toBe(3)
    expect(s.chars).toBe(json.length)
  })

  it('returns zeros for null/undefined', () => {
    expect(countStats(null).chars).toBe(0)
    expect(countStats(undefined).chars).toBe(0)
  })

  it('counts multi-byte characters by byte size', () => {
    const s = countStats('é') // 2 UTF-8 bytes
    expect(s.chars).toBe(1)
    expect(s.size).toBe('2 B')
  })
})

/* ===========================
   formatBytes
   =========================== */
describe('formatBytes', () => {
  it('formats 0 bytes', () => {
    expect(formatBytes(0)).toBe('0 B')
  })

  it('formats bytes < 1024', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1023)).toBe('1023 B')
  })

  it('formats kilobytes', () => {
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(1536)).toBe('1.5 KB')
  })

  it('formats megabytes', () => {
    expect(formatBytes(1024 * 1024)).toBe('1.00 MB')
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.50 MB')
  })

  it('formats gigabytes', () => {
    expect(formatBytes(1024 ** 3)).toBe('1.00 GB')
  })
})

/* ===========================
   escapeHtml
   =========================== */
describe('escapeHtml', () => {
  it('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b')
  })

  it('escapes less-than', () => {
    expect(escapeHtml('<div>')).toBe('&lt;div&gt;')
  })

  it('escapes double quotes', () => {
    expect(escapeHtml('"hello"')).toBe('&quot;hello&quot;')
  })

  it('escapes single quotes', () => {
    expect(escapeHtml("it's")).toBe('it&#039;s')
  })

  it('escapes all special chars together', () => {
    expect(escapeHtml('<script>alert("xss&\'s")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&amp;&#039;s&quot;)&lt;/script&gt;'
    )
  })

  it('coerces non-strings', () => {
    expect(escapeHtml(42)).toBe('42')
    expect(escapeHtml(null)).toBe('null')
  })

  it('returns plain strings unchanged', () => {
    expect(escapeHtml('hello world')).toBe('hello world')
  })
})

/* ===========================
   safeParseJson
   =========================== */
describe('safeParseJson', () => {
  it('parses valid JSON object', () => {
    const { data, error } = safeParseJson('{"a":1}')
    expect(data).toEqual({ a: 1 })
    expect(error).toBeNull()
  })

  it('parses valid JSON array', () => {
    const { data, error } = safeParseJson('[1,2,3]')
    expect(data).toEqual([1, 2, 3])
    expect(error).toBeNull()
  })

  it('returns error for invalid JSON', () => {
    const { data, error } = safeParseJson('{bad}')
    expect(data).toBeNull()
    expect(error).toBeTruthy()
    expect(typeof error).toBe('string')
  })

  it('parses JSON primitives', () => {
    expect(safeParseJson('42').data).toBe(42)
    expect(safeParseJson('"hello"').data).toBe('hello')
    expect(safeParseJson('true').data).toBe(true)
    expect(safeParseJson('null').data).toBeNull()
  })
})

/* ===========================
   prettyJson
   =========================== */
describe('prettyJson', () => {
  it('pretty-prints with default 2-space indent', () => {
    const result = prettyJson({ a: 1 })
    expect(result).toBe('{\n  "a": 1\n}')
  })

  it('pretty-prints with custom indent', () => {
    const result = prettyJson({ a: 1 }, 4)
    expect(result).toBe('{\n    "a": 1\n}')
  })

  it('pretty-prints with tab indent', () => {
    const result = prettyJson({ a: 1 }, '\t')
    expect(result).toBe('{\n\t"a": 1\n}')
  })

  it('handles arrays', () => {
    expect(prettyJson([1, 2])).toBe('[\n  1,\n  2\n]')
  })

  it('handles primitives', () => {
    expect(prettyJson(42)).toBe('42')
    expect(prettyJson(null)).toBe('null')
  })
})

/* ===========================
   locateJsonError
   =========================== */
describe('locateJsonError', () => {
  it.each([
    ['trailing comma in an object', '{\n  "a": 1,\n}', 3, 1],
    ['trailing comma in an array', '[1, 2, ]', 1, 8],
    ['missing comma', '{"a": 1 "b": 2}', 1, 9],
    ['unquoted key', '{a: 1}', 1, 2],
    ['single quotes', "['a']", 1, 2],
    ['missing colon', '{"a" 1}', 1, 6],
    ['unclosed array', '[1', 1, 3],
    ['wrong bracket', '[1}', 1, 3],
    ['unclosed string', '"abc', 1, 1],
    ['newline inside a string', '["ab\ncd"]', 1, 5],
    ['bad escape', '"a\\x"', 1, 3],
    ['leading zero', '[01]', 1, 3],
    ['text after the document', '{} x', 1, 4],
    ['empty input', '', 1, 1],
  ])('finds %s', (_, text, line, col) => {
    expect(() => JSON.parse(text)).toThrow()
    expect(locateJsonError(text)).toMatchObject({ line, col })
  })

  it.each(['{}', '[]', ' [1, -0.5e+3, "a\\u00e9\\n", true, null, {"a": {"b": [[]]}}] ', '"x"', '0'])(
    'finds nothing wrong with %s', (text) => {
      expect(() => JSON.parse(text)).not.toThrow()
      expect(locateJsonError(text)).toBeNull()
    })

  it('agrees with JSON.parse on every one-character deletion', () => {
    const text = '{"a":[1,-2.5e3,"x\\n\\u0041"],"b":{"c":null,"d":true},"e":[]}'
    for (let i = 0; i < text.length; i++) {
      const broken = text.slice(0, i) + text.slice(i + 1)
      let valid = true
      try { JSON.parse(broken) } catch { valid = false }
      expect(locateJsonError(broken) === null, broken).toBe(valid)
    }
  })

  it('copes with very deep nesting', () => {
    expect(locateJsonError('['.repeat(100000))).toMatchObject({ pos: 100000 })
  })
})

/* ===========================
   sortKeys
   =========================== */
describe('sortKeys', () => {
  it('sorts top-level keys', () => {
    const result = sortKeys({ z: 1, a: 2, m: 3 })
    expect(Object.keys(result)).toEqual(['a', 'm', 'z'])
  })

  it('sorts nested keys recursively', () => {
    const result = sortKeys({ b: { z: 1, a: 2 }, a: 3 })
    expect(Object.keys(result)).toEqual(['a', 'b'])
    expect(Object.keys(result.b)).toEqual(['a', 'z'])
  })

  it('handles arrays', () => {
    const result = sortKeys([{ z: 1, a: 2 }, { y: 3, b: 4 }])
    expect(Array.isArray(result)).toBe(true)
    expect(Object.keys(result[0])).toEqual(['a', 'z'])
    expect(Object.keys(result[1])).toEqual(['b', 'y'])
  })

  it('handles primitives', () => {
    expect(sortKeys(42)).toBe(42)
    expect(sortKeys('hello')).toBe('hello')
    expect(sortKeys(null)).toBeNull()
  })

  it('handles empty object', () => {
    expect(sortKeys({})).toEqual({})
  })

  it('handles deeply nested structures', () => {
    const result = sortKeys({ c: { z: { b: 1, a: 2 } }, a: 1 })
    expect(Object.keys(result)).toEqual(['a', 'c'])
    expect(Object.keys(result.c.z)).toEqual(['a', 'b'])
  })

  it('does not mutate the original object', () => {
    const original = { z: 1, a: 2 }
    sortKeys(original)
    expect(Object.keys(original)).toEqual(['z', 'a'])
  })
})

/* ===========================
   flattenJson
   =========================== */
describe('flattenJson', () => {
  it('flattens one level', () => {
    const result = flattenJson({ a: { b: 1 } })
    expect(result).toEqual({ 'a.b': 1 })
  })

  it('flattens deeply nested objects', () => {
    const result = flattenJson({ a: { b: { c: 42 } } })
    expect(result['a.b.c']).toBe(42)
  })

  it('flattens arrays with bracket notation', () => {
    const result = flattenJson({ items: [10, 20, 30] })
    expect(result['items[0]']).toBe(10)
    expect(result['items[1]']).toBe(20)
    expect(result['items[2]']).toBe(30)
  })

  it('uses custom separator', () => {
    const result = flattenJson({ a: { b: 1 } }, '/')
    expect(result['a/b']).toBe(1)
  })

  it('preserves leaf primitives', () => {
    const result = flattenJson({ x: true, y: null, z: 'str' })
    expect(result).toEqual({ x: true, y: null, z: 'str' })
  })

  it('handles empty object leaves', () => {
    const result = flattenJson({ a: {} })
    expect(result['a']).toEqual({})
  })

  it('handles empty array leaves', () => {
    const result = flattenJson({ a: [] })
    expect(result['a']).toEqual([])
  })

  it('handles top-level array', () => {
    const result = flattenJson([1, 2, 3])
    expect(result['[0]']).toBe(1)
    expect(result['[1]']).toBe(2)
    expect(result['[2]']).toBe(3)
  })

  it('flattens nested arrays', () => {
    const result = flattenJson({ a: [{ b: 1 }, { b: 2 }] })
    expect(result['a[0].b']).toBe(1)
    expect(result['a[1].b']).toBe(2)
  })

  it('handles mixed separators in key names', () => {
    const result = flattenJson({ a: { b: { c: 1 } } }, '_')
    expect(result['a_b_c']).toBe(1)
  })
})

/* ===========================
   unflattenJson
   =========================== */
describe('unflattenJson', () => {
  it('restores nested objects', () => {
    const result = unflattenJson({ 'a.b.c': 42 })
    expect(result.a.b.c).toBe(42)
  })

  it('restores arrays from bracket notation', () => {
    const result = unflattenJson({ 'items[0]': 10, 'items[1]': 20 })
    expect(Array.isArray(result.items)).toBe(true)
    expect(result.items[0]).toBe(10)
    expect(result.items[1]).toBe(20)
  })

  it('handles mixed paths', () => {
    const result = unflattenJson({ 'a.b': 1, 'a.c': 2 })
    expect(result.a).toEqual({ b: 1, c: 2 })
  })

  it('round-trips with flattenJson', () => {
    const original = { user: { name: 'Alice', age: 30 } }
    const flat     = flattenJson(original)
    const restored = unflattenJson(flat)
    expect(restored).toEqual(original)
  })

  it('round-trips objects with arrays', () => {
    const original = { tags: ['a', 'b', 'c'] }
    const flat = flattenJson(original)
    const restored = unflattenJson(flat)
    expect(restored).toEqual(original)
  })

  it('handles custom separator', () => {
    const result = unflattenJson({ 'a/b': 1 }, '/')
    expect(result.a.b).toBe(1)
  })

  it('handles deeply nested bracket + dot mixed paths', () => {
    const result = unflattenJson({ 'a[0].b': 42 })
    expect(Array.isArray(result.a)).toBe(true)
    expect(result.a[0].b).toBe(42)
  })
})

/* ===========================
   jsonToCsv
   =========================== */
describe('jsonToCsv', () => {
  it('converts simple array', () => {
    const csv = jsonToCsv([{ a: 1, b: 2 }])
    expect(csv).toContain('a,b')
    expect(csv).toContain('1,2')
  })

  it('collects all unique keys across rows', () => {
    const csv = jsonToCsv([{ a: 1 }, { b: 2 }])
    const header = csv.split('\r\n')[0]
    expect(header).toContain('a')
    expect(header).toContain('b')
  })

  it('produces sorted headers regardless of row order', () => {
    const csv1 = jsonToCsv([{ z: 1, a: 2 }])
    const csv2 = jsonToCsv([{ a: 2, z: 1 }])
    const header1 = csv1.split('\r\n')[0]
    const header2 = csv2.split('\r\n')[0]
    expect(header1).toBe('a,z')
    expect(header2).toBe('a,z')
  })

  it('header order is deterministic across multi-row input', () => {
    const csv = jsonToCsv([{ b: 1, a: 2 }, { c: 3, a: 4 }])
    const header = csv.split('\r\n')[0]
    expect(header).toBe('a,b,c')
  })

  it('quotes cells containing commas', () => {
    const csv = jsonToCsv([{ name: 'Smith, John' }])
    expect(csv).toContain('"Smith, John"')
  })

  it('quotes cells containing double quotes', () => {
    const csv = jsonToCsv([{ note: 'say "hi"' }])
    expect(csv).toContain('"say ""hi"""')
  })

  it('handles empty array gracefully', () => {
    const csv = jsonToCsv([])
    expect(typeof csv).toBe('string')
  })

  it('fills missing fields with empty string', () => {
    const csv = jsonToCsv([{ a: 1 }, { a: 2, b: 3 }])
    const rows = csv.split('\r\n')
    // Row 1 has no 'b' field — should be empty
    expect(rows[1]).toBe('1,')
  })

  it('serializes null as empty string', () => {
    const csv = jsonToCsv([{ a: null }])
    const rows = csv.split('\r\n')
    expect(rows[1]).toBe('')
  })
})

/* ===========================
   csvToJson
   =========================== */
describe('csvToJson', () => {
  it('converts simple CSV', () => {
    const result = csvToJson('name,age\nAlice,30\nBob,25')
    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('Alice')
    expect(result[0].age).toBe(30)
  })

  it('coerces numeric values', () => {
    const result = csvToJson('x\n42')
    expect(result[0].x).toBe(42)
  })

  it('coerces boolean values', () => {
    const result = csvToJson('flag\ntrue')
    expect(result[0].flag).toBe(true)
  })

  it('handles quoted fields with commas', () => {
    const result = csvToJson('name\n"Smith, John"')
    expect(result[0].name).toBe('Smith, John')
  })

  it('handles CRLF line endings', () => {
    const result = csvToJson('a,b\r\n1,2\r\n3,4')
    expect(result).toHaveLength(2)
  })

  it('handles false boolean value', () => {
    const result = csvToJson('flag\nfalse')
    expect(result[0].flag).toBe(false)
  })

  it('preserves string values that are not coercible', () => {
    const result = csvToJson('name\nhello world')
    expect(result[0].name).toBe('hello world')
  })

  it('handles empty fields as empty string or null', () => {
    const result = csvToJson('a,b\n1,')
    expect(result[0].a).toBe(1)
    // Empty field should be either empty string or null-like
    expect(result[0].b == null || result[0].b === '').toBe(true)
  })

  it('handles multiple rows correctly', () => {
    const result = csvToJson('x,y\n1,2\n3,4\n5,6')
    expect(result).toHaveLength(3)
    expect(result[2].x).toBe(5)
    expect(result[2].y).toBe(6)
  })
})

/* ===========================
   computeDiff
   =========================== */
describe('computeDiff', () => {
  it('returns empty for identical objects', () => {
    const diffs = []
    computeDiff({ a: 1 }, { a: 1 }, '', diffs)
    expect(diffs).toHaveLength(0)
  })

  it('detects added keys', () => {
    const diffs = []
    computeDiff({}, { a: 1 }, '', diffs)
    expect(diffs.some(d => d.type === 'added' && d.path === 'a')).toBe(true)
  })

  it('detects removed keys', () => {
    const diffs = []
    computeDiff({ a: 1 }, {}, '', diffs)
    expect(diffs.some(d => d.type === 'removed' && d.path === 'a')).toBe(true)
  })

  it('detects changed values', () => {
    const diffs = []
    computeDiff({ a: 1 }, { a: 2 }, '', diffs)
    expect(diffs.some(d => d.type === 'changed' && d.path === 'a')).toBe(true)
  })

  it('detects nested changes', () => {
    const diffs = []
    computeDiff({ a: { b: 1 } }, { a: { b: 2 } }, '', diffs)
    expect(diffs.some(d => d.path === 'a.b')).toBe(true)
  })

  it('handles array additions', () => {
    const diffs = []
    computeDiff([1], [1, 2], '', diffs)
    expect(diffs.some(d => d.type === 'added' && d.path === '[1]')).toBe(true)
  })

  it('handles array removals', () => {
    const diffs = []
    computeDiff([1, 2], [1], '', diffs)
    expect(diffs.some(d => d.type === 'removed' && d.path === '[1]')).toBe(true)
  })

  it('detects type changes', () => {
    const diffs = []
    computeDiff({ a: 1 }, { a: '1' }, '', diffs)
    expect(diffs.some(d => d.type === 'changed' && d.path === 'a')).toBe(true)
  })

  it('treats object vs array as changed', () => {
    const diffs = []
    computeDiff({ a: {} }, { a: [] }, '', diffs)
    expect(diffs.some(d => d.type === 'changed' && d.path === 'a')).toBe(true)
  })

  it('returns empty for identical arrays', () => {
    const diffs = []
    computeDiff([1, 2, 3], [1, 2, 3], '', diffs)
    expect(diffs).toHaveLength(0)
  })

  it('includes original values in diff entries', () => {
    const diffs = []
    computeDiff({ x: 10 }, { x: 20 }, '', diffs)
    const entry = diffs.find(d => d.path === 'x')
    expect(entry.a).toBe(10)
    expect(entry.b).toBe(20)
  })
})

/* ===========================
   validate (JSON Schema)
   =========================== */
describe('validate', () => {
  // --- type ---
  it('validates matching type', () => {
    expect(validate('hello', { type: 'string' })).toHaveLength(0)
  })

  it('rejects mismatched type', () => {
    expect(validate(42, { type: 'string' }).length).toBeGreaterThan(0)
  })

  it('accepts integer as number type', () => {
    expect(validate(1, { type: 'number' })).toHaveLength(0)
  })

  it('validates union types', () => {
    expect(validate(null, { type: ['string', 'null'] })).toHaveLength(0)
    expect(validate('hi', { type: ['string', 'null'] })).toHaveLength(0)
    expect(validate(42, { type: ['string', 'null'] }).length).toBeGreaterThan(0)
  })

  // --- required / properties ---
  it('validates required properties', () => {
    const schema = { type: 'object', required: ['name'] }
    expect(validate({}, schema)).toHaveLength(1)
    expect(validate({ name: 'Alice' }, schema)).toHaveLength(0)
  })

  it('validates nested properties', () => {
    const schema = {
      type: 'object',
      properties: { age: { type: 'number', minimum: 0 } }
    }
    expect(validate({ age: -1 }, schema).length).toBeGreaterThan(0)
    expect(validate({ age: 25 }, schema)).toHaveLength(0)
  })

  // --- string constraints ---
  it('validates minLength/maxLength', () => {
    const schema = { type: 'string', minLength: 3, maxLength: 5 }
    expect(validate('ab', schema).length).toBeGreaterThan(0)
    expect(validate('abc', schema)).toHaveLength(0)
    expect(validate('abcdef', schema).length).toBeGreaterThan(0)
  })

  it('validates pattern', () => {
    const schema = { type: 'string', pattern: '^[a-z]+$' }
    expect(validate('abc', schema)).toHaveLength(0)
    expect(validate('ABC', schema).length).toBeGreaterThan(0)
  })

  it('reports invalid regex pattern without throwing', () => {
    const errors = validate('hello', { type: 'string', pattern: '[invalid(' })
    expect(errors.length).toBeGreaterThan(0)
    expect(errors[0].message).toMatch(/invalid regex pattern/i)
  })

  // --- number constraints ---
  it('validates minimum/maximum', () => {
    const schema = { type: 'number', minimum: 0, maximum: 100 }
    expect(validate(-1, schema).length).toBeGreaterThan(0)
    expect(validate(50, schema)).toHaveLength(0)
    expect(validate(101, schema).length).toBeGreaterThan(0)
  })

  it('validates exclusiveMinimum (draft-07 number form)', () => {
    const schema = { type: 'number', exclusiveMinimum: 0 }
    expect(validate(0, schema).length).toBeGreaterThan(0)
    expect(validate(0.1, schema)).toHaveLength(0)
  })

  it('validates exclusiveMaximum (draft-07 number form)', () => {
    const schema = { type: 'number', exclusiveMaximum: 10 }
    expect(validate(10, schema).length).toBeGreaterThan(0)
    expect(validate(9.9, schema)).toHaveLength(0)
  })

  it('validates multipleOf', () => {
    const schema = { type: 'number', multipleOf: 3 }
    expect(validate(9, schema)).toHaveLength(0)
    expect(validate(10, schema).length).toBeGreaterThan(0)
  })

  // --- enum / const ---
  it('validates enum', () => {
    const schema = { enum: ['a', 'b', 'c'] }
    expect(validate('a', schema)).toHaveLength(0)
    expect(validate('d', schema).length).toBeGreaterThan(0)
  })

  it('validates const', () => {
    expect(validate(42, { const: 42 })).toHaveLength(0)
    expect(validate(43, { const: 42 }).length).toBeGreaterThan(0)
    expect(validate({ a: 1 }, { const: { a: 1 } })).toHaveLength(0)
  })

  // --- array constraints ---
  it('validates array items', () => {
    const schema = { type: 'array', items: { type: 'number' } }
    expect(validate([1, 2, 3], schema)).toHaveLength(0)
    expect(validate([1, 'x', 3], schema).length).toBeGreaterThan(0)
  })

  it('validates minItems/maxItems', () => {
    const schema = { type: 'array', minItems: 2, maxItems: 4 }
    expect(validate([1], schema).length).toBeGreaterThan(0)
    expect(validate([1, 2], schema)).toHaveLength(0)
    expect(validate([1, 2, 3, 4, 5], schema).length).toBeGreaterThan(0)
  })

  it('validates uniqueItems', () => {
    const schema = { type: 'array', uniqueItems: true }
    expect(validate([1, 2, 3], schema)).toHaveLength(0)
    expect(validate([1, 2, 1], schema).length).toBeGreaterThan(0)
  })

  it('validates contains', () => {
    const schema = { type: 'array', contains: { type: 'string' } }
    expect(validate([1, 'hello', 2], schema)).toHaveLength(0)
    expect(validate([1, 2, 3], schema).length).toBeGreaterThan(0)
  })

  it('validates tuple items', () => {
    const schema = { type: 'array', items: [{ type: 'number' }, { type: 'string' }] }
    expect(validate([1, 'hello'], schema)).toHaveLength(0)
    expect(validate(['hello', 1], schema).length).toBeGreaterThan(0)
  })

  // --- object constraints ---
  it('validates minProperties/maxProperties', () => {
    const schema = { type: 'object', minProperties: 2, maxProperties: 3 }
    expect(validate({ a: 1 }, schema).length).toBeGreaterThan(0)
    expect(validate({ a: 1, b: 2 }, schema)).toHaveLength(0)
    expect(validate({ a: 1, b: 2, c: 3, d: 4 }, schema).length).toBeGreaterThan(0)
  })

  it('validates additionalProperties: false', () => {
    const schema = { type: 'object', properties: { a: {} }, additionalProperties: false }
    expect(validate({ a: 1 }, schema)).toHaveLength(0)
    expect(validate({ a: 1, b: 2 }, schema).length).toBeGreaterThan(0)
  })

  it('validates additionalProperties as schema', () => {
    const schema = { type: 'object', properties: { a: {} }, additionalProperties: { type: 'number' } }
    expect(validate({ a: 1, b: 2 }, schema)).toHaveLength(0)
    expect(validate({ a: 1, b: 'x' }, schema).length).toBeGreaterThan(0)
  })

  it('validates patternProperties', () => {
    const schema = { type: 'object', patternProperties: { '^s_': { type: 'string' } } }
    expect(validate({ s_name: 'Alice' }, schema)).toHaveLength(0)
    expect(validate({ s_name: 42 }, schema).length).toBeGreaterThan(0)
  })

  // --- composition ---
  it('validates allOf', () => {
    const schema = { allOf: [{ type: 'number' }, { minimum: 0 }] }
    expect(validate(5, schema)).toHaveLength(0)
    expect(validate(-1, schema).length).toBeGreaterThan(0)
    expect(validate('x', schema).length).toBeGreaterThan(0)
  })

  it('validates anyOf', () => {
    const schema = { anyOf: [{ type: 'string' }, { type: 'number' }] }
    expect(validate('hello', schema)).toHaveLength(0)
    expect(validate(42, schema)).toHaveLength(0)
    expect(validate(true, schema).length).toBeGreaterThan(0)
  })

  it('validates oneOf — exactly one match required', () => {
    const schema = { oneOf: [{ type: 'string' }, { type: 'number' }] }
    expect(validate('hello', schema)).toHaveLength(0) // matches string only
    expect(validate(42, schema)).toHaveLength(0)      // matches number only
    expect(validate(true, schema).length).toBeGreaterThan(0) // matches neither
  })

  it('validates oneOf — fails when more than one schema matches', () => {
    // 5 satisfies both minimum:0 and maximum:10 → two matches → oneOf fails
    const schema = { oneOf: [{ minimum: 0 }, { maximum: 10 }] }
    expect(validate(5, schema).length).toBeGreaterThan(0)
    expect(validate(-1, schema)).toHaveLength(0)  // only maximum:10 matches
    expect(validate(20, schema)).toHaveLength(0)  // only minimum:0 matches
  })

  it('validates not', () => {
    const schema = { not: { type: 'string' } }
    expect(validate(42, schema)).toHaveLength(0)
    expect(validate('hello', schema).length).toBeGreaterThan(0)
  })

  it('validates if/then', () => {
    const schema = {
      if: { type: 'number' },
      then: { minimum: 0 }
    }
    expect(validate(5, schema)).toHaveLength(0)
    expect(validate(-1, schema).length).toBeGreaterThan(0)
    expect(validate('hello', schema)).toHaveLength(0) // if fails → no then check
  })

  it('validates if/else', () => {
    const schema = {
      if: { type: 'number' },
      else: { minLength: 3 }
    }
    expect(validate(42, schema)).toHaveLength(0) // if passes → no else check
    expect(validate('hi', schema).length).toBeGreaterThan(0) // if fails → else requires minLength 3
    expect(validate('hello', schema)).toHaveLength(0) // if fails → else passes
  })

  it('returns no errors for schema: true', () => {
    expect(validate('anything', true)).toHaveLength(0)
  })

  it('returns error for schema: false', () => {
    expect(validate('anything', false).length).toBeGreaterThan(0)
  })
})

/* ===========================
   queryJson
   =========================== */
describe('queryJson', () => {
  const data = {
    users: [
      { id: 1, name: 'Alice', address: { city: 'NYC' } },
      { id: 2, name: 'Bob',   address: { city: 'LA'  } },
    ],
    meta: { total: 2 }
  }

  it('returns root for empty path', () => {
    expect(queryJson(data, '')).toBe(data)
  })

  it('returns root for "." path', () => {
    expect(queryJson(data, '.')).toBe(data)
  })

  it('returns root for "$" path', () => {
    expect(queryJson(data, '$')).toBe(data)
  })

  it('returns root for "$." prefix', () => {
    expect(queryJson(data, '$.meta')).toEqual({ total: 2 })
  })

  it('accesses top-level key', () => {
    expect(queryJson(data, 'meta')).toEqual({ total: 2 })
  })

  it('accesses nested key', () => {
    expect(queryJson(data, 'meta.total')).toBe(2)
  })

  it('accesses array index', () => {
    expect(queryJson(data, 'users[0].name')).toBe('Alice')
    expect(queryJson(data, 'users[1].name')).toBe('Bob')
  })

  it('wildcard returns all elements', () => {
    const result = queryJson(data, 'users[*]')
    expect(Array.isArray(result)).toBe(true)
    expect(result).toHaveLength(2)
  })

  it('wildcard with property extracts field from each', () => {
    const result = queryJson(data, 'users[*].name')
    expect(result).toEqual(['Alice', 'Bob'])
  })

  it('accesses deeply nested value', () => {
    expect(queryJson(data, 'users[0].address.city')).toBe('NYC')
  })

  it('throws on missing key', () => {
    expect(() => queryJson(data, 'users[0].missing')).toThrow()
  })

  it('throws on out-of-bounds index', () => {
    expect(() => queryJson(data, 'users[99]')).toThrow()
  })

  it('throws when accessing key on non-object', () => {
    expect(() => queryJson(data, 'meta.total.nope')).toThrow()
  })
})

/* ===========================
   parseScalar (YAML)
   =========================== */
describe('parseScalar', () => {
  it('parses null values', () => {
    expect(parseScalar('null')).toBeNull()
    expect(parseScalar('~')).toBeNull()
    expect(parseScalar('')).toBeNull()
    expect(parseScalar('Null')).toBeNull()
    expect(parseScalar('NULL')).toBeNull()
  })

  it('parses booleans', () => {
    expect(parseScalar('true')).toBe(true)
    expect(parseScalar('false')).toBe(false)
    expect(parseScalar('yes')).toBe(true)
    expect(parseScalar('no')).toBe(false)
    expect(parseScalar('on')).toBe(true)
    expect(parseScalar('off')).toBe(false)
    expect(parseScalar('True')).toBe(true)
    expect(parseScalar('False')).toBe(false)
  })

  it('parses integers', () => {
    expect(parseScalar('42')).toBe(42)
    expect(parseScalar('-7')).toBe(-7)
    expect(parseScalar('0')).toBe(0)
  })

  it('parses hex integers', () => {
    expect(parseScalar('0xff')).toBe(255)
    expect(parseScalar('0x10')).toBe(16)
  })

  it('parses octal integers', () => {
    expect(parseScalar('0o17')).toBe(15)
    expect(parseScalar('0o10')).toBe(8)
  })

  it('parses floats', () => {
    expect(parseScalar('3.14')).toBe(3.14)
    expect(parseScalar('-0.5')).toBe(-0.5)
  })

  it('parses scientific notation', () => {
    expect(parseScalar('1.5e2')).toBe(150)
    expect(parseScalar('2.0e-1')).toBeCloseTo(0.2)
  })

  it('parses infinity and NaN', () => {
    expect(parseScalar('.inf')).toBe(Infinity)
    expect(parseScalar('-.inf')).toBe(-Infinity)
    expect(parseScalar('.Inf')).toBe(Infinity)
    expect(Number.isNaN(parseScalar('.nan'))).toBe(true)
    expect(Number.isNaN(parseScalar('.NaN'))).toBe(true)
  })

  it('parses double-quoted strings', () => {
    expect(parseYaml('"hello world"')).toBe('hello world')
    expect(parseYaml('"line1\\nline2"')).toBe('line1\nline2')
    expect(parseYaml('"tab\\there"')).toBe('tab\there')
  })

  it('parses single-quoted strings', () => {
    expect(parseYaml("'foo bar'")).toBe('foo bar')
    expect(parseYaml("'it''s'")).toBe("it's")
  })

  it('returns plain strings as-is', () => {
    expect(parseScalar('hello')).toBe('hello')
    expect(parseScalar('some string')).toBe('some string')
  })

  it('parses inline JSON arrays', () => {
    const result = parseYaml('[1,2,3]')
    expect(result).toEqual([1, 2, 3])
  })

  it('parses inline JSON objects', () => {
    const result = parseYaml('{"a":1}')
    expect(result).toEqual({ a: 1 })
  })
})

/* ===========================
   parseYaml
   =========================== */
describe('parseYaml', () => {
  it('parses a simple mapping', () => {
    expect(parseYaml('name: Alice')).toEqual({ name: 'Alice' })
  })

  it('parses scalar types in mappings', () => {
    const result = parseYaml('name: Alice\nage: 30\nactive: true')
    expect(result.name).toBe('Alice')
    expect(result.age).toBe(30)
    expect(result.active).toBe(true)
  })

  it('parses a simple sequence', () => {
    expect(parseYaml('- 1\n- 2\n- 3')).toEqual([1, 2, 3])
  })

  it('parses a sequence of strings', () => {
    expect(parseYaml('- foo\n- bar\n- baz')).toEqual(['foo', 'bar', 'baz'])
  })

  it('parses nested mappings', () => {
    const yaml = 'person:\n  name: Alice\n  age: 30'
    expect(parseYaml(yaml)).toEqual({ person: { name: 'Alice', age: 30 } })
  })

  it('parses mapping with array value', () => {
    const yaml = 'items:\n  - 1\n  - 2\n  - 3'
    expect(parseYaml(yaml)).toEqual({ items: [1, 2, 3] })
  })

  it('parses sequence of mappings', () => {
    const yaml = '- name: Alice\n  age: 30\n- name: Bob\n  age: 25'
    const result = parseYaml(yaml)
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ name: 'Alice', age: 30 })
    expect(result[1]).toEqual({ name: 'Bob', age: 25 })
  })

  it('strips YAML document markers', () => {
    expect(parseYaml('---\nkey: value')).toEqual({ key: 'value' })
    expect(parseYaml('---\nkey: value\n...')).toEqual({ key: 'value' })
  })

  it('ignores inline comments', () => {
    const result = parseYaml('name: Alice # the user')
    expect(result.name).toBe('Alice')
  })

  it('parses quoted string values', () => {
    const result = parseYaml("name: 'Alice Smith'")
    expect(result.name).toBe('Alice Smith')
  })

  it('parses null values', () => {
    const result = parseYaml('key: null')
    expect(result.key).toBeNull()
  })

  it('parses empty mapping as null value', () => {
    const result = parseYaml('key:')
    expect(result.key).toBeNull()
  })

  it('handles blank lines between entries', () => {
    const yaml = 'a: 1\n\nb: 2'
    expect(parseYaml(yaml)).toEqual({ a: 1, b: 2 })
  })

  it('parses deeply nested structure', () => {
    const yaml = 'a:\n  b:\n    c: 42'
    expect(parseYaml(yaml)).toEqual({ a: { b: { c: 42 } } })
  })
})

/* ===========================
   jsonToYaml
   =========================== */
describe('jsonToYaml', () => {
  // --- primitives ---
  it('serializes null', () => {
    expect(jsonToYaml(null)).toBe('null')
  })

  it('serializes true/false', () => {
    expect(jsonToYaml(true)).toBe('true')
    expect(jsonToYaml(false)).toBe('false')
  })

  it('serializes integers', () => {
    expect(jsonToYaml(0)).toBe('0')
    expect(jsonToYaml(42)).toBe('42')
    expect(jsonToYaml(-7)).toBe('-7')
  })

  it('serializes floats', () => {
    expect(jsonToYaml(3.14)).toBe('3.14')
  })

  it('serializes Infinity as .inf', () => {
    expect(jsonToYaml(Infinity)).toBe('.inf')
  })

  // --- strings ---
  it('serializes empty string as single-quoted empty', () => {
    expect(jsonToYaml('')).toBe("''")
  })

  it('serializes plain strings without quotes', () => {
    expect(jsonToYaml('hello')).toBe('hello')
  })

  it('quotes reserved words', () => {
    expect(jsonToYaml('true')).toContain("'")
    expect(jsonToYaml('null')).toContain("'")
    expect(jsonToYaml('yes')).toContain("'")
  })

  it('quotes strings starting with digits', () => {
    expect(jsonToYaml('123abc')).toContain("'")
  })

  it('quotes strings with special YAML characters', () => {
    expect(jsonToYaml('key: value')).toContain("'")
    expect(jsonToYaml('{object}')).toContain("'")
  })

  it('double-quotes multi-line strings', () => {
    const result = jsonToYaml('line1\nline2')
    expect(result.startsWith('"')).toBe(true)
  })

  // --- arrays ---
  it('serializes empty array as []', () => {
    expect(jsonToYaml([])).toBe('[]')
  })

  it('serializes array of primitives', () => {
    const result = jsonToYaml([1, 2, 3])
    expect(result).toContain('- 1')
    expect(result).toContain('- 2')
    expect(result).toContain('- 3')
  })

  // --- objects ---
  it('serializes empty object as {}', () => {
    expect(jsonToYaml({})).toBe('{}')
  })

  it('serializes object with primitive values', () => {
    const result = jsonToYaml({ name: 'Alice', age: 30 })
    expect(result).toContain('name: Alice')
    expect(result).toContain('age: 30')
  })

  it('serializes nested objects', () => {
    const result = jsonToYaml({ a: { b: 1 } })
    expect(result).toContain('a:')
    expect(result).toContain('b: 1')
  })

  it('serializes object with array value', () => {
    const result = jsonToYaml({ items: [1, 2] })
    expect(result).toContain('items:')
    expect(result).toContain('- 1')
    expect(result).toContain('- 2')
  })

  // --- round-trip ---
  it('round-trips simple object through parseYaml', () => {
    const original = { name: 'Alice', age: 30, active: true }
    const yaml = jsonToYaml(original)
    const restored = parseYaml(yaml)
    expect(restored).toEqual(original)
  })

  it('round-trips object with nested structure', () => {
    const original = { user: { name: 'Bob', score: 99 } }
    const yaml = jsonToYaml(original)
    const restored = parseYaml(yaml)
    expect(restored).toEqual(original)
  })

  it('serializes object with null value', () => {
    const result = jsonToYaml({ a: null })
    expect(result).toContain('a: null')
  })

  it('serializes array of booleans and null', () => {
    const result = jsonToYaml([true, false, null])
    expect(result).toContain('- true')
    expect(result).toContain('- false')
    expect(result).toContain('- null')
  })

  it('quotes object keys that contain spaces', () => {
    const result = jsonToYaml({ 'hello world': 1 })
    expect(result).toContain("'hello world'")
  })

  it('quotes object keys that contain colon', () => {
    const result = jsonToYaml({ 'a:b': 1 })
    expect(result).toContain("'a:b'")
  })

  it('serializes array of objects', () => {
    const result = jsonToYaml([{ name: 'Alice' }, { name: 'Bob' }])
    expect(result).toContain('name: Alice')
    expect(result).toContain('name: Bob')
  })

  it('round-trips array of scalars through parseYaml', () => {
    const original = [1, 'hello', true, null]
    const yaml = jsonToYaml(original)
    const restored = parseYaml(yaml)
    expect(restored).toEqual(original)
  })
})

/* ===========================
   jsonToCsv — additional edge cases
   =========================== */
describe('jsonToCsv — edge cases', () => {
  it('serializes boolean cell values', () => {
    const csv = jsonToCsv([{ active: true, deleted: false }])
    const rows = csv.split('\r\n')
    // sorted headers: active, deleted → values: true, false
    expect(rows[0]).toBe('active,deleted')
    expect(rows[1]).toBe('true,false')
  })

  it('serializes array cell values as JSON (CSV-escaped)', () => {
    const csv = jsonToCsv([{ tags: ['a', 'b'] }])
    expect(csv).toContain('tags')
    // JSON.stringify produces ["a","b"]; csvCell wraps in quotes and doubles internal quotes
    expect(csv).toContain('[""a"",""b""]')
  })

  it('quotes cell values containing newlines', () => {
    const csv = jsonToCsv([{ notes: 'line1\nline2' }])
    expect(csv).toContain('"line1\nline2"')
  })

  it('quotes cell values with leading/trailing whitespace', () => {
    const csv = jsonToCsv([{ name: ' Alice ' }])
    expect(csv).toContain('" Alice "')
  })

  it('handles numeric cell values', () => {
    const csv = jsonToCsv([{ score: 0, count: -5, ratio: 3.14 }])
    const dataRow = csv.split('\r\n')[1]
    expect(dataRow).toContain('0')
    expect(dataRow).toContain('-5')
    expect(dataRow).toContain('3.14')
  })

  it('produces correct row count for multiple records', () => {
    const data = Array.from({ length: 5 }, (_, i) => ({ id: i }))
    const rows = jsonToCsv(data).split('\r\n')
    expect(rows.length).toBe(6) // 1 header + 5 data rows
  })
})

/* ===========================
   csvToJson — additional edge cases
   =========================== */
describe('csvToJson — edge cases', () => {
  it('returns empty array for header-only CSV', () => {
    const result = csvToJson('a,b,c')
    expect(result).toEqual([])
  })

  it('coerces "null" string to null', () => {
    const result = csvToJson('val\nnull')
    expect(result[0].val).toBeNull()
  })

  it('coerces "NULL" to null', () => {
    const result = csvToJson('val\nNULL')
    expect(result[0].val).toBeNull()
  })

  it('skips blank data rows', () => {
    const result = csvToJson('a\n1\n\n2')
    expect(result).toHaveLength(2)
  })

  it('handles quoted field with embedded newline', () => {
    const result = csvToJson('notes\n"line1\nline2"')
    expect(result[0].notes).toBe('line1\nline2')
  })

  it('handles quoted field with embedded double-quote', () => {
    const result = csvToJson('note\n"say ""hi"""')
    expect(result[0].note).toBe('say "hi"')
  })

  it('coerces float strings', () => {
    const result = csvToJson('x\n3.14')
    expect(result[0].x).toBeCloseTo(3.14)
  })
})

/* ===========================
   computeDiff — additional edge cases
   =========================== */
describe('computeDiff — edge cases', () => {
  it('detects change between two root primitives', () => {
    const diffs = []
    computeDiff(1, 2, 'root', diffs)
    expect(diffs).toHaveLength(1)
    expect(diffs[0].type).toBe('changed')
  })

  it('returns empty for two identical null values', () => {
    const diffs = []
    computeDiff(null, null, '', diffs)
    expect(diffs).toHaveLength(0)
  })

  it('detects change from null to object', () => {
    const diffs = []
    computeDiff(null, { a: 1 }, 'x', diffs)
    expect(diffs[0].type).toBe('changed')
  })

  it('detects change from primitive to null', () => {
    const diffs = []
    computeDiff({ a: 1 }, { a: null }, '', diffs)
    expect(diffs.some(d => d.path === 'a' && d.type === 'changed')).toBe(true)
  })

  it('handles deeply nested array element changes', () => {
    const diffs = []
    computeDiff({ a: [1, [2, 3]] }, { a: [1, [2, 9]] }, '', diffs)
    expect(diffs.some(d => d.type === 'changed')).toBe(true)
  })

  it('reports no diff for equal nested arrays', () => {
    const diffs = []
    computeDiff({ a: [1, 2, 3] }, { a: [1, 2, 3] }, '', diffs)
    expect(diffs).toHaveLength(0)
  })

  it('correctly records b value for added key', () => {
    const diffs = []
    computeDiff({}, { x: 42 }, '', diffs)
    expect(diffs[0].b).toBe(42)
  })

  it('correctly records a value for removed key', () => {
    const diffs = []
    computeDiff({ x: 42 }, {}, '', diffs)
    expect(diffs[0].a).toBe(42)
  })
})

/* ===========================
   validate — additional edge cases
   =========================== */
describe('validate — additional edge cases', () => {
  it('rejects float for integer type', () => {
    expect(validate(1.5, { type: 'integer' }).length).toBeGreaterThan(0)
  })

  it('accepts whole float (1.0) as integer', () => {
    expect(validate(1.0, { type: 'integer' })).toHaveLength(0)
  })

  it('validates null type', () => {
    expect(validate(null, { type: 'null' })).toHaveLength(0)
    expect(validate(0, { type: 'null' }).length).toBeGreaterThan(0)
  })

  it('validates boolean type', () => {
    expect(validate(true, { type: 'boolean' })).toHaveLength(0)
    expect(validate(false, { type: 'boolean' })).toHaveLength(0)
    expect(validate(1, { type: 'boolean' }).length).toBeGreaterThan(0)
  })

  it('validates array type', () => {
    expect(validate([], { type: 'array' })).toHaveLength(0)
    expect(validate({}, { type: 'array' }).length).toBeGreaterThan(0)
  })

  it('validates object type', () => {
    expect(validate({}, { type: 'object' })).toHaveLength(0)
    expect(validate([], { type: 'object' }).length).toBeGreaterThan(0)
  })

  it('empty schema allows any value', () => {
    expect(validate(42, {})).toHaveLength(0)
    expect(validate(null, {})).toHaveLength(0)
    expect(validate([1, 2], {})).toHaveLength(0)
  })

  it('properties without required does not error on missing keys', () => {
    const schema = { type: 'object', properties: { name: { type: 'string' } } }
    expect(validate({}, schema)).toHaveLength(0)
  })

  it('validates multiple missing required properties', () => {
    const schema = { type: 'object', required: ['a', 'b', 'c'] }
    const errors = validate({}, schema)
    expect(errors).toHaveLength(3)
  })

  it('additionalProperties without properties defined allows all keys', () => {
    // additionalProperties only activates when schema.properties is also defined
    const schema = { additionalProperties: false }
    expect(validate({ a: 1 }, schema)).toHaveLength(0)
  })

  it('validates deeply nested properties', () => {
    const schema = {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            age: { type: 'number', minimum: 0 }
          }
        }
      }
    }
    expect(validate({ user: { age: 25 } }, schema)).toHaveLength(0)
    expect(validate({ user: { age: -1 } }, schema).length).toBeGreaterThan(0)
  })
})

/* ===========================
   flattenJson — additional edge cases
   =========================== */
describe('flattenJson — additional edge cases', () => {
  it('preserves boolean false', () => {
    expect(flattenJson({ a: false })).toEqual({ a: false })
  })

  it('preserves number zero', () => {
    expect(flattenJson({ a: 0 })).toEqual({ a: 0 })
  })

  it('preserves negative numbers', () => {
    expect(flattenJson({ a: -42 })).toEqual({ a: -42 })
  })

  it('handles deeply nested array with mixed leaf types', () => {
    const result = flattenJson({ data: [true, null, 'str'] })
    expect(result['data[0]']).toBe(true)
    expect(result['data[1]']).toBeNull()
    expect(result['data[2]']).toBe('str')
  })

  it('does not mutate the input object', () => {
    const input = { a: { b: 1 } }
    flattenJson(input)
    expect(input).toEqual({ a: { b: 1 } })
  })

  it('handles multiple sibling objects', () => {
    const result = flattenJson({ a: { x: 1 }, b: { y: 2 } })
    expect(result['a.x']).toBe(1)
    expect(result['b.y']).toBe(2)
  })
})

/* ===========================
   unflattenJson — additional edge cases
   =========================== */
describe('unflattenJson — additional edge cases', () => {
  it('handles 2D array bracket notation', () => {
    const result = unflattenJson({
      'matrix[0][0]': 1, 'matrix[0][1]': 2,
      'matrix[1][0]': 3, 'matrix[1][1]': 4
    })
    expect(result.matrix[0][0]).toBe(1)
    expect(result.matrix[0][1]).toBe(2)
    expect(result.matrix[1][0]).toBe(3)
    expect(result.matrix[1][1]).toBe(4)
  })

  it('returns empty object for empty input', () => {
    expect(unflattenJson({})).toEqual({})
  })

  it('handles single top-level key', () => {
    expect(unflattenJson({ a: 1 })).toEqual({ a: 1 })
  })

  it('handles boolean and null values', () => {
    const result = unflattenJson({ 'a.b': false, 'a.c': null })
    expect(result.a.b).toBe(false)
    expect(result.a.c).toBeNull()
  })

  it('round-trips deep nesting with arrays', () => {
    const original = { users: [{ name: 'Alice', tags: ['admin'] }] }
    const flat = flattenJson(original)
    const restored = unflattenJson(flat)
    expect(restored).toEqual(original)
  })
})

/* ===========================
   queryJson — additional edge cases
   =========================== */
describe('queryJson — additional edge cases', () => {
  it('accesses index on a top-level array', () => {
    expect(queryJson([10, 20, 30], '[1]')).toBe(20)
  })

  it('auto-iterates array when accessing a key', () => {
    const data = [{ a: 1 }, { a: 2 }, { a: 3 }]
    const result = queryJson(data, 'a')
    expect(result).toEqual([1, 2, 3])
  })

  it('handles wildcard on nested array', () => {
    const data = { groups: [{ members: [{ id: 1 }, { id: 2 }] }] }
    const result = queryJson(data, 'groups[0].members[*].id')
    expect(result).toEqual([1, 2])
  })

  it('returns single value (not array) for non-wildcard path', () => {
    const data = { a: { b: 42 } }
    const result = queryJson(data, 'a.b')
    expect(result).toBe(42)
    expect(Array.isArray(result)).toBe(false)
  })

  it('throws on wildcard applied to non-array', () => {
    expect(() => queryJson({ a: 1 }, 'a[*]')).toThrow()
  })

  it('throws on indexing a non-array', () => {
    expect(() => queryJson({ a: 1 }, 'a[0]')).toThrow()
  })
})

/* ===========================
   parseYaml — additional edge cases
   =========================== */
describe('parseYaml — additional edge cases', () => {
  it('parses mixed-type sequence', () => {
    const result = parseYaml('- 1\n- hello\n- true\n- null')
    expect(result).toEqual([1, 'hello', true, null])
  })

  it('parses boolean values in mapping', () => {
    const result = parseYaml('active: true\ndeleted: false')
    expect(result.active).toBe(true)
    expect(result.deleted).toBe(false)
  })

  it('parses numeric values in mapping', () => {
    const result = parseYaml('count: 0\nnegative: -5\npi: 3.14')
    expect(result.count).toBe(0)
    expect(result.negative).toBe(-5)
    expect(result.pi).toBeCloseTo(3.14)
  })

  it('handles multiple top-level keys with mixed types', () => {
    const result = parseYaml('name: Alice\nage: 30\nactive: true\nscore: 9.5')
    expect(result.name).toBe('Alice')
    expect(result.age).toBe(30)
    expect(result.active).toBe(true)
    expect(result.score).toBeCloseTo(9.5)
  })

  it('parses sequence of numbers', () => {
    expect(parseYaml('- 10\n- 20\n- 30')).toEqual([10, 20, 30])
  })

  it('parses mapping nested inside a sequence item', () => {
    const yaml = '- key: val\n  num: 1'
    const result = parseYaml(yaml)
    expect(result[0]).toEqual({ key: 'val', num: 1 })
  })

  it('handles double-quoted string values', () => {
    const result = parseYaml('msg: "hello world"')
    expect(result.msg).toBe('hello world')
  })
})

/* ===========================
   repairJson
   =========================== */
describe('repairJson', () => {
  // --- already valid ---
  it('returns unchanged text for already-valid JSON', () => {
    const { text, fixes } = repairJson('{"a":1}')
    expect(JSON.parse(text)).toEqual({ a: 1 })
    expect(fixes).toHaveLength(0)
  })

  // --- trailing commas ---
  it('removes trailing comma in object', () => {
    const { text, fixes } = repairJson('{"a":1,"b":2,}')
    expect(JSON.parse(text)).toEqual({ a: 1, b: 2 })
    expect(fixes).toContain('removed trailing commas')
  })

  it('removes trailing comma in array', () => {
    const { text, fixes } = repairJson('[1, 2, 3,]')
    expect(JSON.parse(text)).toEqual([1, 2, 3])
    expect(fixes).toContain('removed trailing commas')
  })

  it('removes trailing comma in nested structure', () => {
    const { text } = repairJson('{"a":[1,2,],"b":{"c":3,}}')
    expect(JSON.parse(text)).toEqual({ a: [1, 2], b: { c: 3 } })
  })

  // --- single quotes ---
  it('converts single-quoted string values', () => {
    const { text, fixes } = repairJson("{'key':'value'}")
    expect(JSON.parse(text)).toEqual({ key: 'value' })
    expect(fixes).toContain('converted single quotes to double quotes')
  })

  it('converts single-quoted strings with internal double quotes', () => {
    const { text } = repairJson(`{'msg':'say "hi"'}`)
    const parsed = JSON.parse(text)
    expect(parsed.msg).toBe('say "hi"')
  })

  it('handles escaped single quotes inside single-quoted strings', () => {
    const { text } = repairJson(`{'msg':'it\\'s fine'}`)
    const parsed = JSON.parse(text)
    expect(parsed.msg).toBe("it's fine")
  })

  // --- unquoted keys ---
  it('quotes unquoted object keys', () => {
    const { text, fixes } = repairJson('{name: "Alice"}')
    expect(JSON.parse(text)).toEqual({ name: 'Alice' })
    expect(fixes).toContain('quoted unquoted keys')
  })

  it('quotes multiple unquoted keys', () => {
    const { text } = repairJson('{name: "Alice", age: 30}')
    expect(JSON.parse(text)).toEqual({ name: 'Alice', age: 30 })
  })

  it('does not re-quote already-quoted keys', () => {
    const { fixes } = repairJson('{"name": "Alice"}')
    expect(fixes).not.toContain('quoted unquoted keys')
  })

  // --- comments ---
  it('removes line comments', () => {
    const { text, fixes } = repairJson('{\n  "a": 1 // comment\n}')
    expect(JSON.parse(text)).toEqual({ a: 1 })
    expect(fixes).toContain('removed line comments')
  })

  it('removes block comments', () => {
    const { text, fixes } = repairJson('{ /* comment */ "a": 1 }')
    expect(JSON.parse(text)).toEqual({ a: 1 })
    expect(fixes).toContain('removed block comments')
  })

  it('removes multi-line block comments', () => {
    const { text } = repairJson('{\n  /* \n   * notes\n   */\n  "a": 1\n}')
    expect(JSON.parse(text)).toEqual({ a: 1 })
  })

  // --- combined ---
  it('fixes multiple issues in one pass', () => {
    const input = `{
      // user record
      name: 'Alice',
      scores: [10, 20,],
    }`
    const { text, fixes } = repairJson(input)
    expect(JSON.parse(text)).toEqual({ name: 'Alice', scores: [10, 20] })
    expect(fixes.length).toBeGreaterThanOrEqual(3)
  })

  it('reports fixes array describing each repair', () => {
    const { fixes } = repairJson('{a: 1,}')
    expect(Array.isArray(fixes)).toBe(true)
    expect(fixes.every(f => typeof f === 'string')).toBe(true)
  })
})

/* ===========================
   escapeJson / unescapeJson
   =========================== */
describe('escapeJson', () => {
  it('wraps a plain string in double quotes', () => {
    expect(escapeJson('hello')).toBe('"hello"')
  })

  it('escapes double quotes inside the string', () => {
    expect(escapeJson('say "hi"')).toBe('"say \\"hi\\""')
  })

  it('escapes backslashes', () => {
    expect(escapeJson('a\\b')).toBe('"a\\\\b"')
  })

  it('escapes newlines as \\n', () => {
    expect(escapeJson('line1\nline2')).toBe('"line1\\nline2"')
  })

  it('escapes tabs as \\t', () => {
    expect(escapeJson('col1\tcol2')).toBe('"col1\\tcol2"')
  })

  it('escapes carriage returns as \\r', () => {
    expect(escapeJson('a\rb')).toBe('"a\\rb"')
  })

  it('produces output that is valid JSON', () => {
    const raw = 'hello "world"\nwith tab\there'
    const escaped = escapeJson(raw)
    expect(JSON.parse(escaped)).toBe(raw)
  })

  it('handles empty string', () => {
    expect(escapeJson('')).toBe('""')
  })

  it('handles unicode characters', () => {
    const escaped = escapeJson('café')
    expect(JSON.parse(escaped)).toBe('café')
  })
})

describe('unescapeJson', () => {
  it('parses a double-quoted JSON string', () => {
    expect(unescapeJson('"hello"')).toBe('hello')
  })

  it('unescapes \\n back to newline', () => {
    expect(unescapeJson('"line1\\nline2"')).toBe('line1\nline2')
  })

  it('unescapes \\\\ back to backslash', () => {
    expect(unescapeJson('"a\\\\b"')).toBe('a\\b')
  })

  it('unescapes \\" back to double quote', () => {
    expect(unescapeJson('"say \\"hi\\""')).toBe('say "hi"')
  })

  it('unescapes bare content without surrounding quotes', () => {
    expect(unescapeJson('hello\\nworld')).toBe('hello\nworld')
  })

  it('round-trips with escapeJson', () => {
    const original = 'hello "world"\nwith\\backslash'
    expect(unescapeJson(escapeJson(original))).toBe(original)
  })

  it('throws on truly invalid escaped content', () => {
    expect(() => unescapeJson('"unclosed')).toThrow()
  })
})

/* ===========================
   deepMerge
   =========================== */
describe('deepMerge', () => {
  // --- basic object merging ---
  it('merges two flat objects — b overrides a', () => {
    const result = deepMerge({ a: 1, b: 2 }, { b: 99, c: 3 })
    expect(result).toEqual({ a: 1, b: 99, c: 3 })
  })

  it('does not mutate the original objects', () => {
    const a = { x: 1 }
    const b = { y: 2 }
    deepMerge(a, b)
    expect(a).toEqual({ x: 1 })
    expect(b).toEqual({ y: 2 })
  })

  it('adds keys present only in b', () => {
    const result = deepMerge({ a: 1 }, { b: 2 })
    expect(result.a).toBe(1)
    expect(result.b).toBe(2)
  })

  it('keeps keys present only in a', () => {
    const result = deepMerge({ a: 1, b: 2 }, { b: 99 })
    expect(result.a).toBe(1)
  })

  // --- deep / recursive merging ---
  it('recursively merges nested objects', () => {
    const result = deepMerge(
      { settings: { theme: 'dark', lang: 'en' } },
      { settings: { lang: 'fr' } }
    )
    expect(result.settings.theme).toBe('dark')
    expect(result.settings.lang).toBe('fr')
  })

  it('recursively merges multiple levels deep', () => {
    const result = deepMerge(
      { a: { b: { c: 1, d: 2 } } },
      { a: { b: { d: 99, e: 3 } } }
    )
    expect(result.a.b.c).toBe(1)
    expect(result.a.b.d).toBe(99)
    expect(result.a.b.e).toBe(3)
  })

  it('b primitive overrides a object at same key', () => {
    const result = deepMerge({ a: { nested: 1 } }, { a: 42 })
    expect(result.a).toBe(42)
  })

  it('b object overrides a primitive at same key', () => {
    const result = deepMerge({ a: 42 }, { a: { nested: 1 } })
    expect(result.a).toEqual({ nested: 1 })
  })

  // --- array modes ---
  it('arrays: replace mode — b array replaces a array (default)', () => {
    const result = deepMerge({ tags: ['a', 'b'] }, { tags: ['c'] })
    expect(result.tags).toEqual(['c'])
  })

  it('arrays: replace mode — explicit', () => {
    const result = deepMerge({ items: [1, 2] }, { items: [3, 4] }, 'replace')
    expect(result.items).toEqual([3, 4])
  })

  it('arrays: concat mode — b array appended to a array', () => {
    const result = deepMerge({ tags: ['a', 'b'] }, { tags: ['c', 'd'] }, 'concat')
    expect(result.tags).toEqual(['a', 'b', 'c', 'd'])
  })

  it('arrays: concat mode with empty a array', () => {
    const result = deepMerge({ tags: [] }, { tags: ['x'] }, 'concat')
    expect(result.tags).toEqual(['x'])
  })

  it('arrays: concat mode with empty b array', () => {
    const result = deepMerge({ tags: ['x'] }, { tags: [] }, 'concat')
    expect(result.tags).toEqual(['x'])
  })

  // --- edge cases ---
  it('merging two empty objects returns empty object', () => {
    expect(deepMerge({}, {})).toEqual({})
  })

  it('b value null overrides a value', () => {
    const result = deepMerge({ a: 1 }, { a: null })
    expect(result.a).toBeNull()
  })

  it('a value null does not prevent b object from being set', () => {
    const result = deepMerge({ a: null }, { a: { x: 1 } })
    expect(result.a).toEqual({ x: 1 })
  })

  it('handles mixed nested + array in single merge', () => {
    const a = { user: { name: 'Alice', roles: ['viewer'] } }
    const b = { user: { roles: ['editor'], active: true } }
    const result = deepMerge(a, b, 'concat')
    expect(result.user.name).toBe('Alice')
    expect(result.user.roles).toEqual(['viewer', 'editor'])
    expect(result.user.active).toBe(true)
  })
})

/* ===========================
   jsonToXml
   =========================== */
describe('jsonToXml', () => {
  it('produces an XML declaration', () => {
    expect(jsonToXml({})).toContain('<?xml version="1.0"')
  })

  it('wraps output in <root>', () => {
    const xml = jsonToXml({ a: 1 })
    expect(xml).toContain('<root>')
    expect(xml).toContain('</root>')
  })

  it('converts a flat object', () => {
    const xml = jsonToXml({ name: 'Alice', age: 30 })
    expect(xml).toContain('<name>Alice</name>')
    expect(xml).toContain('<age>30</age>')
  })

  it('converts a nested object', () => {
    const xml = jsonToXml({ person: { name: 'Alice' } })
    expect(xml).toContain('<person>')
    expect(xml).toContain('<name>Alice</name>')
    expect(xml).toContain('</person>')
  })

  it('converts an array by repeating the parent tag', () => {
    const xml = jsonToXml({ item: ['a', 'b', 'c'] })
    const matches = xml.match(/<item>/g)
    expect(matches).toHaveLength(3)
  })

  it('converts a top-level array wrapping items in <item>', () => {
    const xml = jsonToXml([1, 2])
    expect(xml).toContain('<item>1</item>')
    expect(xml).toContain('<item>2</item>')
  })

  it('renders null as self-closing tag', () => {
    const xml = jsonToXml({ empty: null })
    expect(xml).toContain('<empty/>')
  })

  it('escapes & in text content', () => {
    const xml = jsonToXml({ title: 'Cats & Dogs' })
    expect(xml).toContain('Cats &amp; Dogs')
  })

  it('escapes < and > in text content', () => {
    const xml = jsonToXml({ expr: 'a<b>c' })
    expect(xml).toContain('a&lt;b&gt;c')
  })

  it('escapes quotes in text content', () => {
    const xml = jsonToXml({ msg: '"hello"' })
    expect(xml).toContain('&quot;hello&quot;')
  })

  it('sanitizes keys with spaces to underscores', () => {
    const xml = jsonToXml({ 'my key': 1 })
    expect(xml).toContain('<my_key>')
  })

  it('prefixes keys starting with a digit', () => {
    const xml = jsonToXml({ '1key': 'val' })
    expect(xml).toContain('<_1key>')
  })

  it('handles boolean values', () => {
    const xml = jsonToXml({ active: true, deleted: false })
    expect(xml).toContain('<active>true</active>')
    expect(xml).toContain('<deleted>false</deleted>')
  })

  it('handles empty object', () => {
    const xml = jsonToXml({})
    expect(xml).toContain('<root>')
  })
})

/* ===========================
   xmlToJson
   =========================== */
describe('xmlToJson', () => {
  it('parses a simple element', () => {
    const result = xmlToJson('<root><name>Alice</name></root>')
    expect(result).toEqual({ name: 'Alice' })
  })

  it('coerces numeric text to number', () => {
    const result = xmlToJson('<root><age>30</age></root>')
    expect(result.age).toBe(30)
  })

  it('coerces boolean text values', () => {
    const result = xmlToJson('<root><active>true</active><deleted>false</deleted></root>')
    expect(result.active).toBe(true)
    expect(result.deleted).toBe(false)
  })

  it('coerces null text value', () => {
    const result = xmlToJson('<root><val>null</val></root>')
    expect(result.val).toBeNull()
  })

  it('returns null for self-closing elements', () => {
    const result = xmlToJson('<root><empty/></root>')
    expect(result.empty).toBeNull()
  })

  it('parses nested elements into objects', () => {
    const xml = '<root><person><name>Alice</name><age>30</age></person></root>'
    const result = xmlToJson(xml)
    expect(result.person).toEqual({ name: 'Alice', age: 30 })
  })

  it('collects repeated tags into an array', () => {
    const xml = '<root><tag>a</tag><tag>b</tag><tag>c</tag></root>'
    const result = xmlToJson(xml)
    expect(Array.isArray(result.tag)).toBe(true)
    expect(result.tag).toEqual(['a', 'b', 'c'])
  })

  it('skips XML declaration', () => {
    const xml = '<?xml version="1.0" encoding="UTF-8"?><root><x>1</x></root>'
    const result = xmlToJson(xml)
    expect(result.x).toBe(1)
  })

  it('skips XML comments', () => {
    const xml = '<root><!-- comment --><x>1</x></root>'
    const result = xmlToJson(xml)
    expect(result.x).toBe(1)
  })

  it('unescapes &amp; in text', () => {
    const xml = '<root><title>Cats &amp; Dogs</title></root>'
    const result = xmlToJson(xml)
    expect(result.title).toBe('Cats & Dogs')
  })

  it('unescapes &lt; and &gt;', () => {
    const xml = '<root><expr>a&lt;b&gt;c</expr></root>'
    const result = xmlToJson(xml)
    expect(result.expr).toBe('a<b>c')
  })

  it('unescapes &quot;', () => {
    const xml = '<root><msg>&quot;hello&quot;</msg></root>'
    const result = xmlToJson(xml)
    expect(result.msg).toBe('"hello"')
  })

  it('handles CDATA sections', () => {
    const xml = '<root><code><![CDATA[<b>bold</b>]]></code></root>'
    const result = xmlToJson(xml)
    expect(result.code).toBe('<b>bold</b>')
  })

  it('throws on missing root element', () => {
    expect(() => xmlToJson('not xml')).toThrow()
  })

  it('round-trips with jsonToXml for flat objects', () => {
    const original = { name: 'Alice', age: 30, active: true }
    const xml = jsonToXml(original)
    const restored = xmlToJson(xml)
    expect(restored).toEqual(original)
  })

  it('round-trips with jsonToXml for nested objects', () => {
    const original = { person: { name: 'Bob', score: 99 } }
    const xml = jsonToXml(original)
    const restored = xmlToJson(xml)
    expect(restored).toEqual(original)
  })
})

/* ===========================
   jsonToTypeScript
   =========================== */
describe('jsonToTypeScript', () => {
  it('generates interface for a flat object', () => {
    const result = jsonToTypeScript({ name: 'Alice', age: 30 }, 'User')
    expect(result).toContain('export interface User')
    expect(result).toContain('name: string;')
    expect(result).toContain('age: number;')
  })

  it('uses Root as default interface name', () => {
    const result = jsonToTypeScript({ x: 1 })
    expect(result).toContain('export interface Root')
  })

  it('maps boolean fields to boolean', () => {
    const result = jsonToTypeScript({ active: true }, 'Item')
    expect(result).toContain('active: boolean;')
  })

  it('maps null fields to null', () => {
    const result = jsonToTypeScript({ data: null }, 'Item')
    expect(result).toContain('data: null;')
  })

  it('maps string array to string[]', () => {
    const result = jsonToTypeScript({ tags: ['a', 'b'] }, 'Item')
    expect(result).toContain('tags: string[];')
  })

  it('generates nested interface for object field', () => {
    const result = jsonToTypeScript({ address: { city: 'NY', zip: '10001' } }, 'User')
    expect(result).toContain('export interface Address')
    expect(result).toContain('city: string;')
    expect(result).toContain('address: Address;')
  })

  it('generates interface for array of objects', () => {
    const result = jsonToTypeScript({ users: [{ id: 1, name: 'Alice' }] }, 'Root')
    expect(result).toContain('export interface User')
    expect(result).toContain('users: User[];')
  })

  it('handles empty array as unknown[]', () => {
    const result = jsonToTypeScript({ items: [] }, 'Root')
    expect(result).toContain('items: unknown[];')
  })

  it('handles mixed-type array with union', () => {
    const result = jsonToTypeScript({ vals: [1, 'str'] }, 'Root')
    expect(result).toContain('(number | string)[]')
  })

  it('returns empty string for empty object', () => {
    const result = jsonToTypeScript({}, 'Root')
    expect(result).toContain('export interface Root')
  })
})

/* ===========================
   jsonToMarkdownTable
   =========================== */
describe('jsonToMarkdownTable', () => {
  it('throws for non-array input', () => {
    expect(() => jsonToMarkdownTable({ a: 1 })).toThrow('JSON array')
  })

  it('returns empty table marker for empty array', () => {
    const result = jsonToMarkdownTable([])
    expect(result).toContain('empty')
  })

  it('generates header row from object keys', () => {
    const result = jsonToMarkdownTable([{ name: 'Alice', age: 30 }])
    expect(result).toContain('| name | age |')
  })

  it('generates separator row', () => {
    const result = jsonToMarkdownTable([{ a: 1 }])
    expect(result).toContain('| :------')
  })

  it('fills in data rows', () => {
    const result = jsonToMarkdownTable([{ name: 'Alice', age: 30 }, { name: 'Bob', age: 25 }])
    expect(result).toContain('| Alice | 30 |')
    expect(result).toContain('| Bob | 25 |')
  })

  it('leaves cell empty for missing keys', () => {
    const result = jsonToMarkdownTable([{ a: 1 }, { a: 2, b: 3 }])
    expect(result).toContain('| a | b |')
    // first row has no b value
    expect(result).toContain('| 1 |  |')
  })

  it('serialises nested objects as JSON in cell', () => {
    const result = jsonToMarkdownTable([{ meta: { x: 1 } }])
    expect(result).toContain('{"x":1}')
  })

  it('escapes pipe characters in cell values', () => {
    const result = jsonToMarkdownTable([{ a: 'foo|bar' }])
    expect(result).toContain('foo\\|bar')
  })

  it('handles array of primitives with single value column', () => {
    const result = jsonToMarkdownTable([1, 2, 3])
    expect(result).toContain('| value |')
    expect(result).toContain('| 1 |')
  })
})

/* ===========================
   encodeBase64 / decodeBase64
   =========================== */
describe('encodeBase64', () => {
  it('encodes ASCII text', () => {
    expect(encodeBase64('hello')).toBe('aGVsbG8=')
  })

  it('encodes empty string', () => {
    expect(encodeBase64('')).toBe('')
  })

  it('encodes JSON string', () => {
    const json = '{"a":1}'
    const encoded = encodeBase64(json)
    expect(typeof encoded).toBe('string')
    expect(encoded.length).toBeGreaterThan(0)
  })

  it('round-trips ASCII', () => {
    const text = 'Hello, World!'
    expect(decodeBase64(encodeBase64(text))).toBe(text)
  })

  it('round-trips unicode', () => {
    const text = 'こんにちは'
    expect(decodeBase64(encodeBase64(text))).toBe(text)
  })

  it('round-trips emoji', () => {
    const text = '🚀 JSON 🎉'
    expect(decodeBase64(encodeBase64(text))).toBe(text)
  })
})

describe('decodeBase64', () => {
  it('decodes known base64', () => {
    expect(decodeBase64('aGVsbG8=')).toBe('hello')
  })

  it('throws for invalid base64', () => {
    expect(() => decodeBase64('!!!invalid!!!')).toThrow()
  })
})

/* ===========================
   removeNulls
   =========================== */
describe('removeNulls', () => {
  it('removes null values from flat object', () => {
    expect(removeNulls({ a: 1, b: null })).toEqual({ a: 1 })
  })

  it('removes null values recursively', () => {
    expect(removeNulls({ a: { b: null, c: 2 } })).toEqual({ a: { c: 2 } })
  })

  it('removes nulls from arrays', () => {
    expect(removeNulls({ arr: [1, null, 2] })).toEqual({ arr: [1, 2] })
  })

  it('does not remove empty strings by default', () => {
    expect(removeNulls({ a: '' })).toEqual({ a: '' })
  })

  it('removes empty strings when option is set', () => {
    expect(removeNulls({ a: '' }, { emptyStrings: true })).toEqual({})
  })

  it('does not remove empty arrays by default', () => {
    expect(removeNulls({ a: [] })).toEqual({ a: [] })
  })

  it('removes empty arrays when option is set', () => {
    expect(removeNulls({ a: [] }, { emptyArrays: true })).toEqual({})
  })

  it('does not remove empty objects by default', () => {
    expect(removeNulls({ a: {} })).toEqual({ a: {} })
  })

  it('removes empty objects when option is set', () => {
    expect(removeNulls({ a: {} }, { emptyObjects: true })).toEqual({})
  })

  it('keeps false and 0', () => {
    expect(removeNulls({ a: false, b: 0 })).toEqual({ a: false, b: 0 })
  })

  it('returns null for null input', () => {
    expect(removeNulls(null)).toBeNull()
  })

  it('handles array at top level', () => {
    expect(removeNulls([1, null, 2])).toEqual([1, 2])
  })
})

/* ===========================
   pickKeys / omitKeys
   =========================== */
describe('pickKeys', () => {
  it('picks a top-level key', () => {
    expect(pickKeys({ a: 1, b: 2 }, ['a'])).toEqual({ a: 1 })
  })

  it('picks multiple keys', () => {
    expect(pickKeys({ a: 1, b: 2, c: 3 }, ['a', 'c'])).toEqual({ a: 1, c: 3 })
  })

  it('picks a nested key with dot notation', () => {
    expect(pickKeys({ a: { b: 1, c: 2 } }, ['a.b'])).toEqual({ a: { b: 1 } })
  })

  it('ignores keys that do not exist', () => {
    expect(pickKeys({ a: 1 }, ['z'])).toEqual({})
  })

  it('preserves array values', () => {
    expect(pickKeys({ a: [1, 2], b: 3 }, ['a'])).toEqual({ a: [1, 2] })
  })

  it('returns empty object for empty paths', () => {
    expect(pickKeys({ a: 1 }, [])).toEqual({})
  })
})

describe('omitKeys', () => {
  it('omits a top-level key', () => {
    expect(omitKeys({ a: 1, b: 2 }, ['b'])).toEqual({ a: 1 })
  })

  it('omits multiple keys', () => {
    expect(omitKeys({ a: 1, b: 2, c: 3 }, ['a', 'c'])).toEqual({ b: 2 })
  })

  it('omits a nested key with dot notation', () => {
    expect(omitKeys({ a: { b: 1, c: 2 } }, ['a.b'])).toEqual({ a: { c: 2 } })
  })

  it('does not mutate the original object', () => {
    const obj = { a: 1, b: 2 }
    omitKeys(obj, ['a'])
    expect(obj).toEqual({ a: 1, b: 2 })
  })

  it('ignores keys that do not exist', () => {
    expect(omitKeys({ a: 1 }, ['z'])).toEqual({ a: 1 })
  })

  it('returns full object for empty paths', () => {
    expect(omitKeys({ a: 1 }, [])).toEqual({ a: 1 })
  })
})

/* ===========================
   deepMerge — security
   =========================== */
describe('deepMerge security', () => {
  it('ignores __proto__ key and does not pollute Object prototype', () => {
    const malicious = JSON.parse('{"__proto__":{"injected":true}}')
    deepMerge({}, malicious)
    expect({}.injected).toBeUndefined()
  })

  it('ignores constructor key', () => {
    const result = deepMerge({}, JSON.parse('{"constructor":{"polluted":true}}'))
    // constructor should not be injected as an own property
    expect(Object.prototype.hasOwnProperty.call(result, 'constructor')).toBe(false)
  })

  it('ignores prototype key', () => {
    const result = deepMerge({}, JSON.parse('{"prototype":{"polluted":true}}'))
    expect(result.prototype).toBeUndefined()
  })

  it('still merges normal keys alongside dangerous ones', () => {
    const b = JSON.parse('{"__proto__":{"bad":true},"name":"Alice"}')
    const result = deepMerge({ age: 1 }, b)
    expect(result.name).toBe('Alice')
    expect(result.age).toBe(1)
    expect(result.bad).toBeUndefined()
  })
})

/* ===========================
   validate — security
   =========================== */
describe('validate security', () => {
  it('does not throw on a string exceeding 10000 chars with a pattern', () => {
    // Strings over 10 000 chars are sliced before regex test — just verify no throw
    const schema = { type: 'string', pattern: '^[a-z]+$' }
    const longStr = 'a'.repeat(11000)
    expect(() => validate(longStr, schema)).not.toThrow()
    // The sliced string still matches the pattern, so no errors expected
    const errors = validate(longStr, schema)
    expect(errors).toHaveLength(0)
  })

  it('reports an error (not throws) for invalid patternProperties regex', () => {
    const schema = {
      type: 'object',
      patternProperties: { '[invalid(': { type: 'string' } },
    }
    expect(() => validate({ foo: 'bar' }, schema)).not.toThrow()
  })

  it('handles invalid regex in additionalProperties patternProperties without throwing', () => {
    const schema = {
      type: 'object',
      properties: { name: { type: 'string' } },
      additionalProperties: false,
      patternProperties: { '[bad(': { type: 'string' } },
    }
    expect(() => validate({ name: 'Alice', extra: 1 }, schema)).not.toThrow()
  })
})

/* ===========================
   generateValue (MockJson)
   =========================== */
describe('generateValue', () => {
  it('returns a string for string schema', () => {
    expect(typeof generateValue({ type: 'string' })).toBe('string')
  })

  it('returns a number for number schema', () => {
    expect(typeof generateValue({ type: 'number' })).toBe('number')
  })

  it('returns an integer for integer schema', () => {
    const v = generateValue({ type: 'integer' })
    expect(Number.isInteger(v)).toBe(true)
  })

  it('returns a boolean for boolean schema', () => {
    expect(typeof generateValue({ type: 'boolean' })).toBe('boolean')
  })

  it('returns null for null schema', () => {
    expect(generateValue({ type: 'null' })).toBeNull()
  })

  it('returns the const value directly', () => {
    expect(generateValue({ const: 42 })).toBe(42)
    expect(generateValue({ const: 'hello' })).toBe('hello')
  })

  it('returns a value from enum', () => {
    const options = ['a', 'b', 'c']
    const v = generateValue({ enum: options })
    expect(options).toContain(v)
  })

  it('generates an object with required properties', () => {
    const schema = {
      type: 'object',
      required: ['id', 'name'],
      properties: {
        id:   { type: 'integer' },
        name: { type: 'string' },
      },
    }
    const v = generateValue(schema)
    expect(typeof v).toBe('object')
    expect(typeof v.id).toBe('number')
    expect(typeof v.name).toBe('string')
  })

  it('generates an array of items', () => {
    const schema = { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 2 }
    const v = generateValue(schema)
    expect(Array.isArray(v)).toBe(true)
    expect(v).toHaveLength(2)
    expect(Number.isInteger(v[0])).toBe(true)
  })

  it('respects minimum and maximum for integers', () => {
    for (let i = 0; i < 20; i++) {
      const v = generateValue({ type: 'integer', minimum: 5, maximum: 5 })
      expect(v).toBe(5)
    }
  })

  it('picks from anyOf', () => {
    const schema = { anyOf: [{ type: 'string' }, { type: 'integer' }] }
    const v = generateValue(schema)
    expect(typeof v === 'string' || typeof v === 'number').toBe(true)
  })

  it('does not throw for allOf with __proto__ key (prototype pollution guard)', () => {
    const schema = {
      allOf: [
        { type: 'object', properties: { a: { type: 'string' } } },
        JSON.parse('{"__proto__":{"polluted":true}}'),
      ],
    }
    expect(() => generateValue(schema)).not.toThrow()
    expect({}.polluted).toBeUndefined()
  })

  it('generates email-format string for email key hint', () => {
    const v = generateValue({ type: 'string' }, 'email')
    expect(v).toMatch(/@/)
  })
})

/* ===========================
   decodeJwt
   =========================== */
describe('decodeJwt', () => {
  // A real JWT: header={"alg":"HS256","typ":"JWT"}, payload={"sub":"1234567890","name":"Alice","iat":1516239022}
  const VALID_JWT =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' +
    '.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsaWNlIiwiaWF0IjoxNTE2MjM5MDIyfQ' +
    '.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

  it('decodes header correctly', () => {
    const { header } = decodeJwt(VALID_JWT)
    expect(header.alg).toBe('HS256')
    expect(header.typ).toBe('JWT')
  })

  it('decodes payload correctly', () => {
    const { payload } = decodeJwt(VALID_JWT)
    expect(payload.sub).toBe('1234567890')
    expect(payload.name).toBe('Alice')
    expect(payload.iat).toBe(1516239022)
  })

  it('returns the raw signature string', () => {
    const { signature } = decodeJwt(VALID_JWT)
    expect(typeof signature).toBe('string')
    expect(signature.length).toBeGreaterThan(0)
  })

  it('throws for a string with no dots', () => {
    expect(() => decodeJwt('notajwt')).toThrow()
  })

  it('throws for only two parts', () => {
    expect(() => decodeJwt('header.payload')).toThrow()
  })

  it('throws for four parts', () => {
    expect(() => decodeJwt('a.b.c.d')).toThrow()
  })

  it('throws when header is not valid base64url JSON', () => {
    expect(() => decodeJwt('!!!.payload.sig')).toThrow()
  })

  it('handles base64url encoding with - and _ characters', () => {
    // The valid JWT above uses _ in the signature; header/payload use standard chars
    expect(() => decodeJwt(VALID_JWT)).not.toThrow()
  })

  it('trims whitespace around the token', () => {
    expect(() => decodeJwt('  ' + VALID_JWT + '  ')).not.toThrow()
  })
})

/* ===========================
   queryJson — JSONPath
   =========================== */
describe('queryJson — JSONPath', () => {
  const store = {
    $ref: 'top',
    limit: 10,
    books: [
      { title: 'A', price: 8,  stock: true,  'full name': 'x' },
      { title: 'B', price: 12, stock: false, isbn: null },
      { title: "C's", price: 22, stock: true },
    ],
    bike: { price: 100 },
  }
  const titles = path => queryJson(store, path)

  it('supports recursive descent in document order', () => {
    expect(queryJson(store, '$..price')).toEqual([8, 12, 22, 100])
    expect(queryJson(store, '$..books[0].title')).toEqual(['A'])
  })

  it('does not duplicate matches when descending through arrays', () => {
    expect(queryJson({ a: [[{ b: 1 }], { b: 2 }] }, '$..b')).toEqual([1, 2])
  })

  it('supports quoted keys, including escapes', () => {
    expect(titles("books[0]['full name']")).toBe('x')
    expect(queryJson({ 'a"b': 1, 'c\n': 2 }, '$["a\\"b"]')).toBe(1)
    expect(queryJson({ 'a"b': 1, 'c\n': 2 }, '$["c\\n"]')).toBe(2)
  })

  it('reads keys that start with $', () => {
    expect(titles('$ref')).toBe('top')
    expect(titles('$.$ref')).toBe('top')
  })

  it('supports negative indexes, slices and unions', () => {
    expect(titles('books[-1].price')).toBe(22)
    expect(queryJson([0, 1, 2, 3, 4], '[1:3]')).toEqual([1, 2])
    expect(queryJson([0, 1, 2, 3, 4], '[-2:]')).toEqual([3, 4])
    expect(queryJson([0, 1, 2, 3, 4], '[::2]')).toEqual([0, 2, 4])
    expect(queryJson([0, 1, 2, 3, 4], '[::-1]')).toEqual([4, 3, 2, 1, 0])
    expect(queryJson([0, 1, 2], '[0,2]')).toEqual([0, 2])
    expect(titles("books[0]['title','price']")).toEqual(['A', 8])
  })

  it('supports wildcards on objects', () => {
    expect(queryJson({ a: 1, b: 2 }, '$.*')).toEqual([1, 2])
  })

  it('filters with comparisons and logic', () => {
    expect(titles('$.books[?(@.price < 10)].title')).toEqual(['A'])
    expect(titles('books[?(@.price > 10 && @.stock == true)].title')).toEqual(["C's"])
    expect(titles('books[?@.price==8||@.price==12].title')).toEqual(['A', 'B'])
    expect(titles("books[?(@.title == 'C\\'s')].price")).toEqual([22])
    expect(titles('books[?(!(@.stock == true))].title')).toEqual(['B'])
    expect(titles('books[?(@.price > $.limit)].title')).toEqual(['B', "C's"])
    expect(titles('$..[?(@.price >= 100)].price')).toEqual([100])
  })

  it('treats a bare path in a filter as an existence check', () => {
    expect(titles('books[?(@.isbn)].title')).toEqual(['B'])
    expect(titles('books[?(!@.isbn)].title')).toEqual(['A', "C's"])
  })

  it('returns an empty array when a filter matches nothing', () => {
    expect(titles('books[?(@.price > 999)].title')).toEqual([])
  })

  it('filters arrays of primitives', () => {
    expect(queryJson([1, 5, 9], '[?(@ > 4)]')).toEqual([5, 9])
  })

  it('skips elements that lack a key after a wildcard', () => {
    expect(titles('books[*].isbn')).toEqual([null])
    expect(() => titles('books[*].nope')).toThrow()
  })

  it('does not expose inherited properties', () => {
    expect(() => queryJson({}, 'constructor')).toThrow()
  })

  it('rejects malformed paths', () => {
    for (const bad of ['books[', 'books[abc]', 'books[?(@.price <)]', "books['x]", 'books[?(1)]', 'books[::0]']) {
      expect(() => titles(bad), bad).toThrow()
    }
  })
})

/* ===========================
   generateSchema
   =========================== */
describe('generateSchema', () => {
  it('infers types, formats and required keys', () => {
    const schema = generateSchema({ id: 1, score: 1.5, ok: true, none: null, email: 'a@b.co', at: '2024-01-02T03:04:05Z' })
    expect(schema.$schema).toContain('2020-12')
    expect(schema.type).toBe('object')
    expect(schema.properties).toEqual({
      id: { type: 'integer' }, score: { type: 'number' }, ok: { type: 'boolean' }, none: { type: 'null' },
      email: { type: 'string', format: 'email' }, at: { type: 'string', format: 'date-time' },
    })
    expect(schema.required).toEqual(['id', 'score', 'ok', 'none', 'email', 'at'])
  })

  it('merges array elements and only requires shared keys', () => {
    const { items } = generateSchema([{ a: 1, b: 'x' }, { a: 2.5 }])
    expect(items.properties.a).toEqual({ type: 'number' })
    expect(items.required).toEqual(['a'])
  })

  it('handles mixed and empty arrays', () => {
    expect(generateSchema([1, 'a', null]).items).toEqual({ type: ['integer', 'string', 'null'] })
    expect(generateSchema([])).not.toHaveProperty('items')
  })

  it('drops a format that not every string shares', () => {
    expect(generateSchema(['2024-01-02', 'soon']).items).toEqual({ type: 'string' })
  })

  it('honours its options', () => {
    const schema = generateSchema({ email: 'a@b.co' }, { required: false, formats: false })
    expect(schema).not.toHaveProperty('required')
    expect(schema.properties.email).toEqual({ type: 'string' })
  })

  it('keeps a __proto__ key as plain data', () => {
    const schema = generateSchema(JSON.parse('{"__proto__":{"x":1}}'))
    expect(Object.hasOwn(schema.properties, '__proto__')).toBe(true)
  })

  it('produces a schema that its own sample passes', () => {
    const sample = { users: [{ id: 1, tags: ['a'], meta: null }, { id: 2.5, tags: [], meta: { k: [1, { z: 'q' }] } }] }
    expect(validate(sample, generateSchema(sample))).toEqual([])
  })
})

/* ===========================
   jsonToSql
   =========================== */
describe('jsonToSql', () => {
  it('builds one INSERT with the union of keys', () => {
    expect(jsonToSql([{ id: 1, name: 'A' }, { id: 2, ok: true }], { table: 'users' })).toBe(
      'INSERT INTO "users" ("id", "name", "ok") VALUES\n  (1, \'A\', NULL),\n  (2, NULL, TRUE);'
    )
  })

  it('accepts a single object', () => {
    expect(jsonToSql({ a: null })).toContain('VALUES\n  (NULL);')
  })

  it('escapes strings and identifiers for each dialect', () => {
    const row = { 'a"`]b': "O'R\\x" }
    expect(jsonToSql(row, { dialect: 'postgres' })).toMatch(/"a""`\]b"[^]*'O''R\\x'/)
    expect(jsonToSql(row, { dialect: 'sqlite' })).toContain("'O''R\\x'")
    expect(jsonToSql(row, { dialect: 'mysql' })).toContain("`a\"``]b`")
    expect(jsonToSql(row, { dialect: 'mysql' })).toContain("'O''R\\\\x'")
    expect(jsonToSql(row, { dialect: 'sqlserver' })).toContain('[a"`]]b]')
    expect(jsonToSql(row, { dialect: 'sqlserver' })).toContain("N'O''R\\x'")
  })

  it('writes booleans as 1 and 0 where needed', () => {
    expect(jsonToSql({ a: true, b: false }, { dialect: 'sqlite' })).toContain('(1, 0)')
  })

  it('stores nested values as JSON text', () => {
    expect(jsonToSql({ tags: ["it's"] })).toContain(`'["it''s"]'`)
  })

  it('infers column types for CREATE TABLE', () => {
    const sql = jsonToSql([{ i: 1, f: 1, b: true, j: [], s: 'x', m: 1, n: null }, { f: 1.5, m: 'x' }], { createTable: true, table: 'app.t' })
    expect(sql).toContain('CREATE TABLE "app"."t" (\n  "i" BIGINT,\n  "f" DOUBLE PRECISION,\n  "b" BOOLEAN,\n  "j" JSONB,\n  "s" TEXT,\n  "m" TEXT,\n  "n" TEXT\n);')
  })

  it('splits inserts at 1000 rows', () => {
    const sql = jsonToSql(Array.from({ length: 1001 }, (_, id) => ({ id })))
    expect(sql.match(/INSERT INTO/g)).toHaveLength(2)
  })

  it('rejects input that is not made of objects', () => {
    for (const bad of [[], [1], [[1]], null, 'x', [{}]]) expect(() => jsonToSql(bad)).toThrow()
  })
})

/* ===========================
   signJwt
   =========================== */
describe('signJwt', () => {
  const pem = der => `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...new Uint8Array(der)))}\n-----END PRIVATE KEY-----`
  const bytes = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

  it('matches the well-known HS256 example token', async () => {
    const token = await signJwt({ sub: '1234567890', name: 'John Doe', iat: 1516239022 }, 'your-256-bit-secret')
    expect(token).toBe('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')
  })

  it('round-trips unicode through decodeJwt', async () => {
    const payload = { name: 'Zoë 日本' }
    expect(decodeJwt(await signJwt(payload, 's')).payload).toEqual(payload)
  })

  it('accepts a Base64 secret', async () => {
    expect(await signJwt({ a: 1 }, btoa('secret'), { secretIsBase64: true })).toBe(await signJwt({ a: 1 }, 'secret'))
  })

  const rsa = { modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
  it.each([
    ['RS256', { name: 'RSASSA-PKCS1-v1_5', ...rsa }, { name: 'RSASSA-PKCS1-v1_5' }],
    ['PS256', { name: 'RSA-PSS', ...rsa }, { name: 'RSA-PSS', saltLength: 32 }],
    ['ES256', { name: 'ECDSA', namedCurve: 'P-256' }, { name: 'ECDSA', hash: 'SHA-256' }],
    ['ES384', { name: 'ECDSA', namedCurve: 'P-384' }, { name: 'ECDSA', hash: 'SHA-384' }],
    ['EdDSA', { name: 'Ed25519' }, { name: 'Ed25519' }],
  ])('signs %s tokens that the public key verifies', async (alg, keyAlg, verifyAlg) => {
    const pair = await crypto.subtle.generateKey(keyAlg, true, ['sign', 'verify'])
    const keys = [
      pem(await crypto.subtle.exportKey('pkcs8', pair.privateKey)),
      JSON.stringify({ ...await crypto.subtle.exportKey('jwk', pair.privateKey), use: 'sig', alg }),
    ]
    for (const key of keys) {
      const [h, p, sig] = (await signJwt({ a: 1 }, key, { alg })).split('.')
      expect(decodeJwt(`${h}.${p}.${sig}`).header).toEqual({ alg, typ: 'JWT' })
      expect(await crypto.subtle.verify(verifyAlg, pair.publicKey, bytes(sig), new TextEncoder().encode(`${h}.${p}`))).toBe(true)
    }
  })

  it('gives clear errors for bad input', async () => {
    await expect(signJwt([1], 's')).rejects.toThrow('JSON object')
    await expect(signJwt({}, '')).rejects.toThrow('Enter a secret')
    await expect(signJwt({}, 's', { alg: 'none' })).rejects.toThrow('Unsupported algorithm')
    await expect(signJwt({}, 'junk', { alg: 'RS256' })).rejects.toThrow('Could not read the private key')
    await expect(signJwt({}, '-----BEGIN RSA PRIVATE KEY-----', { alg: 'RS256' })).rejects.toThrow('openssl')
  })
})

/* ===========================
   JSON Viewer helpers
   =========================== */
describe('formatPath', () => {
  it('writes paths that queryJson resolves', () => {
    const data = { users: [{ 'full "name"': 'A' }], '': 1, 'x.y': 2 }
    for (const keys of [['users', 0, 'full "name"'], [''], ['x.y'], ['users']]) {
      const expected = keys.reduce((v, k) => v[k], data)
      expect(queryJson(data, formatPath(keys))).toEqual(expected)
    }
    expect(formatPath(['users', 0, 'full "name"'])).toBe('$.users[0]["full \\"name\\""]')
    expect(formatPath([])).toBe('$')
  })
})

describe('findMatches', () => {
  const data = { Name: 'bob', list: [{ bobcat: 1 }, 'x'], n: null }

  it('matches keys and values, ignoring case', () => {
    expect(findMatches(data, 'BOB')).toEqual([['Name'], ['list', 0, 'bobcat']])
    expect(findMatches(data, 'null')).toEqual([['n']])
  })

  it('stops at the limit', () => {
    expect(findMatches(['a', 'a', 'a'], 'a', 2)).toHaveLength(2)
  })
})

/* ===========================
   matchTools
   =========================== */
describe('matchTools', () => {
  const ids = query => matchTools(tools, query).map(t => t.id)

  it('returns every tool for an empty query', () => {
    expect(matchTools(tools, '  ')).toHaveLength(tools.length)
  })

  it('matches names, ignoring case and extra spaces', () => {
    expect(ids('  jwt  DECODER ')).toEqual(['jwt-decode'])
  })

  it('needs every word to match, in any order', () => {
    expect(ids('csv json convert')).toEqual(['json-to-csv', 'csv-to-json'])
  })

  it.each([
    ['beautify', 'format-json'], ['compare', 'json-diff'], ['jsonpath', 'json-query'],
    ['mysql', 'json-to-sql'], ['tree', 'json-viewer'], ['fake', 'mock-json'], ['yml', 'json-to-yaml'],
  ])('finds "%s" by what people call it', (query, id) => {
    expect(ids(query)[0]).toBe(id)
  })

  it('returns nothing when no tool fits', () => {
    expect(ids('zzz')).toEqual([])
  })
})

/* ===========================
   JSON Studio
   =========================== */
describe('parseDocument', () => {
  it('parses a normal document', () => {
    expect(parseDocument('{\n"a": 1\n}')).toEqual({ data: { a: 1 }, lines: false })
  })

  it('parses JSON Lines, with blank lines and CRLF', () => {
    expect(parseDocument('{"a":1}\r\n\r\n{"a":2}\r\n')).toEqual({ data: [{ a: 1 }, { a: 2 }], lines: true })
  })

  it('ignores a byte order mark', () => {
    expect(parseDocument('\uFEFF{"a":1}').data).toEqual({ a: 1 })
  })

  it('reports the line of a JSON Lines error', () => {
    const raw = '{"a":1}\n{"a":}\n{"a":3}'
    const { error } = parseDocument(raw)
    expect(error).toMatchObject({ line: 2, col: 6 })
    expect(raw[error.pos]).toBe('}')
  })

  it('reports the position of an error in a normal document', () => {
    expect(parseDocument('{\n  "a": 1,\n}').error).toMatchObject({ line: 3, col: 1 })
  })
})

describe('jsonStats', () => {
  it('counts keys, objects, arrays and depth', () => {
    expect(jsonStats({ a: [1, { b: 2 }], c: null })).toEqual({ depth: 3, keys: 3, objects: 2, arrays: 1 })
  })

  it('gives a primitive depth 0', () => {
    expect(jsonStats('x')).toEqual({ depth: 0, keys: 0, objects: 0, arrays: 0 })
  })
})

describe('findTable', () => {
  it('uses a top-level array', () => {
    expect(findTable([{ a: 1 }])).toEqual({ path: [], rows: [{ a: 1 }] })
  })

  it('prefers the array closest to the top', () => {
    const data = { x: { deep: [{ no: 1 }] }, tags: ['a'], users: [{ id: 1 }] }
    expect(findTable(data)).toEqual({ path: ['users'], rows: [{ id: 1 }] })
  })

  it('returns null without an array of objects', () => {
    expect(findTable({ a: [1, 2], b: [], c: [{ d: 1 }, 2] })).toBeNull()
  })
})

describe('flattenRow', () => {
  it('flattens objects at any depth and keeps arrays as JSON', () => {
    expect({ ...flattenRow({ a: { b: { c: 1 } }, d: [1, 2], e: {}, f: null }) })
      .toEqual({ 'a.b.c': 1, d: '[1,2]', e: '{}', f: null })
  })

  it('keeps a __proto__ key as data', () => {
    const flat = flattenRow(JSON.parse('{"__proto__": 1}'))
    expect(Object.keys(flat)).toEqual(['__proto__'])
  })
})

describe('toJsonLines', () => {
  it('writes one item per line and can be read back', () => {
    const data = [{ a: 'x\ny' }, 2]
    expect(toJsonLines(data)).toBe('{"a":"x\\ny"}\n2')
    expect(parseDocument(toJsonLines(data)).data).toEqual(data)
  })

  it('writes a single line for an object', () => {
    expect(toJsonLines({ a: 1 })).toBe('{"a":1}')
  })
})

/* ===========================
   Mock Generator: fields, rows and TypeScript
   =========================== */
describe('generateValue — limits and nulls', () => {
  it('lets limits in the schema beat a guess from the name', () => {
    for (let i = 0; i < 50; i++) {
      const age = generateValue({ type: 'integer', minimum: 1, maximum: 5 }, 'age')
      expect(age).toBeGreaterThanOrEqual(1)
      expect(age).toBeLessThanOrEqual(5)
    }
  })

  it('never goes below a minimum larger than the default maximum', () => {
    for (let i = 0; i < 50; i++) {
      expect(generateValue({ type: 'integer', minimum: 5000 })).toBeGreaterThanOrEqual(5000)
      expect(generateValue({ type: 'number', minimum: 5000 })).toBeGreaterThanOrEqual(5000)
    }
  })

  it('follows x-nullRate', () => {
    expect(generateValue({ type: 'string', 'x-nullRate': 1 })).toBeNull()
    expect(generateValue({ type: 'string', 'x-nullRate': 0 })).not.toBeNull()
  })
})

describe('fieldsToSchema and generateRows', () => {
  it('generates rows that validate against the schema, for every field type', () => {
    const fields = Object.keys(FIELD_TYPES).map(type => ({ name: `f_${type}`, type, options: 'a, b', nullRate: 0.3 }))
    const schema = fieldsToSchema(fields)
    for (const row of generateRows(schema, 100)) expect(validate(row, schema)).toEqual([])
  })

  it('counts row numbers from 1', () => {
    const schema = fieldsToSchema([{ name: 'id', type: 'row' }])
    expect(generateRows(schema, 3)).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
  })

  it('fills in the open end of a range', () => {
    const { properties } = fieldsToSchema([
      { name: 'a', type: 'integer', min: '500' },
      { name: 'b', type: 'integer', max: '-5' },
    ])
    expect(properties.a).toMatchObject({ minimum: 500, maximum: 500 })
    expect(properties.b).toMatchObject({ minimum: -5, maximum: -5 })
  })

  it.each([
    ['no fields', [], /at least one/],
    ['an empty name', [{ name: ' ', type: 'uuid' }], /needs a name/],
    ['a repeated name', [{ name: 'a', type: 'uuid' }, { name: 'a', type: 'city' }], /Two fields/],
    ['a reversed range', [{ name: 'a', type: 'price', min: '9', max: '1' }], /above its maximum/],
    ['a range without whole numbers', [{ name: 'a', type: 'integer', min: '1.2', max: '1.8' }], /no whole number/],
    ['a choice without options', [{ name: 'a', type: 'enum', options: ' , ' }], /needs some choices/],
  ])('rejects %s', (_, fields, message) => {
    expect(() => fieldsToSchema(fields)).toThrow(message)
  })
})

describe('rowsToTypeScript', () => {
  it('covers nulls, missing keys, nesting and mixed arrays', () => {
    const ts = rowsToTypeScript([{ id: 1, tags: ['a', 2], 'x-y': { z: true } }, { id: null, tags: [] }])
    expect(ts).toContain([
      'export interface Row {',
      '  id: number | null;',
      '  tags: (string | number)[];',
      '  "x-y"?: {',
      '    z: boolean;',
      '  };',
      '}',
    ].join('\n'))
    expect(ts).toContain('export const data: Row[] = [')
  })

  it('uses a type alias for rows that are not objects', () => {
    expect(rowsToTypeScript(['a', 1])).toContain('export type Row = string | number\n')
  })
})

/* ===========================
   Undo
   =========================== */
describe('undo', () => {
  const undoButton = () => document.querySelector('.toast-undo .toast-action')
  const pressUndo = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true }))

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = `
      <div id="root"><div class="tool-view">
        <textarea id="a"></textarea><input type="text" id="b"><button id="x-clear"></button>
      </div></div>
      <div id="toast-container"></div>`
  })
  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('runs once, by button or keyboard', () => {
    const undo = vi.fn()
    showUndo('Cleared', undo)
    undoButton().click()
    pressUndo()
    expect(undo).toHaveBeenCalledTimes(1)
    showUndo('Cleared', undo)
    pressUndo()
    expect(undo).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['time runs out', () => vi.advanceTimersByTime(10000)],
    ['the person types', () => document.dispatchEvent(new Event('input'))],
  ])('ends when %s', (_, act) => {
    const undo = vi.fn()
    showUndo('Cleared', undo)
    act()
    pressUndo()
    expect(undo).not.toHaveBeenCalled()
    expect(undoButton()).toBeNull()
  })

  it('replaces an earlier offer', () => {
    const [first, second] = [vi.fn(), vi.fn()]
    showUndo('One', first)
    showUndo('Two', second)
    pressUndo()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('restores only the fields a Clear button emptied', () => {
    const [a, b, clear] = ['a', 'b', 'x-clear'].map(id => document.getElementById(id))
    initUndoClear(document.getElementById('root'))
    clear.addEventListener('click', () => { a.value = '' })

    clear.click()
    expect(undoButton()).toBeNull()   // nothing to bring back

    a.value = '{"x":1}'
    b.value = 'kept'
    clear.click()
    b.value = 'changed'
    undoButton().click()
    expect(a.value).toBe('{"x":1}')
    expect(b.value).toBe('changed')
  })
})

/* ===========================
   jsonToYaml — layout
   =========================== */
describe('jsonToYaml — layout', () => {
  it('lines up every key of an object in a list', () => {
    expect(jsonToYaml({ users: [{ id: 1, tags: ['a', 'b'] }, { id: 2, at: { x: 1 } }] })).toBe([
      'users:',
      '  - id: 1',
      '    tags:',
      '      - a',
      '      - b',
      '  - id: 2',
      '    at:',
      '      x: 1',
    ].join('\n'))
  })

  it('writes lists inside lists, and empty values, inline with the dash', () => {
    expect(jsonToYaml([[1, 2], [], {}, { a: {}, b: [] }])).toBe('- - 1\n  - 2\n- []\n- {}\n- a: {}\n  b: []')
  })

  it.each([
    ['a\nb', '"a\\nb"'],
    ['a\tb', '"a\\tb"'],
    ['"q"', `'"q"'`],
    ["'q", `"'q"`],
    ['+1', "'+1'"],
    ['.5', "'.5'"],
    ["it's", "it's"],
  ])('writes the string %j as %s', (value, yaml) => {
    expect(jsonToYaml(value)).toBe(yaml)
  })
})

/* ===========================
   Home page
   =========================== */
describe('home page', () => {
  it('has a different icon for every tool', () => {
    const drawn = tools.map(t => icon(t.id))
    expect(new Set(drawn).size).toBe(tools.length)
    expect(() => icon('missing')).toThrow(/No icon/)
  })

  it('has a sample that every view can show', () => {
    const { data } = parseDocument(SAMPLE)
    expect(findTable(data).rows).toHaveLength(6)
    expect(parseYaml(jsonToYaml(data))).toEqual(data)
  })
})

/* ===========================
   parseYaml — config file syntax
   =========================== */
describe('parseYaml — config file syntax', () => {
  it.each([
    ['a list level with its key', 'users:\n- id: 1\n  name: Ada\n- id: 2\nlast: x', { users: [{ id: 1, name: 'Ada' }, { id: 2 }], last: 'x' }],
    ['lists inside lists', '- - 1\n  - 2\n- - 3', [[1, 2], [3]]],
    ['inline lists and objects', 'a: [1, two, "x, y"]\nb: {c: 1, d: }', { a: [1, 'two', 'x, y'], b: { c: 1, d: null } }],
    ['inline values over several lines', 'a: [\n  1, # one\n  2,\n]\nb: 3', { a: [1, 2], b: 3 }],
    ['a pair inside an inline list', '[a: 1, b]', [{ a: 1 }, 'b']],
    ['block text', 'a: |\n  one\n    two\n\n  three\nb: 1', { a: 'one\n  two\n\nthree\n', b: 1 }],
    ['folded text', 'a: >\n  one\n  two\n\n  three\nb: 1', { a: 'one two\nthree\n', b: 1 }],
    ['trimmed and kept line breaks', 'a: |-\n  x\n\nb: |+\n  y\n\nc: 1', { a: 'x', b: 'y\n\n', c: 1 }],
    ['block text with a set indentation', 'a: |2\n    x\n  y\n', { a: '  x\ny\n' }],
    ['a # inside text and block text', 'a: x#y # note\nb: |\n  # kept\n', { a: 'x#y', b: '# kept\n' }],
    ['plain and quoted text over several lines', 'a: one\n  two\n\n  three\nb: "x\n  y\\\n  z"', { a: 'one two\nthree', b: 'x yz' }],
    ['escapes', 'a: "\\u00e9\\x41\\U0001F600\\\\n"', { a: 'éA😀\\n' }],
    ['quoted keys', "'k: 1': a\n\"b\\tc\": d", { 'k: 1': 'a', 'b\tc': 'd' }],
    ['anchors, aliases and merges', 'base: &b\n  x: 1\n  y: 2\nc:\n  <<: *b\n  y: 3', { base: { x: 1, y: 2 }, c: { y: 3, x: 1 } }],
    ['type tags', 'a: !!str 12\nb: !!int "3"', { a: '12', b: 3 }],
    ['a header and Windows line endings', '%YAML 1.2\r\n---\r\na: 1\r\n...\r\n', { a: 1 }],
    ['numbers', 'a: 1e3\nb: +2\nc: .5', { a: 1000, b: 2, c: 0.5 }],
    ['nothing but a comment', '# hi', null],
  ])('reads %s', (_, yaml, value) => {
    expect(parseYaml(yaml)).toEqual(value)
  })

  it('keeps a key named __proto__', () => {
    expect(Object.keys(parseYaml('__proto__: 1'))).toEqual(['__proto__'])
  })

  it.each([
    ['a: 1\na: 2', /^Line 2: the key "a" appears twice/],
    ['a: 1\n  b: 2', /^Line 2: this line's indentation/],
    ['a:\n   b: 1\n  c: 2', /^Line 3: this line's indentation/],
    ['a:\n\tb: 1', /^Line 2: use spaces, not tabs/],
    ['a: b: c', /^Line 1: .*quotes/],
    ['x: 1\na: [1, 2', /^Line 2: this \[ is never closed/],
    ['a: "x', /^Line 1: this " is never closed/],
    ['a: "C:\\dir"', /^Line 1: \\d isn't an escape/],
    ['a: 1\n- b', /^Line 2: expected "key: value"/],
    ['a: *nope', /^Line 1: nothing above is named/],
    ['a: !Ref b', /^Line 1: the tag !Ref/],
    ['a: @x', /^Line 1: text starting with @/],
    ['a: 1\n---\nb: 2', /^Line 2: a second document/],
    ['? a\n: b', /^Line 1: keys written with/],
  ])('refuses %j and names the line', (yaml, message) => {
    expect(() => parseYaml(yaml)).toThrow(message)
  })
})

/* ===========================
   plural and statsHTML
   =========================== */
describe('counts', () => {
  it('matches the noun to the number', () => {
    expect(plural(1, 'line')).toBe('1 line')
    expect(plural(0, 'line')).toBe('0 lines')
    expect(plural(2, 'property', 'properties')).toBe('2 properties')
  })

  it('counts characters and lines', () => {
    expect(statsHTML('')).toBe('<span>0 chars</span>')
    expect(statsHTML('a')).toBe('<span>1 char</span><span>1 line</span><span>1 B</span>')
    expect(statsHTML('a\nb')).toContain('2 lines')
  })
})

/* ===========================
   Long whole numbers
   =========================== */
describe('long whole numbers', () => {
  const ID = '12345678901234567890'
  const text = `{"id":${ID},"list":[-${ID},1],"deep":{"at":9007199254740993},"s":"${ID}"}`
  const data = parseJson(text)

  it('keeps every digit through parseJson and stringifyJson', () => {
    expect(data.id).toBe(12345678901234567890n)
    expect(stringifyJson(data)).toBe(text)
    expect(stringifyJson({ a: [data.id] }, 2)).toBe(`{\n  "a": [\n    ${ID}\n  ]\n}`)
  })

  it('leaves everything else as JSON.parse and JSON.stringify do', () => {
    const plain = '{"a":9007199254740991,"b":1.5,"c":1e21,"d":[true,null,"x"],"e":0.12345678901234567890}'
    expect(parseJson(plain)).toEqual(JSON.parse(plain))
    expect(stringifyJson(JSON.parse(plain), '\t')).toBe(JSON.stringify(JSON.parse(plain), null, '\t'))
    expect(() => parseJson(`{"a":${ID},}`)).toThrow(SyntaxError)
    const loop = {}
    loop.self = loop
    expect(() => stringifyJson(loop)).toThrow(TypeError)
  })

  it('does not touch digits inside strings and keys', () => {
    const tricky = String.raw`{"${ID}":"a \"${ID}\" b","x\\":"\\\\","y":${ID},"__proto__":${ID}}`
    expect(stringifyJson(parseJson(tricky))).toBe(tricky)
  })

  it('reads numbers from text', () => {
    expect(toNumber(ID)).toBe(12345678901234567890n)
    expect(toNumber('0xffffffffffffffff')).toBe(18446744073709551615n)
    expect(toNumber('42')).toBe(42)
    expect(toNumber('1e21')).toBe(1e21)
    expect(toNumber('x')).toBeNaN()
    expect([1, 1n, '1', null].map(isNumber)).toEqual([true, true, false, false])
  })

  it('survives every converter', () => {
    const rows = [{ id: data.id, deep: { m: data.id } }]
    expect(jsonToYaml(rows)).toBe(`- id: ${ID}\n  deep:\n    m: ${ID}`)
    expect(parseYaml(jsonToYaml(rows))).toEqual(rows)
    expect(csvToJson(jsonToCsv(rows))[0].id).toBe(data.id)
    expect(csvToJson('a\nInfinity')).toEqual([{ a: 'Infinity' }])
    expect(xmlToJson(jsonToXml(rows[0])).id).toBe(data.id)
    expect(jsonToXml(rows[0])).toContain(`<id>${ID}</id>`)
    expect(jsonToMarkdownTable(rows)).toContain(`| ${ID} | {"m":${ID}} |`)
    expect(jsonToTypeScript(rows[0])).toContain('id: number;')
    expect(stringifyJson(sortKeys(data))).toContain(`"id":${ID}`)
    expect(omitKeys(data, ['list']).id).toBe(data.id)
    expect(generateSchema(data).properties.id).toEqual({ type: 'integer' })
  })

  it('compares them exactly', () => {
    const diffs = []
    computeDiff(parseJson(`{"a":${ID}}`), parseJson('{"a":12345678901234567891}'), '', diffs)
    expect(diffs).toHaveLength(1)
    const list = parseJson(`[{"id":${ID}},{"id":12345678901234567891},{"id":5}]`)
    expect(queryJson(list, `$[?(@.id == ${ID})]`)).toEqual([{ id: data.id }])
    expect(queryJson(list, '$[?(@.id > 5)]')).toHaveLength(2)
  })

  it('validates them against a schema', () => {
    const check = schema => validate(data.id, schema, '$').length
    expect(check({ type: 'integer', minimum: 1, multipleOf: 10, const: data.id })).toBe(0)
    expect(check({ multipleOf: 7 })).toBe(1)
    expect(check({ multipleOf: 0.5 })).toBe(0)
    expect(check({ maximum: 100 })).toBe(1)
  })

  it('picks SQL types that hold them', () => {
    const sql = (value, dialect) => jsonToSql([{ v: value }, { v: 1 }], { dialect, createTable: true })
    expect(sql(9007199254740993n, 'postgres')).toMatch(/"v" BIGINT[^]*\(9007199254740993\)/)
    expect(sql(data.id, 'postgres')).toMatch(new RegExp(`"v" NUMERIC[^]*\\(${ID}\\)`))
    expect(sql(data.id, 'mysql')).toContain('DECIMAL(65)')
    expect(sql(data.id, 'sqlserver')).toContain('DECIMAL(38)')
    expect(sql(data.id, 'sqlite')).toMatch(new RegExp(`"v" TEXT[^]*\\('${ID}'\\)`))
  })

  it('works as limits and constants for mock data', () => {
    expect(generateValue({ const: data.id })).toBe(data.id)
    expect(isNumber(generateValue({ type: 'integer', minimum: 1, maximum: data.id }))).toBe(true)
    expect(isNumber(generateValue({ type: 'number', maximum: data.id }))).toBe(true)
  })

  it('refuses YAML numbers that JSON has no way to write', () => {
    expect(() => parseYaml('a: 1\nb: .inf')).toThrow(/^Line 2: JSON can't hold/)
    expect(() => parseYaml('a: 1e999')).toThrow(/^Line 1: JSON can't hold/)
  })
})

/* ===========================
   numberOrText
   =========================== */
describe('numberOrText', () => {
  it.each(['02134', '007', '-01', '00', '00.5', '+15551234567', '0x10', '1.', '.', '-', '', ' ', 'e5', '1e999', 'Infinity', '1,000', '555-1234'])('keeps %j as text', (text) => {
    expect(numberOrText(text)).toBe(text)
  })

  it.each([['0', 0], ['42', 42], ['-7', -7], ['0.5', 0.5], ['.5', 0.5], ['-.5', -0.5], ['1.50', 1.5], ['1e3', 1000], [' 12 ', 12], ['12345678901234567890', 12345678901234567890n]])('reads %j as a number', (text, number) => {
    expect(numberOrText(text)).toBe(number)
  })

  it('keeps leading zeros in CSV and XML', () => {
    expect(csvToJson('zip,n\n02134,5')).toEqual([{ zip: '02134', n: 5 }])
    expect(xmlToJson('<r><zip>02134</zip><n>5</n></r>')).toEqual({ zip: '02134', n: 5 })
    expect(csvToJson(jsonToCsv([{ zip: '02134' }]))).toEqual([{ zip: '02134' }])
  })
})
