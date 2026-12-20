import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/App'

afterEach(() => vi.unstubAllGlobals())

function renderRoute(hash: string) {
  vi.stubGlobal('window', { location: { hash }, matchMedia: () => ({ matches: true }) })
  return renderToStaticMarkup(<App />)
}

describe('application routes', () => {
  it('renders an inspectable network with explicit demo provenance', () => {
    const html = renderRoute('#network')
    expect(html).toContain('Traffic in motion')
    expect(html).toContain('DEMO DATA')
    expect(html).toContain('Inspect packet PM-101')
    expect(html).toContain('Inspect Edge gateway')
  })

  it('keeps unimplemented ML routes honest', () => {
    const html = renderRoute('#compare')
    expect(html).toContain('Compare measured models')
    expect(html).toContain('No illustrative metrics are presented as measurements')
  })
})
