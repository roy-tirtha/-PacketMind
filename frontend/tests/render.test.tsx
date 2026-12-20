import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/App'

afterEach(() => vi.unstubAllGlobals())

function renderRoute(hash: string) {
  vi.stubGlobal('window', { location: { hash }, matchMedia: () => ({ matches: true }) })
  return renderToStaticMarkup(<App />)
}

describe('application routes', () => {
  it('renders an inspectable 3D lab topology with explicit demo provenance', () => {
    const html = renderRoute('#network')
    expect(html).toContain('Traffic in motion')
    expect(html).toContain('DEMO DATA')
    expect(html).toContain('Inspect packet PM-101')
    expect(html).toContain('Inspect Edge gateway')
    expect(html).toContain('Inspect Core switch')
  })

  it('renders interactive traffic distribution, learning lab, and honest ML workspace routes', () => {
    expect(renderRoute('#explorer')).toContain('TRAFFIC DISTRIBUTION')
    expect(renderRoute('#learn')).toContain('Group packets into flows')
    expect(renderRoute('#classify')).toContain('SIMULATED CLASSIFICATION')
    expect(renderRoute('#training')).toContain('DATASET SPLIT &amp; LEAKAGE-GUARD SIMULATOR')
    expect(renderRoute('#reports')).toContain('EXPERIMENT PROVENANCE MANIFEST')
  })

  it('keeps unimplemented ML routes honest', () => {
    const html = renderRoute('#compare')
    expect(html).toContain('Compare measured models')
    expect(html).toContain('No illustrative metrics are presented as measurements')
    expect(html).toContain('CONFUSION MATRIX INSPECTOR')
  })
})
