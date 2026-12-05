import { describe, expect, it } from 'vitest'
import type { LxContract } from '@/lib/lx-site'
import { snippetGroups } from '@/lib/lmd-snippets'

const label = (en: string) => ({ en, fa: en })
const contract: LxContract = {
  version: 1,
  widgets: [
    {
      name: 'vectors',
      status: 'ready',
      phase: 1,
      label: label('Vectors'),
      schema: {},
      translatable: [],
      snippet: '```widget vectors\nid: v\n```',
    },
    {
      name: 'lif',
      status: 'planned',
      phase: 7,
      label: label('Neuron'),
      schema: {},
      translatable: [],
      snippet: '```widget lif\nid: n\n```',
    },
  ],
  fences: [
    { name: 'widget', label: label('Widget') },
    { name: 'cards', label: label('Cards'), snippet: '```cards\n- id: c\n```' },
  ],
  quizTypes: [
    {
      name: 'mcq',
      label: label('Multiple choice'),
      snippet: '```quiz\nid: q\n```',
    },
  ],
  directives: [
    {
      name: 'note',
      kind: 'container',
      label: label('Note'),
      snippet: ':::note\n:::',
    },
    {
      name: 'term',
      kind: 'text',
      label: label('Glossary term'),
      snippet: ':term[x]{#x}',
    },
  ],
}

describe('insert menus come from the site registry (P2-03)', () => {
  it('groups snippets and leaves out planned widgets', () => {
    const groups = snippetGroups(contract)
    expect(groups.map((g) => [g.label, g.items.map((i) => i.label)])).toEqual([
      ['Box', ['Note']],
      ['Inline', ['Glossary term']],
      ['Quiz', ['Multiple choice']],
      ['Widget', ['Vectors']],
      ['Block', ['Cards']],
    ])
    // Block snippets get their own lines; inline ones do not.
    expect(groups[0].items[0].text).toBe('\n:::note\n:::\n\n')
    expect(groups[1].items[0].text).toBe(':term[x]{#x}')
  })
})
