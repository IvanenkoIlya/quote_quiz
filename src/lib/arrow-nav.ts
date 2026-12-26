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
  if (along < 1 || (!vertical && across > from.height / 2)) return null
  return along + across / 4
}

/** Lets the arrow keys move between the buttons on screen. Enter then presses one. */
export function installArrowNavigation() {
  window.addEventListener('keydown', (event) => {
    // A screen can handle an arrow key itself.
    if (event.defaultPrevented) return
    if (!directions.includes(event.key) || event.ctrlKey || event.altKey || event.metaKey) return
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('main button:enabled')]
    const current = buttons.find((button) => button === document.activeElement)
    let target = current ? undefined : buttons[0]
    if (current) {
      const from = current.getBoundingClientRect()
      let best = Infinity
      for (const button of buttons) {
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
