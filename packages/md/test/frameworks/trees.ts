// pages built from md's markers, as a tree each framework renders with its own renderer, so the tests can compare what
// they write. the values are hostile on purpose: quotes, apostrophes, angle brackets, ampersands and entities

export type Marker = 'AgentMain' | 'AgentSkip' | 'AgentOnly' | 'AgentText' | 'AgentSlot'
export type Node =
  | string
  | { tag: 'main' | 'div' | 'p' | 'span' | 'h1' | 'h2' | 'ul' | 'li' | 'em'; children: Node[] }
  | { marker: Marker; props?: { md?: string; block?: boolean; name?: string }; children: Node[] }

const el = (
  tag: 'main' | 'div' | 'p' | 'span' | 'h1' | 'h2' | 'ul' | 'li' | 'em',
  ...children: Node[]
) => ({
  tag,
  children,
})
const m = (
  marker: Marker,
  props: { md?: string; block?: boolean; name?: string },
  ...children: Node[]
) => ({
  marker,
  props,
  children,
})

export const HOSTILE = [
  `$48.00`,
  `"'><&$48`,
  `it's <b>bold</b> & "quoted"`,
  `a &amp; b &#39; c &lt;`,
  `- M: 8\n- L: 0`,
  `</affordances-md><script>alert(1)</script>`,
  `**bold** _em_ [link](/x)`,
  ``,
]

export const pages: { name: string; tree: Node }[] = [
  {
    name: 'a product page',
    tree: el(
      'main',
      m('AgentSkip', {}, el('p', 'Promo: 20% off')),
      m(
        'AgentMain',
        {},
        el('h1', 'Tee'),
        el('p', 'Price: ', m('AgentText', { md: '$48.00' }, el('span', '$48'))),
        m('AgentText', { md: '- M: 8\n- L: 0', block: true }, el('div', 'grid')),
        m('AgentOnly', {}, el('p', 'Size L is sold out.')),
        m('AgentSlot', { name: 'reviews' }, el('p', 'Loading…')),
      ),
    ),
  },
  {
    name: 'markers without a main',
    tree: el(
      'div',
      el('h1', 'Notes'),
      m('AgentOnly', {}, el('p', 'Only agents read this.')),
      m('AgentSkip', {}, el('p', 'Cookie banner')),
      el('p', 'See ', m('AgentText', { md: '[the docs](/docs)' }, el('em', 'the docs')), '.'),
      m('AgentSlot', { name: 'readme' }),
    ),
  },
  ...HOSTILE.flatMap((md, i) => [
    {
      name: `inline text #${i}`,
      tree: el('main', el('p', 'Value: ', m('AgentText', { md }, el('span', 'shown')))),
    },
    {
      name: `block text #${i}`,
      tree: el(
        'main',
        el('h2', 'Stock'),
        m('AgentText', { md, block: true }, el('ul', el('li', 'shown'))),
      ),
    },
    {
      name: `slot #${i}`,
      tree: el('main', el('h1', 'Slot'), m('AgentSlot', { name: md || 'x' }, el('p', 'fallback'))),
    },
  ]),
  {
    name: 'nested markers',
    tree: el(
      'main',
      m(
        'AgentMain',
        {},
        m('AgentSkip', {}, m('AgentText', { md: 'skipped' }, 'x')),
        m('AgentOnly', {}, m('AgentText', { md: `"only" & 'text'`, block: true }, 'y')),
        el('p', m('AgentText', { md: 'a' }, m('AgentText', { md: 'b' }, 'c'))),
      ),
    ),
  },
]
