/* ============================================
   UndoClear.js — Undo for every tool's Clear button
   ============================================ */

import { showUndo } from './Utils.js'

const FIELDS = 'textarea, input[type="text"]'

/**
 * Offer to bring back text that a Clear button removed. Works for any button
 * whose id ends in "-clear" inside a tool view.
 * @param {HTMLElement} root
 */
export function initUndoClear(root) {
  let before = []

  // Runs before the tool's own handler, while the text is still there
  root.addEventListener('click', (e) => {
    const view = e.target.closest('[id$="-clear"]')?.closest('.tool-view')
    before = view ? [...view.querySelectorAll(FIELDS)].map(field => ({ field, value: field.value })) : []
  }, true)

  // Runs after it
  root.addEventListener('click', () => {
    const cleared = before.filter(({ field, value }) => value && field.isConnected && !field.value)
    before = []
    if (!cleared.length) return
    showUndo('Input cleared', () => {
      for (const { field, value } of cleared) {
        field.value = value
        field.dispatchEvent(new Event('input', { bubbles: true }))
      }
      cleared[0].field.focus()
    })
  })
}
