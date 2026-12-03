import type { LxContract } from '@/lib/lx-site'

export interface Snippet {
  label: string
  text: string
}

export interface Group {
  label: string
  items: Snippet[]
}

/** Insert menus built from the site's registry (Learning v2 P2-03). */
export function snippetGroups(c: LxContract): Group[] {
  const item = (label: string, snippet?: string): Snippet[] =>
    snippet ? [{ label, text: `\n${snippet.trim()}\n\n` }] : []
  return [
    {
      label: 'Box',
      items: c.directives
        .filter((d) => d.kind !== 'text')
        .flatMap((d) => item(d.label.en, d.snippet)),
    },
    {
      label: 'Inline',
      items: c.directives
        .filter((d) => d.kind === 'text')
        .flatMap((d) =>
          d.snippet ? [{ label: d.label.en, text: d.snippet.trim() }] : [],
        ),
    },
    {
      label: 'Quiz',
      items: c.quizTypes.flatMap((q) => item(q.label.en, q.snippet)),
    },
    {
      label: 'Widget',
      items: c.widgets
        .filter((w) => w.status === 'ready')
        .flatMap((w) => item(w.label.en, w.snippet)),
    },
    {
      label: 'Block',
      items: c.fences
        .filter((f) => f.name !== 'widget' && f.name !== 'quiz')
        .flatMap((f) => item(f.label.en, f.snippet)),
    },
  ].filter((g) => g.items.length)
}
