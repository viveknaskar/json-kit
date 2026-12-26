/* ============================================
   main.js — Entry point
   ============================================ */

// Styles
import './styles/fonts.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/tools.css'

// App shell
import App from './core/App.js'
import { initTheme } from './core/Theme.js'

// Tool modules
import { init as initJsonStudio    } from './tools/JsonStudio.js'
import { init as initFormatJson    } from './tools/FormatJson.js'
import { init as initMinifyJson    } from './tools/MinifyJson.js'
import { init as initSortKeys      } from './tools/SortKeys.js'
import { init as initJsonToCsv     } from './tools/JsonToCsv.js'
import { init as initCsvToJson     } from './tools/CsvToJson.js'
import { init as initJsonToYaml    } from './tools/JsonToYaml.js'
import { init as initYamlToJson    } from './tools/YamlToJson.js'
import { init as initJsonDiff      } from './tools/JsonDiff.js'
import { init as initJsonSchema    } from './tools/JsonSchema.js'
import { init as initFlattenJson   } from './tools/FlattenJson.js'
import { init as initUnflattenJson } from './tools/UnflattenJson.js'
import { init as initJsonQuery     } from './tools/JsonQuery.js'
import { init as initRepairJson   } from './tools/RepairJson.js'
import { init as initEscapeJson   } from './tools/EscapeJson.js'
import { init as initJsonToXml    } from './tools/JsonToXml.js'
import { init as initXmlToJson    } from './tools/XmlToJson.js'
import { init as initJsonMerge         } from './tools/JsonMerge.js'
import { init as initJsonToTypeScript } from './tools/JsonToTypeScript.js'
import { init as initJsonToMarkdownTable } from './tools/JsonToMarkdownTable.js'
import { init as initBase64Json       } from './tools/Base64Json.js'
import { init as initRemoveNulls      } from './tools/RemoveNulls.js'
import { init as initPickOmitKeys     } from './tools/PickOmitKeys.js'
import { init as initMockJson         } from './tools/MockJson.js'
import { init as initJwtDecode        } from './tools/JwtDecode.js'
import { init as initJwtEncode        } from './tools/JwtEncode.js'
import { init as initJsonViewer       } from './tools/JsonViewer.js'
import { init as initJsonToSql        } from './tools/JsonToSql.js'
import { init as initJsonSchemaGenerator } from './tools/JsonSchemaGenerator.js'

document.addEventListener('DOMContentLoaded', () => {
  // Boot the SPA shell
  const app = new App(document.getElementById('app'))
  initTheme()

  // Initialize all tools (wire up event listeners)
  initJsonStudio()
  initFormatJson()
  initMinifyJson()
  initSortKeys()
  initJsonToCsv()
  initCsvToJson()
  initJsonToYaml()
  initYamlToJson()
  initJsonDiff()
  initJsonSchema()
  initFlattenJson()
  initUnflattenJson()
  initJsonQuery()
  initRepairJson()
  initEscapeJson()
  initJsonToXml()
  initXmlToJson()
  initJsonMerge()
  initJsonToTypeScript()
  initJsonToMarkdownTable()
  initBase64Json()
  initRemoveNulls()
  initPickOmitKeys()
  initMockJson()
  initJwtDecode()
  initJwtEncode()
  initJsonViewer()
  initJsonToSql()
  initJsonSchemaGenerator()

  // Restore view from URL hash (e.g. direct link to a tool)
  app.restoreFromHash()
})
