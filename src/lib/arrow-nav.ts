type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

const directions: string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

/** How far `to` is from `from` in a direction, or null if it isn't that way. */
function distance(from: DOMRect, to: DOMRect, direction: Direction): number | null {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2)
  const dy = to.y + to.height / 2 - (from.y + from.height / 2)
  const vertical = direction === 'ArrowUp' || direction === 'ArrowDown'
  const sign = direction === 'ArrowDown' || direction === 'ArrowRight' ? 1 : -1
  const along = (vertical ? dy : dx) * sign
  const across = Math.abs(vertical ? dx : dy)
  // Left and right stay in the same row. Up and down may move sideways, but prefer not to.
  if (along < 1 || (!vertical && across > (from.height + to.height) / 2)) return null
  return along + across / 4
}

/** The scrolling list a button is in, if any. */
function scrollBox(button: Element) {
  return button.closest('[data-scroll-box]')
}

/** Whether a button can be seen, or is scrolled out of sight in its list. */
function inSight(button: Element) {
  const box = scrollBox(button)?.getBoundingClientRect()
  if (!box) return true
  const { top, bottom } = button.getBoundingClientRect()
  const middle = (top + bottom) / 2
  return middle > box.top && middle < box.bottom
}

/** Lets the arrow keys move between the buttons and text boxes on screen. Enter then presses one. */
export function installArrowNavigation() {
  window.addEventListener('keydown', (event) => {
    // A screen can handle an arrow key itself.
    if (event.defaultPrevented) return
    if (!directions.includes(event.key) || event.ctrlKey || event.altKey || event.metaKey) return
    // Includes text boxes, so the arrow keys can move out of them again.
    const buttons = [
      ...document.querySelectorAll<HTMLElement>(
        'main button:enabled, main input:enabled:not([hidden])',
      ),
    ]
    const current = buttons.find((button) => button === document.activeElement)
    let target = current ? undefined : buttons[0]
    if (current) {
      const box = scrollBox(current)
      const sideways = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      // Going sideways out of a list, anything beside the list will do, not just beside the row.
      const from = (sideways && box ? box : current).getBoundingClientRect()
      let best = Infinity
      for (const button of buttons) {
        const otherBox = scrollBox(button)
        if (otherBox && otherBox !== box) {
          // From outside a list, only the buttons that can be seen count.
          if (!inSight(button)) continue
          // A list beside the current button isn't above or below it.
          const { top, bottom } = otherBox.getBoundingClientRect()
          if (!sideways && top < from.bottom && bottom > from.top) continue
        }
        const d = distance(from, button.getBoundingClientRect(), event.key as Direction)
        if (d !== null && d < best) {
          best = d
          target = button
        }
      }
    }
    // With nowhere to go, the arrow key scrolls the page as usual.
    if (!target) return
    event.preventDefault()
    target.focus()
  })
}
