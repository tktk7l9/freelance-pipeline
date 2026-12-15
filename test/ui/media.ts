/**
 * Controllable window.matchMedia. Tests call setMedia() to act as a phone (narrow, touch) or a
 * desktop; every query not listed answers false.
 */
// Reduced motion is always on: with it Mantine skips height/opacity transitions that never finish
// in jsdom (no transitionend), so Collapse and friends settle immediately.
const ALWAYS = ['(prefers-reduced-motion: reduce)']
let matching = new Set<string>(ALWAYS)

// jsdom 31 also evaluates the CSS media queries Mantine injects for hiddenFrom / visibleFrom, at
// its fixed 1024px viewport, which cannot be narrowed. While a test acts as a phone, this sheet
// flips those classes the way a narrow screen would, so the CSS agrees with matchMedia;
// showBothLayouts() keeps the phone-only and desktop-only parts visible together.
const BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl']
const rule = (kind: 'hidden' | 'visible', display: string) =>
  `${BREAKPOINTS.map((b) => `html body .mantine-${kind}-from-${b}`).join(', ')} { display: ${display} !important; }`
const LAYOUT_CSS = {
  phone: [rule('hidden', 'block'), rule('visible', 'none')].join('\n'),
  both: [rule('hidden', 'block'), rule('visible', 'block')].join('\n'),
}

function layoutCss(mode: keyof typeof LAYOUT_CSS | null) {
  document.getElementById('test-layout-media')?.remove()
  if (mode === null) return
  const sheet = document.createElement('style')
  sheet.id = 'test-layout-media'
  sheet.textContent = LAYOUT_CSS[mode]
  document.head.appendChild(sheet)
}

export function setMedia(queries: string[]) {
  matching = new Set([...ALWAYS, ...queries])
  layoutCss(queries.includes('(max-width: 48em)') ? 'phone' : null)
}

/** Show the phone-only and the desktop-only navigation at once, as jsdom did before it applied CSS. */
export function showBothLayouts() {
  layoutCss('both')
}

export function resetMedia() {
  matching = new Set(ALWAYS)
  layoutCss(null)
}

/** Queries used by the app */
export const PHONE = ['(max-width: 48em)', '(max-width: 47.99em)', '(pointer: coarse)']

window.matchMedia = (query: string) =>
  ({
    matches: matching.has(query),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList
