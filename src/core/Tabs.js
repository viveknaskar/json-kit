/* ============================================
   Tabs.js — Tab buttons with arrow key support
   ============================================ */

/**
 * Make a row of `role="tab"` buttons behave as tabs.
 * @param {HTMLElement[]} tabs - each with the name of its view in data-view
 * @param {(view: string) => void} onSelect
 */
export function initTabs(tabs, onSelect) {
  function select(tab) {
    for (const t of tabs) {
      t.classList.toggle('active', t === tab)
      t.setAttribute('aria-selected', String(t === tab))
      t.tabIndex = t === tab ? 0 : -1
    }
    onSelect(tab.dataset.view)
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab))
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!step) return
      e.preventDefault()
      const next = tabs[(i + step + tabs.length) % tabs.length]
      next.focus()
      select(next)
    })
  })
}
