/** Sizes in rem for the element marked `data-fit-text`, which gives way before the rest does. */
const MAX_TEXT_REM = 4
const MIN_TEXT_REM = 1
const TEXT_STEP = 0.25

/** How far the whole page may shrink, compared to its normal size. */
const MIN_SCALE = 0.2
const SCALE_STEP = 0.02

export function pageOverflows(): boolean {
  const page = document.documentElement
  return page.scrollHeight > page.clientHeight || page.scrollWidth > page.clientWidth
}

/**
 * Makes the page fit in the window, so that it never needs to scroll.
 * The normal size already follows the window (see `font-size` in style.css). This handles content
 * that's too long for it: first by shrinking the quote, then by shrinking everything.
 */
export function fitPage() {
  const page = document.documentElement
  const text = document.querySelector<HTMLElement>('[data-fit-text]')

  // Turns off transitions, which would otherwise make the sizes lag behind while measuring.
  page.classList.add('fitting')
  page.style.setProperty('--fit', '1')

  if (text) {
    for (let size = MAX_TEXT_REM; size >= MIN_TEXT_REM; size -= TEXT_STEP) {
      text.style.fontSize = `${size}rem`
      if (!pageOverflows()) break
    }
  }
  for (let scale = 1 - SCALE_STEP; scale >= MIN_SCALE && pageOverflows(); scale -= SCALE_STEP) {
    page.style.setProperty('--fit', scale.toFixed(2))
  }

  // Applies the final sizes before transitions are back on, so they don't animate.
  page.getBoundingClientRect()
  page.classList.remove('fitting')
}
