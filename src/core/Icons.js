/* ============================================
   Icons.js — One line-drawn icon per tool, on a 24 × 24 grid
   ============================================ */

// Converters show the other format above an arrow: right leaves JSON, left arrives
const FROM_JSON = '<path d="M5 19h14M16 16.5l3 2.5-3 2.5"/>'
const TO_JSON   = '<path d="M19 19H5M8 16.5 5 19l3 2.5"/>'
const CSV  = '<rect x="4" y="3" width="16" height="10.5" rx="1.5"/><path d="M4 8.25h16M12 3v10.5"/>'
const YAML = '<path d="M4 4h7M8 8.5h1M12.5 8.5H20M8 13h1M12.5 13H17"/>'
const XML  = '<path d="M8 4 3.5 8.25 8 12.5M16 4l4.5 4.25L16 12.5M13.25 3.5l-2.5 9.5"/>'
const DOC  = '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4"/>'
const LOCK = '<rect x="5" y="11" width="14" height="10" rx="2"/>'

const ICONS = {
  // Essentials
  'format-json':    '<path d="M4 6h10M8 10h12M8 14h9M4 18h10"/>',
  'minify-json':    '<path d="M4 12h16M12 3v6M9 6.5 12 9l3-2.5M12 21v-6M9 17.5l3-2.5 3 2.5"/>',
  'sort-keys':      '<path d="M7 5v14M4 16l3 3 3-3M13 6h8M13 12h5M13 18h3"/>',
  'repair-json':    '<rect x="2.5" y="7.5" width="19" height="9" rx="4.5" transform="rotate(-45 12 12)"/><path d="M12 10v.01M14 12v.01M12 14v.01M10 12v.01"/>',
  'escape-json':    '<path d="M4.5 5v4M8.5 5v4M12 5l7.5 14"/>',
  'json-viewer':    '<path d="M4 4h6M7 4v14.5h4M7 11h4M14 11h6M14 18.5h6"/>',
  'json-studio':    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M15.5 9H18M15.5 13H18M6 9h3M6 13h1.5"/>',
  // Convert
  'json-to-csv':    CSV + FROM_JSON,
  'csv-to-json':    CSV + TO_JSON,
  'json-to-yaml':   YAML + FROM_JSON,
  'yaml-to-json':   YAML + TO_JSON,
  'json-to-xml':    XML + FROM_JSON,
  'xml-to-json':    XML + TO_JSON,
  'json-to-ts':     '<path d="M4 4h7M7.5 4v9M19.5 5.2C18 3.6 14.5 3.6 14.5 6c0 2.6 5 2 5 4.7 0 2.7-3.8 2.8-5.5 1"/>' + FROM_JSON,
  'json-to-table':  '<path d="M3.5 13V4l4 5 4-5v9M17.5 4v9M14.5 10l3 3 3-3"/>' + FROM_JSON,
  'json-to-sql':    '<ellipse cx="12" cy="5" rx="7" ry="2.25"/><path d="M5 5v6.25c0 1.25 3.1 2.25 7 2.25s7-1 7-2.25V5"/>' + FROM_JSON,
  // Analyze & Transform
  'json-merge':     '<path d="M6 4v3c0 4 6 4 6 8v5M18 4v3c0 4-6 4-6 8M9 17l3 3 3-3"/>',
  'json-diff':      '<path d="M4 8h6M7 5v6M14 16h6M17.5 4l-11 16"/>',
  'json-schema':    DOC + '<path d="m9 14 2 2 4-4"/>',
  'schema-gen':     DOC + '<path d="M12 11v6M9 14h6"/>',
  'flatten-json':   '<path d="M4 19h16M12 4v10M8.5 10.5 12 14l3.5-3.5"/>',
  'unflatten-json': '<path d="M4 19h16M12 14V4M8.5 7.5 12 4l3.5 3.5"/>',
  'json-query':     '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  'base64-json':    '<rect x="4" y="4" width="5" height="7" rx="2.5"/><path d="m14.5 5.5 2-1.5v7M5 14.5 7 13v7"/><rect x="14" y="13" width="5" height="7" rx="2.5"/>',
  'remove-nulls':   '<circle cx="12" cy="12" r="8"/><path d="m6.5 17.5 11-11"/>',
  'pick-omit':      '<rect x="4" y="4" width="5" height="5" rx="1" fill="currentColor"/><rect x="4" y="15" width="5" height="5" rx="1"/><path d="M13 6.5h7M13 17.5h7"/>',
  'mock-json':      '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01"/>',
  'jwt-decode':     LOCK + '<path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
  'jwt-encode':     LOCK + '<path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>',
  // About
  fast:             '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  private:          LOCK + '<path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  code:             '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  keyboard:         '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10v.01M10 10v.01M14 10v.01M17.5 10v.01M8 14h8"/>',
}

/**
 * The SVG for a tool, by its id. Icons take the color of the text around them
 * and are hidden from screen readers, as a name always sits beside them.
 * @param {string} id
 * @returns {string}
 */
export function icon(id) {
  if (!ICONS[id]) throw new Error(`No icon drawn for "${id}"`)
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`
}
