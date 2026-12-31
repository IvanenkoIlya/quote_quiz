/** Sizes in rem for the elements marked `data-fit-text`, which give way before the rest does. */
const MAX_TEXT_REM = 4
const MIN_TEXT_REM = 1
const TEXT_STEP = 0.25

/** How far the whole page may shrink, compared to its normal size. */
const MIN_SCALE = 0.2
const SCALE_STEP = 0.02

/** How far a title marked `data-one-line` may shrink. If that's not enough, it wraps instead. */
const MIN_TITLE_SCALE = 0.5

/** Shrinks titles that are too long for one line. */
function fitTitles() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  for (const title of document.querySelectorAll<HTMLElement>('[data-one-line]')) {
    title.style.fontSize = ''
    title.style.whiteSpace = 'nowrap'
    if (title.scrollWidth <= title.clientWidth) continue
    // A little smaller than it has to be, because the widths are rounded.
    const scale = (title.clientWidth / title.scrollWidth) * 0.99
    if (scale < MIN_TITLE_SCALE) {
      title.style.whiteSpace = ''
    } else {
      const size = parseFloat(getComputedStyle(title).fontSize) / rem
      title.style.fontSize = `${(size * scale).toFixed(3)}rem`
    }
  }
}

export function pageOverflows(): boolean {
  const page = document.documentElement
  return page.scrollHeight > page.clientHeight || page.scrollWidth > page.clientWidth
}

/**
 * Makes the page fit in the window, so that it never needs to scroll.
 * The normal size already follows the window (see `font-size` in style.css). This handles content
 * that's too long for it: first by shrinking long titles and the quotes, then by shrinking everything.
 */
export function fitPage() {
  const page = document.documentElement
  const texts = [...document.querySelectorAll<HTMLElement>('[data-fit-text]')].map((element) => ({
    element,
    size: MAX_TEXT_REM,
    // Can be set higher around a quote, to shrink everything else sooner.
    min: Number(element.closest<HTMLElement>('[data-min-text]')?.dataset.minText ?? MIN_TEXT_REM),
  }))

  // Turns off transitions, which would otherwise make the sizes lag behind while measuring.
  page.classList.add('fitting')
  page.style.setProperty('--fit', '1')

  fitTitles()
  for (const { element, size } of texts) element.style.fontSize = `${size}rem`
  while (pageOverflows()) {
    // The tallest one first, so that a short quote stays big next to a long one.
    const [tallest] = texts
      .filter(
        ({ element, size, min }) =>
          size > min &&
          // Otherwise smaller text wouldn't save any space.
          element.offsetHeight > (parseFloat(getComputedStyle(element).minHeight) || 0) + 1,
      )
      .sort((a, b) => b.element.offsetHeight - a.element.offsetHeight)
    if (!tallest) break
    tallest.size -= TEXT_STEP
    tallest.element.style.fontSize = `${tallest.size}rem`
  }
  for (let scale = 1 - SCALE_STEP; scale >= MIN_SCALE && pageOverflows(); scale -= SCALE_STEP) {
    page.style.setProperty('--fit', scale.toFixed(2))
  }

  // Applies the final sizes before transitions are back on, so they don't animate.
  page.getBoundingClientRect()
  page.classList.remove('fitting')
}
