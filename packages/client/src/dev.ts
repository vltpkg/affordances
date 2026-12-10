import type { AffordancesClient } from './affordances.ts'

type Box = {
  name: string
  available: boolean
  reason?: string
  top: number
  left: number
  width: number
  height: number
}

export type DevtoolsOptions = {
  // with ⌥ (Alt), toggles the overlay; a KeyboardEvent code
  shortcut?: string
  // where the overlay goes; it's position: fixed, so this decides only whose subtree holds it
  container?: Element
}

const mono = 'var(--font-geist-mono, ui-monospace, SFMono-Regular, monospace)'

// a marker that's a display: contents wrapper (<Affordance>) has no box of its own, so measure what's inside it;
// one spread on the control itself is the control
const measure = (marker: Element) => {
  const rects =
    getComputedStyle(marker).display === 'contents'
      ? [...marker.children].flatMap((child) => [...child.getClientRects()])
      : [...marker.getClientRects()]
  if (!rects.length) return
  const top = Math.min(...rects.map((r) => r.top))
  const left = Math.min(...rects.map((r) => r.left))
  return {
    top,
    left,
    width: Math.max(...rects.map((r) => r.right)) - left,
    height: Math.max(...rects.map((r) => r.bottom)) - top,
  }
}

const element = (tag: string, style: Partial<CSSStyleDeclaration>, text?: string) => {
  const el = document.createElement(tag)
  Object.assign(el.style, style)
  if (text !== undefined) el.textContent = text
  return el
}

// dev only: ⌥A outlines every affordance on the page with its action name and availability, and shows the last
// delta. returns the unmount
export const mountDevtools = (
  affordances: AffordancesClient,
  { shortcut = 'KeyA', container = document.body }: DevtoolsOptions = {},
) => {
  let root: HTMLElement | undefined
  let boxes: Box[] = []
  let frame = 0
  let stopWatching: (() => void) | undefined

  const render = () => {
    if (!root) return
    const { graph, lastDelta } = affordances.get()
    const outlines = boxes.map((box) => {
      const outline = element('div', {
        position: 'fixed',
        top: `${box.top - 3}px`,
        left: `${box.left - 3}px`,
        width: `${box.width + 6}px`,
        height: `${box.height + 6}px`,
        border: `1px ${box.available ? 'solid' : 'dashed'} currentColor`,
        borderRadius: '6px',
        color: 'var(--foreground, #111)',
      })
      const label = `${box.name}${box.available ? '' : ` · ${box.reason ?? 'unavailable'}`}`
      outline.append(
        element(
          'span',
          {
            position: 'absolute',
            bottom: '100%',
            left: '-1px',
            marginBottom: '2px',
            padding: '1px 5px',
            borderRadius: '4px',
            background: 'var(--foreground, #111)',
            color: 'var(--background, #fff)',
            whiteSpace: 'nowrap',
            lineHeight: '16px',
          },
          label,
        ),
      )
      return outline
    })
    const panel = element('section', {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      width: '320px',
      maxHeight: '40vh',
      overflow: 'auto',
      pointerEvents: 'auto',
      padding: '12px',
      borderRadius: '8px',
      border: '1px solid var(--border, #e5e5e5)',
      background: 'var(--background, #fff)',
      color: 'var(--foreground, #111)',
    })
    panel.setAttribute('aria-label', 'Affordances devtools')
    panel.append(
      element(
        'p',
        { margin: '0', color: 'var(--muted-foreground, #666)' },
        graph
          ? `${graph.route} · ${graph.actions.length} actions · ${boxes.length} on screen`
          : 'No graph for this page',
      ),
      element(
        'pre',
        { margin: '8px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
        lastDelta ? JSON.stringify(lastDelta, null, 2) : 'Call an action to see its delta.',
      ),
    )
    root.replaceChildren(...outlines, panel)
  }

  const update = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const actions = new Map(affordances.get().graph?.actions.map((a) => [a.name, a]))
      boxes = [...document.querySelectorAll('[data-affordances-action]')].flatMap((marker) => {
        const rect = measure(marker)
        const name = marker.getAttribute('data-affordances-action')!
        const action = actions.get(name)
        return rect
          ? [{ name, available: action?.available ?? false, reason: action?.reason, ...rect }]
          : []
      })
      render()
    })
  }

  const open = () => {
    root = element('div', {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '2147483647',
      fontFamily: mono,
      fontSize: '11px',
    })
    root.setAttribute('data-affordances-devtools', '')
    root.setAttribute('aria-live', 'polite')
    container.append(root)
    render()
    update()
    // the overlay's own redraws are mutations too: watching them would redraw forever
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !root?.contains(record.target))) update()
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true })
    addEventListener('scroll', update, { passive: true, capture: true })
    addEventListener('resize', update)
    const unsubscribe = affordances.subscribe(update)
    stopWatching = () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      removeEventListener('scroll', update, { capture: true })
      removeEventListener('resize', update)
      unsubscribe()
    }
  }

  const close = () => {
    stopWatching?.()
    stopWatching = undefined
    root?.remove()
    root = undefined
    boxes = []
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.altKey && event.code === shortcut) (root ? close : open)()
  }
  addEventListener('keydown', onKey)
  return () => {
    removeEventListener('keydown', onKey)
    close()
  }
}
