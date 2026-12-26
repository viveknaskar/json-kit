/* ============================================
   App.js — SPA shell with routing and HTML rendering
   ============================================ */

import { initToolSearch } from './ToolSearch.js'
import { initHeroDemo } from './HeroDemo.js'
import { icon } from './Icons.js'
import { initUndoClear } from './UndoClear.js'

// `keywords` holds extra search terms that aren't in the name or description
export const tools = [
  // Essentials
  { id: 'format-json',    name: 'Format & Validate',  desc: 'Prettify JSON and detect errors with line numbers', category: 'essentials', keywords: 'beautify pretty print indent lint check syntax' },
  { id: 'minify-json',    name: 'Minify JSON',         desc: 'Compress JSON by removing all whitespace', category: 'essentials', keywords: 'compact shrink' },
  { id: 'sort-keys',      name: 'Sort Keys',           desc: 'Sort all JSON object keys alphabetically', category: 'essentials', keywords: 'order alphabetize' },
  { id: 'repair-json',    name: 'Repair JSON',         desc: 'Fix trailing commas, single quotes, unquoted keys and comments', category: 'essentials', keywords: 'fix broken invalid' },
  { id: 'escape-json',    name: 'Escape / Unescape',   desc: 'Escape a string for use inside JSON, or unescape it back', category: 'essentials', keywords: 'stringify quotes' },
  { id: 'json-viewer',    name: 'JSON Viewer',         desc: 'Explore JSON as a searchable, collapsible tree', category: 'essentials', keywords: 'explorer browse' },
  { id: 'json-studio',    name: 'JSON Studio',         desc: 'Format, explore and convert JSON in one workspace', category: 'essentials', keywords: 'all in one lines jsonl ndjson geojson open file editor' },
  // Convert
  { id: 'json-to-csv',    name: 'JSON to CSV',         desc: 'Convert JSON arrays to CSV spreadsheet format', category: 'convert', keywords: 'excel export' },
  { id: 'csv-to-json',    name: 'CSV to JSON',         desc: 'Convert CSV data to a JSON array', category: 'convert', keywords: 'excel import' },
  { id: 'json-to-yaml',   name: 'JSON to YAML',        desc: 'Convert JSON to human-readable YAML format', category: 'convert', keywords: 'yml' },
  { id: 'yaml-to-json',   name: 'YAML to JSON',        desc: 'Convert YAML configuration back to JSON', category: 'convert', keywords: 'yml' },
  { id: 'json-to-xml',    name: 'JSON to XML',         desc: 'Convert JSON to structured XML markup', category: 'convert'   },
  { id: 'xml-to-json',    name: 'XML to JSON',         desc: 'Parse XML and convert it back to JSON', category: 'convert'   },
  { id: 'json-to-ts',     name: 'JSON to TypeScript',  desc: 'Generate TypeScript interfaces from a JSON object', category: 'convert', keywords: 'types interface' },
  { id: 'json-to-table',  name: 'JSON to Markdown',    desc: 'Convert a JSON array to a Markdown table', category: 'convert'   },
  { id: 'json-to-sql',    name: 'JSON to SQL',         desc: 'Generate INSERT statements from a JSON array', category: 'convert', keywords: 'database create table postgres mysql sqlite server' },
  // Analyze & Transform
  { id: 'json-merge',     name: 'JSON Merge',          desc: 'Deep merge two JSON objects, with B values taking precedence', category: 'transform', keywords: 'combine join' },
  { id: 'json-diff',      name: 'JSON Diff',           desc: 'Compare two JSON objects and highlight differences', category: 'transform', keywords: 'difference changes' },
  { id: 'json-schema',    name: 'Schema Validator',    desc: 'Validate JSON against a JSON Schema definition', category: 'transform', keywords: 'check' },
  { id: 'schema-gen',     name: 'Schema Generator',    desc: 'Infer a JSON Schema from sample JSON data', category: 'transform' },
  { id: 'flatten-json',   name: 'Flatten JSON',        desc: 'Flatten nested objects to dot-notation keys', category: 'transform', keywords: 'dot paths' },
  { id: 'unflatten-json', name: 'Unflatten JSON',      desc: 'Restore dot-notation keys to nested structure', category: 'transform', keywords: 'nest expand' },
  { id: 'json-query',     name: 'JSON Query',          desc: 'Extract data using JSONPath, with wildcards and filters', category: 'transform', keywords: 'jsonpath search find jq' },
  { id: 'base64-json',    name: 'Base64 Encode/Decode',desc: 'Encode text or JSON to Base64, or decode it back', category: 'transform' },
  { id: 'remove-nulls',   name: 'Remove Nulls',        desc: 'Strip null values, empty strings, and empty collections', category: 'transform', keywords: 'clean empty' },
  { id: 'pick-omit',      name: 'Pick / Omit Keys',    desc: 'Extract or remove specific key paths from a JSON object', category: 'transform', keywords: 'select filter exclude' },
  { id: 'mock-json',      name: 'Mock Generator',      desc: 'Generate realistic fake data as JSON, CSV, SQL or TypeScript', category: 'transform', keywords: 'fake test sample dummy seed schema' },
  { id: 'jwt-decode',     name: 'JWT Decoder',         desc: 'Decode and inspect JWT headers, payloads, claims, and expiry', category: 'transform', keywords: 'token' },
  { id: 'jwt-encode',     name: 'JWT Generator',       desc: 'Sign JWTs with HMAC, RSA, ECDSA or EdDSA keys', category: 'transform', keywords: 'token encoder create hs256 rs256 es256' },
]

export default class App {
  constructor(container) {
    this.container = container
    this.currentView = 'home'
    this.homeTitle = document.title
    this.render()
    this.initNav()
    initUndoClear(container)
    initHeroDemo({ openTool: id => this.showTool(id) })
    this.search = initToolSearch(tools, {
      openTool: id => this.showTool(id),
      goHome:   () => this.showHome(),
    })
  }

  render() {
    this.container.innerHTML = `
      ${this.headerHTML()}
      <main class="site-main" id="site-main">
        ${this.homeHTML()}
        ${this.toolViewsHTML()}
      </main>
      ${this.footerHTML()}
      <div id="toast-container" role="status"></div>
    `
  }

  headerHTML() {
    return `
      <header class="site-header">
        <div class="header-inner">
          <a class="site-logo" data-nav="home" href="#" aria-label="JSON Kit home">json<span>kit</span></a>
          <nav class="site-nav" aria-label="Main navigation">
            <a class="nav-link" data-nav="home" data-section="essentials" href="#">Essentials</a>
            <a class="nav-link" data-nav="home" data-section="convert" href="#">Convert</a>
            <a class="nav-link" data-nav="home" data-section="transform" href="#">Analyze &amp; Transform</a>
            <a class="nav-link" data-nav="home" data-section="about" href="#">About</a>
          </nav>
          <button id="theme-toggle" class="theme-toggle" aria-label="Toggle theme"></button>
        </div>
      </header>
    `
  }

  homeHTML() {
    const essentials = tools.filter(t => t.category === 'essentials')
    const convert    = tools.filter(t => t.category === 'convert')
    const transform  = tools.filter(t => t.category === 'transform')

    return `
      <div id="view-home" class="home-view">
        <!-- Hero -->
        <section class="hero">
          <div class="hero-copy">
          <h1 class="hero-title">Free JSON tools,<br><em>no server needed</em></h1>
          <p class="hero-tagline">Format, convert, compare and query JSON with ${tools.length} tools that run in your browser. Your data never leaves it.</p>
          <div class="tool-search" role="search">
            <input type="search" id="tool-search" class="tool-search-input" placeholder="Search tools" aria-label="Search tools" aria-describedby="tool-search-status" spellcheck="false" autocomplete="off" />
            <kbd class="tool-search-key" aria-hidden="true">/</kbd>
            <p id="tool-search-status" class="tool-search-status" role="status"></p>
          </div>
          <div class="hero-badges">
            <span>Zero uploads</span>
            <span>Runs locally</span>
            <span>Works offline</span>
            <span>100% free</span>
          </div>
          </div>

          <div class="hero-demo">
            <div class="tabs pane-tabs" role="tablist" aria-label="View the sample as">
              <button type="button" class="tab-btn active" role="tab" data-view="json" aria-selected="true" aria-controls="demo-panel">JSON</button>
              <button type="button" class="tab-btn" role="tab" data-view="table" aria-selected="false" aria-controls="demo-panel" tabindex="-1">Table</button>
              <button type="button" class="tab-btn" role="tab" data-view="yaml" aria-selected="false" aria-controls="demo-panel" tabindex="-1">YAML</button>
            </div>
            <div class="demo-panel" id="demo-panel" role="tabpanel" aria-label="Sample">
              <textarea id="demo-input" class="demo-view" aria-label="Sample JSON, which you can edit" wrap="off" spellcheck="false" autocomplete="off"></textarea>
              <div id="demo-table" class="demo-view" hidden></div>
              <div id="demo-output" class="output-area demo-view" hidden></div>
            </div>
            <div class="demo-footer">
              <span id="demo-status" class="demo-status" role="status"></span>
              <button type="button" class="btn btn-secondary btn-sm" id="demo-open">Open in JSON Studio</button>
            </div>
          </div>
        </section>

        <!-- Tools -->
        <div class="tools-page">
          <!-- Essentials -->
          <section class="tools-section" id="section-essentials">
            <div class="section-header">
              <h2 class="section-title">Essentials</h2>
              <span class="section-count">${essentials.length} tools</span>
            </div>
            <div class="tool-grid">
              ${essentials.map(t => this.toolCardHTML(t)).join('')}
            </div>
          </section>

          <!-- Convert -->
          <section class="tools-section" id="section-convert">
            <div class="section-header">
              <h2 class="section-title">Convert</h2>
              <span class="section-count">${convert.length} tools</span>
            </div>
            <div class="tool-grid">
              ${convert.map(t => this.toolCardHTML(t)).join('')}
            </div>
          </section>

          <!-- Analyze & Transform -->
          <section class="tools-section" id="section-transform">
            <div class="section-header">
              <h2 class="section-title">Analyze &amp; Transform</h2>
              <span class="section-count">${transform.length} tools</span>
            </div>
            <div class="tool-grid">
              ${transform.map(t => this.toolCardHTML(t)).join('')}
            </div>
          </section>

          <!-- About -->
          <section id="section-about" class="about-section" style="padding:0;margin-top:1rem;">
            <div class="section-header">
              <h2 class="section-title">About</h2>
            </div>
            <div class="about-card">
              <div>
                <h2>Private by design</h2>
                <p>Every tool in JSON Kit runs entirely in your browser using JavaScript. Your JSON data is never sent to any server — not even ours.</p>
                <p>This makes JSON Kit safe for sensitive payloads: API responses, config files, internal data structures. Process freely.</p>
                <p>Built with Vite and vanilla ES modules — no tracking, no ads, no framework bloat. Even the fonts are served from this site.</p>
              </div>
              <div class="about-features">
                <div class="about-feature">
                  <div class="about-feature-icon">${icon('fast')}</div>
                  <div><strong>Fast</strong> — results appear right away, because nothing travels to a server and back.</div>
                </div>
                <div class="about-feature">
                  <div class="about-feature-icon">${icon('private')}</div>
                  <div><strong>Zero uploads</strong> — all parsing, conversion and diffing happens inside your tab.</div>
                </div>
                <div class="about-feature">
                  <div class="about-feature-icon">${icon('code')}</div>
                  <div><strong>Open source</strong> — inspect the code, contribute tools, or self-host on your own domain.</div>
                </div>
                <div class="about-feature">
                  <div class="about-feature-icon">${icon('keyboard')}</div>
                  <div><strong>Keyboard friendly</strong> — press / to search, Tab to move around, and Ctrl+Enter (⌘+Enter on Mac) in an editor to run the tool.</div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    `
  }

  toolCardHTML(tool) {
    return `
      <div class="tool-card" data-tool="${tool.id}" data-category="${tool.category}" role="button" tabindex="0" aria-label="Open ${tool.name}">
        <div class="tool-icon">${icon(tool.id)}</div>
        <div class="card-name">${tool.name}</div>
        <div class="card-desc">${tool.desc}</div>
      </div>
    `
  }

  toolViewsHTML() {
    return `
      ${this.jsonStudioViewHTML()}
      ${this.formatJsonViewHTML()}
      ${this.minifyJsonViewHTML()}
      ${this.sortKeysViewHTML()}
      ${this.jsonToCsvViewHTML()}
      ${this.csvToJsonViewHTML()}
      ${this.jsonToYamlViewHTML()}
      ${this.yamlToJsonViewHTML()}
      ${this.jsonToXmlViewHTML()}
      ${this.xmlToJsonViewHTML()}
      ${this.jsonMergeViewHTML()}
      ${this.jsonDiffViewHTML()}
      ${this.jsonSchemaViewHTML()}
      ${this.flattenJsonViewHTML()}
      ${this.unflattenJsonViewHTML()}
      ${this.jsonQueryViewHTML()}
      ${this.repairJsonViewHTML()}
      ${this.escapeJsonViewHTML()}
      ${this.jsonToTypeScriptViewHTML()}
      ${this.jsonToMarkdownTableViewHTML()}
      ${this.base64JsonViewHTML()}
      ${this.removeNullsViewHTML()}
      ${this.pickOmitKeysViewHTML()}
      ${this.mockJsonViewHTML()}
      ${this.jwtDecodeViewHTML()}
      ${this.jsonViewerViewHTML()}
      ${this.jsonToSqlViewHTML()}
      ${this.schemaGenViewHTML()}
      ${this.jwtEncodeViewHTML()}
    `
  }

  // ---- Individual Tool Views ----

  jsonStudioViewHTML() {
    const t = tools.find(x => x.id === 'json-studio')
    return `
      <div id="view-json-studio" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON or JSON Lines</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="js-open">Open file</button>
                <input type="file" id="js-file" accept=".json,.jsonl,.ndjson,.geojson,application/json" aria-label="JSON file" hidden />
                <button class="btn btn-ghost btn-sm" id="js-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="js-input" aria-label="Input JSON or JSON Lines" class="code-area" placeholder='Paste JSON, or drop a file here…' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <select id="js-indent" class="inline-input" aria-label="Indentation">
                <option value="2">2 spaces</option>
                <option value="4">4 spaces</option>
                <option value="tab">Tabs</option>
                <option value="0">Minified</option>
              </select>
              <label class="inline-check"><input type="checkbox" id="js-sort" /> Sort keys</label>
              <div class="stats-bar" id="js-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Result</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="js-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="js-download">Download</button>
              </div>
            </div>
            <div class="tabs pane-tabs" role="tablist" aria-label="View as">
              <button type="button" class="tab-btn active" role="tab" data-view="json" aria-selected="true" aria-controls="js-panel">JSON</button>
              <button type="button" class="tab-btn" role="tab" data-view="tree" aria-selected="false" aria-controls="js-panel" tabindex="-1">Tree</button>
              <button type="button" class="tab-btn" role="tab" data-view="table" aria-selected="false" aria-controls="js-panel" tabindex="-1">Table</button>
              <button type="button" class="tab-btn" role="tab" data-view="schema" aria-selected="false" aria-controls="js-panel" tabindex="-1">Schema</button>
              <button type="button" class="tab-btn" role="tab" data-view="yaml" aria-selected="false" aria-controls="js-panel" tabindex="-1">YAML</button>
              <button type="button" class="tab-btn" role="tab" data-view="csv" aria-selected="false" aria-controls="js-panel" tabindex="-1">CSV</button>
              <button type="button" class="tab-btn" role="tab" data-view="jsonl" aria-selected="false" aria-controls="js-panel" tabindex="-1">JSON Lines</button>
            </div>
            <div class="editor-pane-body" id="js-panel" role="tabpanel" aria-label="Result">
              <div id="js-output" class="output-area empty">Results will appear here…</div>
              <div id="js-tree" class="output-area" hidden></div>
              <div id="js-table" class="js-table" hidden></div>
            </div>
            <div class="action-bar" hidden><span class="jv-path" id="js-path"></span></div>
            <div class="status-bar">
              <div class="status-message" role="status" id="js-status"></div>
              <button class="btn btn-secondary btn-sm" id="js-goto" hidden>Go to error</button>
            </div>
          </div>
        </div>
      </div>
    `
  }

  formatJsonViewHTML() {
    const t = tools.find(x => x.id === 'format-json')
    return `
      <div id="view-format-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <div class="indent-opts" id="format-indent-opts">
                  <button class="btn btn-secondary btn-sm active" data-indent="2">2</button>
                  <button class="btn btn-secondary btn-sm" data-indent="4">4</button>
                  <button class="btn btn-secondary btn-sm" data-indent="tab">⇥</button>
                </div>
                <button class="btn btn-ghost btn-sm" id="format-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="format-input" aria-label="Input JSON" class="code-area" placeholder='Paste your JSON here…\n\n{"name":"Alice","age":30}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="format-btn">Format JSON</button>
              <div class="stats-bar" id="format-input-stats">
                <span>0 chars</span>
              </div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Formatted Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="format-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="format-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="format-output" class="output-area empty">Formatted JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="format-status"></div>
          </div>
        </div>
      </div>
    `
  }

  minifyJsonViewHTML() {
    const t = tools.find(x => x.id === 'minify-json')
    return `
      <div id="view-minify-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="minify-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="minify-input" aria-label="Input JSON" class="code-area" placeholder='Paste formatted JSON to minify…' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="minify-btn">Minify JSON</button>
              <div class="stats-bar" id="minify-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Minified Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="minify-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="minify-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="minify-output" class="output-area empty">Minified JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="minify-status"></div>
          </div>
        </div>
      </div>
    `
  }

  sortKeysViewHTML() {
    const t = tools.find(x => x.id === 'sort-keys')
    return `
      <div id="view-sort-keys" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="sort-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="sort-input" aria-label="Input JSON" class="code-area" placeholder='Paste JSON with unsorted keys…' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="sort-btn">Sort keys</button>
              <div class="stats-bar" id="sort-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Sorted Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="sort-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="sort-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="sort-output" class="output-area empty">Sorted JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="sort-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToCsvViewHTML() {
    const t = tools.find(x => x.id === 'json-to-csv')
    return `
      <div id="view-json-to-csv" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON (array of objects)</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="j2c-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2c-input" aria-label="Input JSON, an array of objects" class="code-area" placeholder='[&#10;  {"name":"Alice","age":30},&#10;  {"name":"Bob","age":25}&#10;]' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2c-btn">Convert to CSV</button>
              <div class="stats-bar" id="j2c-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">CSV Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2c-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2c-download">Download .csv</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2c-output" class="output-area empty">CSV output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2c-status"></div>
          </div>
        </div>
      </div>
    `
  }

  csvToJsonViewHTML() {
    const t = tools.find(x => x.id === 'csv-to-json')
    return `
      <div id="view-csv-to-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input CSV</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="c2j-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="c2j-input" aria-label="Input CSV" class="code-area" placeholder='name,age,city&#10;Alice,30,NYC&#10;Bob,25,LA' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="c2j-btn">Convert to JSON</button>
              <div class="stats-bar" id="c2j-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="c2j-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="c2j-download">Download .json</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="c2j-output" class="output-area empty">JSON output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="c2j-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToYamlViewHTML() {
    const t = tools.find(x => x.id === 'json-to-yaml')
    return `
      <div id="view-json-to-yaml" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="j2y-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2y-input" aria-label="Input JSON" class="code-area" placeholder='{"server":{"host":"localhost","port":8080}}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2y-btn">Convert to YAML</button>
              <div class="stats-bar" id="j2y-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">YAML Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2y-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2y-download">Download .yaml</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2y-output" class="output-area empty">YAML output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2y-status"></div>
          </div>
        </div>
      </div>
    `
  }

  yamlToJsonViewHTML() {
    const t = tools.find(x => x.id === 'yaml-to-json')
    return `
      <div id="view-yaml-to-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input YAML</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="y2j-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="y2j-input" aria-label="Input YAML" class="code-area" placeholder='server:&#10;  host: localhost&#10;  port: 8080&#10;tags:&#10;  - api&#10;  - v2' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="y2j-btn">Convert to JSON</button>
              <div class="stats-bar" id="y2j-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="y2j-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="y2j-download">Download .json</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="y2j-output" class="output-area empty">JSON output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="y2j-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToXmlViewHTML() {
    const t = tools.find(x => x.id === 'json-to-xml')
    return `
      <div id="view-json-to-xml" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="j2x-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2x-input" aria-label="Input JSON" class="code-area" placeholder='{"person":{"name":"Alice","age":30},"tags":["admin","user"]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2x-btn">Convert to XML</button>
              <div class="stats-bar" id="j2x-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">XML Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2x-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2x-download">Download .xml</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2x-output" class="output-area empty">XML output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2x-status"></div>
          </div>
        </div>
      </div>
    `
  }

  xmlToJsonViewHTML() {
    const t = tools.find(x => x.id === 'xml-to-json')
    return `
      <div id="view-xml-to-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input XML</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="x2j-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="x2j-input" aria-label="Input XML" class="code-area" placeholder='<?xml version="1.0"?>&#10;<root>&#10;  <person>&#10;    <name>Alice</name>&#10;    <age>30</age>&#10;  </person>&#10;</root>' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="x2j-btn">Convert to JSON</button>
              <div class="stats-bar" id="x2j-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="x2j-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="x2j-download">Download .json</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="x2j-output" class="output-area empty">JSON output will appear here…</div>
            </div>
            <div class="status-message" role="status" id="x2j-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonMergeViewHTML() {
    const t = tools.find(x => x.id === 'json-merge')
    return `
      <div id="view-json-merge" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON A (base)</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="merge-clear">Clear both</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="merge-a" aria-label="JSON A, the base" class="code-area" placeholder='{"name":"Alice","role":"admin","settings":{"theme":"dark"}}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON B (overrides)</span>
            </div>
            <div class="editor-pane-body">
              <textarea id="merge-b" aria-label="JSON B, the overrides" class="code-area" placeholder='{"role":"user","settings":{"lang":"en"},"email":"alice@example.com"}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>
        </div>

        <div class="action-bar action-bar-alone">
          <button class="btn btn-primary" id="merge-btn">Merge</button>
          <select id="merge-strategy" aria-label="Merge strategy" class="btn btn-ghost btn-sm" style="cursor:pointer;">
            <option value="deep">Deep merge</option>
            <option value="shallow">Shallow merge</option>
          </select>
          <select id="merge-arrays" aria-label="Array handling" class="btn btn-ghost btn-sm" style="cursor:pointer;">
            <option value="replace">Arrays: replace</option>
            <option value="concat">Arrays: concat</option>
          </select>
        </div>

        <div class="editor-pane" style="margin-top:1rem;min-height:260px;">
          <div class="editor-pane-header">
            <span class="pane-label">Merged Output</span>
            <div class="pane-actions">
              <button class="btn btn-secondary btn-sm" id="merge-copy">Copy</button>
              <button class="btn btn-secondary btn-sm" id="merge-download">Download</button>
            </div>
          </div>
          <div class="editor-pane-body">
            <div id="merge-output" class="output-area empty">Merged JSON will appear here…</div>
          </div>
          <div class="status-message" role="status" id="merge-status"></div>
        </div>
      </div>
    `
  }

  jsonDiffViewHTML() {
    const t = tools.find(x => x.id === 'json-diff')
    return `
      <div id="view-json-diff" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON A (original)</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="diff-clear">Clear both</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="diff-a" aria-label="JSON A, the original" class="code-area" placeholder='{"name":"Alice","role":"admin"}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON B (modified)</span>
            </div>
            <div class="editor-pane-body">
              <textarea id="diff-b" aria-label="JSON B, the modified version" class="code-area" placeholder='{"name":"Alice","role":"user","email":"alice@example.com"}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>
        </div>

        <div class="action-bar action-bar-alone">
          <button class="btn btn-primary" id="diff-btn">Compare</button>
        </div>

        <div class="editor-pane" style="margin-top:1rem;min-height:260px;">
          <div class="editor-pane-header">
            <span class="pane-label">Diff Result</span>
            <div class="pane-actions">
              <button class="btn btn-secondary btn-sm" id="diff-copy">Copy</button>
            </div>
          </div>
          <div id="diff-status" class="sr-only" role="status"></div>
          <div id="diff-output" class="diff-output">
            <div class="empty-state">
              <div class="empty-state-icon">{Δ}</div>
              <p>Enter JSON in both panels and click Compare to see the differences.</p>
            </div>
          </div>
          <div class="diff-summary" id="diff-summary" style="display:none;">
            <div class="diff-summary-item"><div class="diff-dot" style="background:#22c55e"></div><span id="diff-added-count">0 added</span></div>
            <div class="diff-summary-item"><div class="diff-dot" style="background:var(--error)"></div><span id="diff-removed-count">0 removed</span></div>
            <div class="diff-summary-item"><div class="diff-dot" style="background:#f59e0b"></div><span id="diff-changed-count">0 changed</span></div>
          </div>
        </div>
      </div>
    `
  }

  jsonSchemaViewHTML() {
    const t = tools.find(x => x.id === 'json-schema')
    return `
      <div id="view-json-schema" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Data</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="schema-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="schema-data" aria-label="JSON data" class="code-area" placeholder='{"name":"Alice","age":30}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Schema</span>
            </div>
            <div class="editor-pane-body">
              <textarea id="schema-schema" aria-label="JSON Schema" class="code-area" placeholder='{&#10;  "type": "object",&#10;  "required": ["name","age"],&#10;  "properties": {&#10;    "name": {"type":"string","minLength":1},&#10;    "age":  {"type":"number","minimum":0}&#10;  }&#10;}' spellcheck="false" autocomplete="off"></textarea>
            </div>
          </div>
        </div>

        <div class="action-bar action-bar-alone">
          <button class="btn btn-primary" id="schema-btn">Validate</button>
        </div>

        <div class="editor-pane" style="margin-top:1rem;">
          <div class="editor-pane-header">
            <span class="pane-label">Validation Result</span>
          </div>
          <div id="schema-output" role="status" class="validation-result">
            <div class="empty-state" style="padding:1.5rem;">
              <p>Enter JSON data and a JSON Schema, then click Validate.</p>
            </div>
          </div>
        </div>
      </div>
    `
  }

  flattenJsonViewHTML() {
    const t = tools.find(x => x.id === 'flatten-json')
    return `
      <div id="view-flatten-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <div class="separator-group">
                  <span>Separator:</span>
                  <select id="flatten-sep" aria-label="Key separator">
                    <option value=".">Dot (.)</option>
                    <option value="/">Slash (/)</option>
                    <option value="_">Underscore (_)</option>
                  </select>
                </div>
                <button class="btn btn-ghost btn-sm" id="flatten-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="flatten-input" aria-label="Input JSON" class="code-area" placeholder='{"a":{"b":{"c":1}},"arr":[10,20]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="flatten-btn">Flatten JSON</button>
              <div class="stats-bar" id="flatten-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Flattened Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="flatten-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="flatten-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="flatten-output" class="output-area empty">Flattened JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="flatten-status"></div>
          </div>
        </div>
      </div>
    `
  }

  unflattenJsonViewHTML() {
    const t = tools.find(x => x.id === 'unflatten-json')
    return `
      <div id="view-unflatten-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Flat JSON Input</span>
              <div class="pane-actions">
                <div class="separator-group">
                  <span>Separator:</span>
                  <select id="unflatten-sep" aria-label="Key separator">
                    <option value=".">Dot (.)</option>
                    <option value="/">Slash (/)</option>
                    <option value="_">Underscore (_)</option>
                  </select>
                </div>
                <button class="btn btn-ghost btn-sm" id="unflatten-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="unflatten-input" aria-label="Flat input JSON" class="code-area" placeholder='{"a.b.c":1,"arr[0]":10,"arr[1]":20}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="unflatten-btn">Unflatten JSON</button>
              <div class="stats-bar" id="unflatten-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Nested Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="unflatten-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="unflatten-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="unflatten-output" class="output-area empty">Nested JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="unflatten-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonQueryViewHTML() {
    const t = tools.find(x => x.id === 'json-query')
    return `
      <div id="view-json-query" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="query-clear">Clear</button>
              </div>
            </div>
            <div class="query-input-row">
              <input type="text" id="query-path" aria-label="JSONPath query" class="query-input" placeholder='e.g.  users[0].name  or  $..users[?(@.id > 1)].name' spellcheck="false" autocomplete="off" />
              <button class="btn btn-primary btn-sm" id="query-btn">Run query</button>
            </div>
            <div class="editor-pane-body">
              <textarea id="query-input" aria-label="Input JSON" class="code-area" placeholder='{"users":[{"name":"Alice","id":1},{"name":"Bob","id":2}]}' spellcheck="false" autocomplete="off" style="min-height:320px;"></textarea>
            </div>
            <div class="action-bar">
              <div class="stats-bar" id="query-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Query Result</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="query-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="query-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="query-output" class="output-area empty">Query result will appear here…</div>
            </div>
            <div class="status-message" role="status" id="query-status"></div>
          </div>
        </div>
      </div>
    `
  }

  escapeJsonViewHTML() {
    const t = tools.find(x => x.id === 'escape-json')
    return `
      <div id="view-escape-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="escape-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="escape-input" aria-label="Input text" class="code-area" placeholder='Paste raw text to escape, or an escaped JSON string to unescape…' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="escape-btn">Escape →</button>
              <button class="btn btn-secondary" id="unescape-btn">← Unescape</button>
              <div class="stats-bar" id="escape-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="escape-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="escape-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="escape-output" class="output-area empty">Result will appear here…</div>
            </div>
            <div class="status-message" role="status" id="escape-status"></div>
          </div>
        </div>
      </div>
    `
  }

  repairJsonViewHTML() {
    const t = tools.find(x => x.id === 'repair-json')
    return `
      <div id="view-repair-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Broken JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="repair-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="repair-input" aria-label="Broken JSON" class="code-area" placeholder="Paste broken JSON here…\n\n// trailing commas, single quotes, unquoted keys\n{name: 'Alice', scores: [10, 20,],}" spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="repair-btn">Repair JSON</button>
              <div class="stats-bar" id="repair-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Repaired Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="repair-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="repair-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="repair-output" class="output-area empty">Repaired JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="repair-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToTypeScriptViewHTML() {
    const t = tools.find(x => x.id === 'json-to-ts')
    return `
      <div id="view-json-to-ts" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <input id="j2ts-root-name" aria-label="Root type name" class="inline-input" type="text" placeholder="Root name (e.g. User)" maxlength="64" style="width:140px;" />
                <button class="btn btn-ghost btn-sm" id="j2ts-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2ts-input" aria-label="Input JSON" class="code-area" placeholder='{"id":1,"name":"Alice","roles":["admin"]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2ts-btn">Generate types</button>
              <div class="stats-bar" id="j2ts-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">TypeScript Interfaces</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2ts-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2ts-download">Download .ts</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2ts-output" class="output-area empty">TypeScript interfaces will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2ts-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToMarkdownTableViewHTML() {
    const t = tools.find(x => x.id === 'json-to-table')
    return `
      <div id="view-json-to-table" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON Array</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="j2md-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2md-input" aria-label="Input JSON array" class="code-area" placeholder='[{"name":"Alice","age":30},{"name":"Bob","age":25}]' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2md-btn">Convert to table</button>
              <div class="stats-bar" id="j2md-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Markdown Table</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2md-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2md-download">Download .md</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2md-output" class="output-area empty">Markdown table will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2md-status"></div>
          </div>
        </div>
      </div>
    `
  }

  base64JsonViewHTML() {
    const t = tools.find(x => x.id === 'base64-json')
    return `
      <div id="view-base64-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="b64-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="b64-input" aria-label="Input text" class="code-area" placeholder='Paste text or JSON to encode, or a Base64 string to decode…' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="b64-encode-btn">Encode →</button>
              <button class="btn btn-secondary" id="b64-decode-btn">← Decode</button>
              <div class="stats-bar" id="b64-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="b64-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="b64-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="b64-output" class="output-area empty">Result will appear here…</div>
            </div>
            <div class="status-message" role="status" id="b64-status"></div>
          </div>
        </div>
      </div>
    `
  }

  removeNullsViewHTML() {
    const t = tools.find(x => x.id === 'remove-nulls')
    return `
      <div id="view-remove-nulls" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="rn-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="rn-input" aria-label="Input JSON" class="code-area" placeholder='{"name":"Alice","age":null,"email":"","tags":[]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="rn-btn">Clean JSON</button>
              <label class="inline-check"><input type="checkbox" id="rn-opt-strings" /> Empty strings</label>
              <label class="inline-check"><input type="checkbox" id="rn-opt-arrays" /> Empty arrays</label>
              <label class="inline-check"><input type="checkbox" id="rn-opt-objects" /> Empty objects</label>
              <div class="stats-bar" id="rn-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Cleaned Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="rn-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="rn-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="rn-output" class="output-area empty">Cleaned JSON will appear here…</div>
            </div>
            <div class="status-message" role="status" id="rn-status"></div>
          </div>
        </div>
      </div>
    `
  }

  pickOmitKeysViewHTML() {
    const t = tools.find(x => x.id === 'pick-omit')
    return `
      <div id="view-pick-omit" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="po-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="po-input" aria-label="Input JSON" class="code-area" placeholder='{"id":1,"name":"Alice","password":"secret","address":{"city":"NYC"}}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <input id="po-keys" aria-label="Key paths, separated by commas" class="inline-input" type="text" placeholder="Key paths, comma-separated (e.g. name, address.city)" style="flex:1;min-width:0;" />
            </div>
            <div class="action-bar" style="padding-top:0;">
              <button class="btn btn-primary" id="po-pick-btn">Pick →</button>
              <button class="btn btn-secondary" id="po-omit-btn">Omit →</button>
              <div class="stats-bar" id="po-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="po-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="po-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="po-output" class="output-area empty">Result will appear here…</div>
            </div>
            <div class="status-message" role="status" id="po-status"></div>
          </div>
        </div>
      </div>
    `
  }

  mockJsonViewHTML() {
    const t = tools.find(x => x.id === 'mock-json')
    return `
      <div id="view-mock-json" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label" id="mg-mode-label">Describe the data with</span>
              <div class="indent-opts" id="mg-mode" role="group" aria-labelledby="mg-mode-label">
                <button class="btn btn-secondary btn-sm active" data-mode="fields" aria-pressed="true">Fields</button>
                <button class="btn btn-secondary btn-sm" data-mode="schema" aria-pressed="false">JSON Schema</button>
              </div>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="mg-reset">Reset</button>
              </div>
            </div>
            <div class="editor-pane-body mg-fields-pane" id="mg-fields-pane">
              <div id="mg-fields"></div>
              <button class="btn btn-secondary btn-sm" id="mg-add">Add field</button>
            </div>
            <div class="editor-pane-body" id="mg-schema-pane" hidden>
              <textarea id="mg-schema" aria-label="JSON Schema" class="code-area" placeholder='{"type":"object","required":["id","name","email"],"properties":{"id":{"type":"integer"},"name":{"type":"string"},"email":{"type":"string","format":"email"},"active":{"type":"boolean"}}}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="mg-btn">Generate</button>
              <label class="inline-check" style="margin-left:auto;">
                Records
                <input id="mg-count" type="number" min="1" max="50000" value="10" class="inline-input" style="width:5.5rem;" />
              </label>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Generated Mock Data</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="mg-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="mg-download">Download</button>
              </div>
            </div>
            <div class="action-bar mg-format-bar">
              <select id="mg-format" class="inline-input" aria-label="Output format">
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
                <option value="sql">SQL</option>
                <option value="ts">TypeScript</option>
              </select>
              <span class="mg-sql-opts" id="mg-sql-opts" hidden>
                <input id="mg-table" class="inline-input" type="text" placeholder="Table (my_table)" aria-label="Table name" maxlength="128" />
                <select id="mg-dialect" class="inline-input" aria-label="SQL dialect">
                  <option value="postgres">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                  <option value="sqlserver">SQL Server</option>
                </select>
              </span>
            </div>
            <div class="editor-pane-body">
              <div id="mg-output" class="output-area empty">Mock data will appear here…</div>
            </div>
            <div class="status-message" role="status" id="mg-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jwtDecodeViewHTML() {
    const t = tools.find(x => x.id === 'jwt-decode')
    return `
      <div id="view-jwt-decode" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JWT Token</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="jd-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="jd-input" aria-label="JWT token" class="code-area" placeholder="Paste a JWT token here…&#10;&#10;eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsaWNlIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c" spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="jd-btn">Decode</button>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Decoded</span>
            </div>
            <div class="editor-pane-body">
              <div id="jd-output" class="output-area empty">Paste a JWT token to decode it.</div>
            </div>
            <div class="status-message" role="status" id="jd-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonViewerViewHTML() {
    const t = tools.find(x => x.id === 'json-viewer')
    return `
      <div id="view-json-viewer" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="jv-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="jv-input" aria-label="Input JSON" class="code-area" placeholder='{"users":[{"name":"Alice","id":1},{"name":"Bob","id":2}]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="jv-btn">View tree</button>
              <div class="stats-bar" id="jv-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Tree</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="jv-expand">Expand all</button>
                <button class="btn btn-secondary btn-sm" id="jv-collapse">Collapse all</button>
              </div>
            </div>
            <div class="query-input-row">
              <input type="text" id="jv-search" class="query-input" placeholder="Search keys and values" aria-label="Search keys and values" spellcheck="false" autocomplete="off" />
              <span class="jv-count" id="jv-count" aria-live="polite"></span>
              <button class="btn btn-secondary btn-sm" id="jv-prev" aria-label="Previous match">↑</button>
              <button class="btn btn-secondary btn-sm" id="jv-next" aria-label="Next match">↓</button>
            </div>
            <div class="editor-pane-body">
              <div id="jv-tree" class="output-area empty">JSON tree will appear here…</div>
            </div>
            <div class="action-bar">
              <span class="jv-path" id="jv-path"></span>
              <button class="btn btn-secondary btn-sm" id="jv-copy-path">Copy path</button>
              <button class="btn btn-secondary btn-sm" id="jv-copy-value">Copy value</button>
            </div>
            <div class="status-message" role="status" id="jv-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jsonToSqlViewHTML() {
    const t = tools.find(x => x.id === 'json-to-sql')
    return `
      <div id="view-json-to-sql" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Input JSON (array of objects)</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="j2sql-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="j2sql-input" aria-label="Input JSON, an array of objects" class="code-area" placeholder='[&#10;  {"id":1,"name":"Alice","active":true},&#10;  {"id":2,"name":"Bob","active":false}&#10;]' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="j2sql-btn">Convert to SQL</button>
              <input id="j2sql-table" class="inline-input" type="text" placeholder="Table (my_table)" aria-label="Table name" maxlength="128" style="width:140px;" />
              <select id="j2sql-dialect" class="inline-input" aria-label="SQL dialect">
                <option value="postgres">PostgreSQL</option>
                <option value="mysql">MySQL</option>
                <option value="sqlite">SQLite</option>
                <option value="sqlserver">SQL Server</option>
              </select>
              <label class="inline-check"><input type="checkbox" id="j2sql-create" /> CREATE TABLE</label>
              <div class="stats-bar" id="j2sql-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">SQL Output</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="j2sql-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="j2sql-download">Download .sql</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="j2sql-output" class="output-area empty">SQL statements will appear here…</div>
            </div>
            <div class="status-message" role="status" id="j2sql-status"></div>
          </div>
        </div>
      </div>
    `
  }

  schemaGenViewHTML() {
    const t = tools.find(x => x.id === 'schema-gen')
    return `
      <div id="view-schema-gen" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Sample JSON</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="sg-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="sg-input" aria-label="Sample JSON" class="code-area" placeholder='{"id":1,"email":"alice@example.com","tags":["admin"]}' spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="sg-btn">Generate schema</button>
              <label class="inline-check"><input type="checkbox" id="sg-required" checked /> Required keys</label>
              <label class="inline-check"><input type="checkbox" id="sg-formats" checked /> Detect formats</label>
              <div class="stats-bar" id="sg-input-stats"><span>0 chars</span></div>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">JSON Schema</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="sg-copy">Copy</button>
                <button class="btn btn-secondary btn-sm" id="sg-download">Download</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="sg-output" class="output-area empty">JSON Schema will appear here…</div>
            </div>
            <div class="status-message" role="status" id="sg-status"></div>
          </div>
        </div>
      </div>
    `
  }

  jwtEncodeViewHTML() {
    const t = tools.find(x => x.id === 'jwt-encode')
    const algs = ['HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384', 'EdDSA']
    return `
      <div id="view-jwt-encode" class="tool-view">
        ${this.toolHeaderHTML(t)}
        <div class="editor-layout">
          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Payload</span>
              <div class="pane-actions">
                <button class="btn btn-ghost btn-sm" id="je-clear">Clear</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <textarea id="je-input" class="code-area" placeholder='{"sub":"1234567890","name":"Alice"}' aria-label="Payload" spellcheck="false" autocomplete="off" style="min-height:220px;"></textarea>
            </div>
            <div class="key-field">
              <div class="key-field-header">
                <label class="pane-label" for="je-key" id="je-key-label">Secret</label>
                <label class="inline-check"><input type="checkbox" id="je-key-b64" /> Base64 encoded</label>
              </div>
              <textarea id="je-key" class="code-area" spellcheck="false" autocomplete="off"></textarea>
            </div>
            <div class="action-bar">
              <button class="btn btn-primary" id="je-btn">Sign token</button>
              <select id="je-alg" class="inline-input" aria-label="Algorithm">
                ${algs.map(a => `<option>${a}</option>`).join('')}
              </select>
              <select id="je-exp" class="inline-input" aria-label="Expiry">
                <option value="">Payload as is</option>
                <option value="15m">Expires in 15 minutes</option>
                <option value="1h">Expires in 1 hour</option>
                <option value="1d">Expires in 1 day</option>
                <option value="7d">Expires in 7 days</option>
              </select>
            </div>
          </div>

          <div class="editor-pane">
            <div class="editor-pane-header">
              <span class="pane-label">Signed JWT</span>
              <div class="pane-actions">
                <button class="btn btn-secondary btn-sm" id="je-copy">Copy</button>
              </div>
            </div>
            <div class="editor-pane-body">
              <div id="je-output" class="output-area empty">Signed token will appear here…</div>
            </div>
            <div class="status-message" role="status" id="je-status"></div>
          </div>
        </div>
      </div>
    `
  }

  // ---- Shared tool header ----

  toolHeaderHTML(tool) {
    return `
      <div class="tool-header">
        <button class="back-btn" data-nav="home" aria-label="Back to home">← Back</button>
        <div class="tool-title-wrap">
          <div class="tool-icon" data-category="${tool.category}">${icon(tool.id)}</div>
          <div>
            <h1 class="tool-title" tabindex="-1">${tool.name}</h1>
            <div class="tool-subtitle">${tool.desc}</div>
          </div>
        </div>
      </div>
    `
  }

  footerHTML() {
    return `
      <footer class="site-footer">
        <div class="footer-inner">
          <span class="footer-copy">© ${new Date().getFullYear()} JSON Kit — free &amp; open source</span>
          <div class="footer-links">
            <a class="footer-link footer-star" href="https://github.com/viveknaskar/json-kit" target="_blank" rel="noopener">★ Star on GitHub</a>
            <a class="footer-link footer-sponsor" href="https://github.com/sponsors/viveknaskar" target="_blank" rel="noopener">♥ Sponsor</a>
            <a class="footer-link footer-coffee" href="https://buymeacoffee.com/viveknaskar" target="_blank" rel="noopener">☕ Buy me a coffee</a>
          </div>
        </div>
      </footer>
    `
  }

  // ---- Navigation / Routing ----

  initNav() {
    // Click delegation for tool cards and nav links
    document.addEventListener('click', (e) => {
      const card = e.target.closest('[data-tool]')
      const navEl = e.target.closest('[data-nav]')

      if (card) {
        e.preventDefault()
        this.showTool(card.dataset.tool)
        return
      }

      if (navEl) {
        e.preventDefault()
        const section = navEl.dataset.section
        this.showHome({ toCard: navEl.classList.contains('back-btn') })
        if (section) {
          setTimeout(() => {
            const el = document.getElementById(`section-${section}`)
            if (el) el.scrollIntoView({ block: 'start' })
          }, 50)
        }
      }
    })

    // Keyboard for tool cards
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const card = e.target.closest('[data-tool]')
        if (card) {
          e.preventDefault()
          this.showTool(card.dataset.tool)
        }
      }
    })

    // Handle browser back/forward
    window.addEventListener('popstate', (e) => {
      if (e.state && e.state.tool) {
        this._activateTool(e.state.tool)
        this._focusTitle()
      } else {
        const from = this.currentView
        this._activateHome()
        this._focusCard(from)
      }
    })
  }

  showTool(toolId) {
    this._activateTool(toolId)
    history.pushState({ tool: toolId }, '', `#${toolId}`)
    window.scrollTo({ top: 0 })
    this._focusTitle()
  }

  /** With `toCard`, return to the card of the tool that was open, not the top. */
  showHome({ toCard = false } = {}) {
    const from = this.currentView
    this.search.clear()
    this._activateHome()
    history.pushState({}, '', location.pathname + location.search)
    if (toCard) this._focusCard(from)
    else window.scrollTo({ top: 0 })
  }

  // The focused element is hidden when the view changes, so focus has to move
  // too. Screen readers then announce the new view.
  _focusTitle() {
    document.querySelector('.tool-view.active .tool-title')?.focus({ preventScroll: true })
  }

  _focusCard(toolId) {
    document.querySelector(`.tool-card[data-tool="${toolId}"]`)?.focus()
  }

  _activateTool(toolId) {
    // Hide home
    const homeView = document.getElementById('view-home')
    if (homeView) homeView.style.display = 'none'

    // Hide all tool views
    document.querySelectorAll('.tool-view').forEach(v => v.classList.remove('active'))

    // Show requested tool
    const view = document.getElementById(`view-${toolId}`)
    if (view) {
      view.classList.add('active')
      this.currentView = toolId
      document.title = `${tools.find(t => t.id === toolId).name} — JSON Kit`
    }

    // Update nav active state
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'))
  }

  _activateHome() {
    // Show home
    const homeView = document.getElementById('view-home')
    if (homeView) homeView.style.display = ''

    // Hide all tool views
    document.querySelectorAll('.tool-view').forEach(v => v.classList.remove('active'))
    this.currentView = 'home'
    document.title = this.homeTitle
  }

  // Restore view from hash on page load
  restoreFromHash() {
    const hash = location.hash.slice(1)
    if (hash) {
      const tool = tools.find(t => t.id === hash)
      if (tool) {
        this._activateTool(tool.id)
        return
      }
    }
    this._activateHome()
  }
}
