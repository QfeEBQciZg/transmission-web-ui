import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import LabelChips from '../components/table/LabelChips.vue'

describe('LabelChips.vue', () => {
  it('renders chips with title, style, and text', async () => {
    const app = createSSRApp(LabelChips, { labels: ['movies', '4K'] })
    const html = await renderToString(app)
    expect(html).toContain('class="label-chips"')
    expect(html).toContain('class="chip"')
    expect(html).toContain('title="movies"')
    expect(html).toContain('title="4K"')
    expect(html).toContain('movies')
    expect(html).toContain('4K')
    expect(html).toContain('background-color:hsla(')
  })

  it('deduplicates identical and trimmed labels', async () => {
    const app = createSSRApp(LabelChips, { labels: ['movies', '  movies  ', '4k', '4k'] })
    const html = await renderToString(app)
    const matches = html.match(/class="chip"/g)
    expect(matches?.length).toBe(2)
  })

  it('renders nothing for empty or whitespace-only labels', async () => {
    const app1 = createSSRApp(LabelChips, { labels: [] })
    const html1 = await renderToString(app1)
    expect(html1).toBe('<!---->')

    const app2 = createSSRApp(LabelChips, { labels: ['   ', ''] })
    const html2 = await renderToString(app2)
    expect(html2).toBe('<!---->')
  })

  it('safely handles non-array or nullish inputs without crashing', async () => {
    const appNull = createSSRApp(LabelChips, { labels: null as unknown as string[] })
    const htmlNull = await renderToString(appNull)
    expect(htmlNull).not.toContain('class="label-chips"')

    const appUndefined = createSSRApp(LabelChips, { labels: undefined })
    const htmlUndefined = await renderToString(appUndefined)
    expect(htmlUndefined).not.toContain('class="label-chips"')

    const appObj = createSSRApp(LabelChips, { labels: { not: 'array' } as unknown as string[] })
    const htmlObj = await renderToString(appObj)
    expect(htmlObj).not.toContain('class="label-chips"')
  })
})
