import type { ObjectDirective } from 'vue'

/**
 * Focuses the element when it appears, so Enter works on every screen. `v-focus="false"` doesn't.
 * The `autofocus` attribute isn't enough: browsers only honour it once per page load.
 */
export const vFocus: ObjectDirective<HTMLElement, boolean | undefined> = {
  mounted(element, { value }) {
    if (value !== false) element.focus()
  },
}
