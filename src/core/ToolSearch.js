/* ============================================
   ToolSearch.js — Filter the tools on the home page
   ============================================ */

/**
 * Find the tools that contain every word of the query in their name,
 * description or keywords, ignoring case. An empty query matches all of them.
 * @param {{ name: string, desc: string, keywords?: string }[]} tools
 * @param {string} query
 * @returns {object[]}
 */
export function matchTools(tools, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return tools.filter(({ name, desc, keywords = '' }) => {
    const text = `${name} ${desc} ${keywords}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/**
 * Wire up the home page search field.
 * @param {object[]} tools
 * @param {{ openTool: (id: string) => void, goHome: () => void }} actions
 * @returns {{ clear: () => void }}
 */
export function initToolSearch(tools, { openTool, goHome }) {
  const input    = document.getElementById('tool-search')
  const status   = document.getElementById('tool-search-status')
  const page     = document.querySelector('.tools-page')
  const home     = document.getElementById('view-home')
  const about    = document.getElementById('section-about')
  const sections = [...document.querySelectorAll('.tools-section')]
  let first = null

  function update() {
    const searching = input.value.trim() !== ''
    const matches   = matchTools(tools, input.value)
    const ids       = new Set(matches.map(t => t.id))

    // Cards fade in on page load, which would flicker on every keystroke
    page.classList.add('settled')
    for (const section of sections) {
      const cards = [...section.querySelectorAll('.tool-card')]
      for (const card of cards) card.hidden = !ids.has(card.dataset.tool)
      section.hidden = cards.every(card => card.hidden)
    }
    about.hidden = searching
    home.classList.toggle('searching', searching)

    first = searching ? matches[0] : null
    if (!searching) status.textContent = ''
    else if (!first) status.textContent = 'No tools match. Try a format such as CSV, or an action such as compare.'
    else status.textContent = `${matches.length} tool${matches.length !== 1 ? 's' : ''}. Press Enter to open ${first.name}.`
  }

  function clear() {
    if (!input.value) return
    input.value = ''
    update()
  }

  input.addEventListener('input', update)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && first) {
      e.preventDefault()
      openTool(first.id)
      // Ready to paste; otherwise focus would stay on this hidden field
      document.querySelector(`#view-${first.id} textarea`)?.focus({ preventScroll: true })
    }
    if (e.key === 'Escape') clear()
  })

  // "/" jumps to the search from anywhere except a field being typed in
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
    // offsetParent is null for a field left focused in a view that is now hidden
    if (e.target.closest?.('input, textarea, select')?.offsetParent) return
    e.preventDefault()
    if (!input.offsetParent) goHome()
    input.focus()
  })

  return { clear }
}
