// Cancel only downward overscroll at the boundary. Normal scrolling inside
// the page, a sheet, or a dropdown and multi-touch zoom remain available.
export function installOverscrollGuard() {
  let lastX = 0
  let lastY = 0

  document.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return
    lastX = event.touches[0].clientX
    lastY = event.touches[0].clientY
  }, { passive: true })

  document.addEventListener('touchmove', (event) => {
    if (event.touches.length !== 1) return
    const touch = event.touches[0]
    const deltaX = touch.clientX - lastX
    const deltaY = touch.clientY - lastY
    lastX = touch.clientX
    lastY = touch.clientY
    if (deltaY <= 0 || Math.abs(deltaX) >= Math.abs(deltaY)) return

    let element = event.target instanceof Element ? event.target : null
    while (element && element !== document.documentElement) {
      const overflow = getComputedStyle(element).overflowY
      if (/(auto|scroll|overlay)/.test(overflow) && element.scrollHeight > element.clientHeight && element.scrollTop > 0) return
      element = element.parentElement
    }
    if (getComputedStyle(document.documentElement).overflowY !== 'hidden' && window.scrollY > 0) return
    if (event.cancelable) event.preventDefault()
  }, { passive: false })
}

export function installViewportBounds() {
  const viewport = window.visualViewport
  function update() {
    document.documentElement.style.setProperty('--visible-height', (viewport?.height ?? window.innerHeight) + 'px')
    document.documentElement.style.setProperty('--visible-top', (viewport?.offsetTop ?? 0) + 'px')
  }
  update()
  window.addEventListener('resize', update, { passive: true })
  viewport?.addEventListener('resize', update, { passive: true })
  viewport?.addEventListener('scroll', update, { passive: true })
}
