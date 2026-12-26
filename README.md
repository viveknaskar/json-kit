# jsonkit

![jsonkit](public/og-image.png)

![Views](https://visitor-badge.laobi.icu/badge?page_id=viveknaskar.json-kit)
[![Sponsor](https://img.shields.io/badge/Sponsor-%E2%9D%A4-ea4aaa?logo=github-sponsors)](https://github.com/sponsors/viveknaskar)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-☕-FFDD00?logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/viveknaskar)

Live site: https://viveknaskar.github.io/json-kit/

Free, open-source JSON tools that run entirely in your browser. No sign-up, no server uploads, your data never leaves your device.

---

## Screenshots

### Essentials

| Format & Validate | Minify JSON | Sort Keys |
|:---:|:---:|:---:|
| ![Format](public/screenshots/format.png) | ![Minify](public/screenshots/minify.png) | ![Sort Keys](public/screenshots/sort-keys.png) |

| Repair JSON | Escape / Unescape | JSON Studio |
|:---:|:---:|:---:|
| ![Repair](public/screenshots/repair.png) | ![Escape](public/screenshots/escape.png) | ![JSON Studio](public/screenshots/json-studio.png) |

### Convert

| JSON to CSV | CSV to JSON | JSON to YAML |
|:---:|:---:|:---:|
| ![JSON to CSV](public/screenshots/json-to-csv.png) | ![CSV to JSON](public/screenshots/csv-to-json.png) | ![JSON to YAML](public/screenshots/json-to-yaml.png) |

| YAML to JSON | JSON to XML | XML to JSON |
|:---:|:---:|:---:|
| ![YAML to JSON](public/screenshots/yaml-to-json.png) | ![JSON to XML](public/screenshots/json-to-xml.png) | ![XML to JSON](public/screenshots/xml-to-json.png) |

### Analyze & Transform

| JSON Merge | JSON Diff | Schema Validator |
|:---:|:---:|:---:|
| ![Merge](public/screenshots/merge.png) | ![Diff](public/screenshots/diff.png) | ![Schema](public/screenshots/schema.png) |

| Flatten JSON | Unflatten JSON | JSON Query |
|:---:|:---:|:---:|
| ![Flatten](public/screenshots/flatten.png) | ![Unflatten](public/screenshots/unflatten.png) | ![Query](public/screenshots/query.png) |

---

## Features

- **100% client-side:** all processing happens in the browser, no backend, no cloud
- **No data uploads:** JSON is parsed and transformed entirely in your browser tab
- **Works offline:** once loaded, every tool works without an internet connection
- **No sign-up, no limits, no watermarks**
- **29 tools** covering formatting, conversion, diffing, querying, and more
- **Exact long numbers:** whole numbers of any length keep every digit, where JavaScript would normally round them
- **Tool search:** press `/` anywhere to find a tool by name, format, or action
- **Dark / light mode** toggle with OS preference detection and sound feedback

---

## How does it Work?

When you paste JSON into any tool, it never leaves your device. Here is exactly what happens:

1. **Your input is read into memory** inside the browser tab as a plain JavaScript string.
2. **All parsing and transformation runs locally** using pure JavaScript, no WebAssembly, no server calls.
3. **The result is written back to the page** as a string, still entirely in memory.
4. **If you download**, the browser generates a temporary local `Blob` URL, triggers the download, then immediately revokes it.
5. **When you close the tab**, everything is gone. No trace left anywhere.

No data is ever sent over the network. There is no backend, no database, and no cloud storage involved. You can turn off your WiFi after the page loads and every tool will still work.

---

## Tools

### Essentials

| Tool | Description |
|------|-------------|
| **JSON Studio** | One workspace for JSON and JSON Lines: open or drop a file, then switch between formatted JSON, tree, table, schema, YAML and CSV. |
| **Format & Validate** | Prettify JSON and detect parse errors with line and column info, with a button that jumps to the error. |
| **Minify JSON** | Compress JSON by stripping all whitespace. Shows size reduction. |
| **Sort Keys** | Sort all object keys alphabetically, recursively through nested structures. |
| **Repair JSON** | Fix trailing commas, single quotes, unquoted keys, and inline comments. |
| **Escape / Unescape** | Escape a raw string for use inside a JSON value, or unescape it back. |
| **JSON Viewer** | Explore JSON as a collapsible tree. Search keys and values, and copy any node's path or value. |

### Convert

| Tool | Description                                                                       |
|------|-----------------------------------------------------------------------------------|
| **JSON to CSV** | Convert a JSON array to CSV. Headers are sorted; nested values are serialised.    |
| **CSV to JSON** | Parse CSV (including quoted fields and CRLF) into a typed JSON array.             |
| **JSON to YAML** | Hand-rolled YAML serialiser, no external library required.                        |
| **YAML to JSON** | Reads config-style YAML, including block text, inline lists, anchors and merges. Errors name the line.  |
| **JSON to XML** | Convert JSON to structured XML wrapped in `<root>`. Arrays repeat the parent tag. |
| **XML to JSON** | Parse XML back to JSON. Repeated siblings become arrays; text is type-coerced.    |
| **JSON to TypeScript** | Generate TypeScript interface definitions from any JSON object.                   |
| **JSON to Markdown** | Convert a JSON array to a Markdown table.                                         |
| **JSON to SQL** | Generate INSERT statements, with optional CREATE TABLE, for PostgreSQL, MySQL, SQLite or SQL Server. |

### Analyze & Transform

| Tool | Description |
|------|-------------|
| **JSON Merge** | Deep merge two JSON objects. Choose between replace or concat array strategy. |
| **JSON Diff** | Deep-compare two JSON objects and highlight added, removed, and changed keys. |
| **Schema Validator** | Validate JSON against a JSON Schema definition (type, required, pattern, enum, allOf, anyOf, oneOf, not, if/then/else, and more). |
| **Schema Generator** | Infer a JSON Schema (draft 2020-12) from sample data, including required keys and string formats. |
| **Flatten JSON** | Flatten nested objects to dot-notation keys (`a.b.c`, `arr[0]`). Configurable separator. |
| **Unflatten JSON** | Restore dot-notation flat keys back to a nested structure. |
| **JSON Query** | Extract values using JSONPath: `users[0].name`, `items[*].id`, slices, `$..id`, and filters such as `items[?(@.price < 10)]`. |
| **Base64 Encode/Decode** | Encode text or JSON to Base64, or decode it back. |
| **Remove Nulls** | Strip null values, empty strings, and empty collections from JSON. |
| **Pick / Omit Keys** | Extract or remove specific dot-notation key paths from a JSON object. |
| **Mock Generator** | Generate up to 50,000 realistic fake records from a list of fields or a JSON Schema. Exports JSON, CSV, SQL or TypeScript. |
| **JWT Decoder** | Decode JWT headers, payloads, and claims. Shows expiry status, time remaining, and human-readable timestamps for iat/exp/nbf. |
| **JWT Generator** | Sign JWTs with HS, RS, PS, ES256/384 or EdDSA keys. Keys stay in your browser. |

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup instructions, project structure, and how to add a new tool.

---

## License

[MIT](LICENSE)
