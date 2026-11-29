import { describe, expect, it } from 'vitest'
import { renderLmdPreview } from './lmd-preview'

describe('renderLmdPreview', () => {
  it('renders math, boxes and placeholders for interactive blocks', () => {
    const { html, issues } = renderLmdPreview(
      '## Step\n\n:::definition[Span]\nAll $c_1u$.\n:::\n\n```quiz\nid: q1\ntype: mcq\n```\n',
    )
    expect(issues).toEqual([])
    expect(html).toContain('class="katex"')
    expect(html).toContain('lmd-box--definition')
    expect(html).toContain('quiz · q1')
  })

  it('flags unknown boxes and level-one headings', () => {
    const { issues } = renderLmdPreview('# Title\n\n:::nope\nx\n:::\n')
    expect(issues.map((i) => i.code)).toEqual([
      'heading-h1',
      'unknown-directive',
    ])
  })

  it('shows a lines stage as a labelled widget block', () => {
    const { html, issues } = renderLmdPreview(
      ':::stage\n```widget lines\nid: s1\neqs:\n  - [1, 1, 3]\n  - [1, -1, 1]\n```\n:::\n',
    )
    expect(issues).toEqual([])
    expect(html).toContain('widget lines · s1')
  })
})
