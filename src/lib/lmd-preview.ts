/**
 * Admin preview of Lesson Markdown (LMD v1, Learning plan §4 / A-L03).
 * Same parser and KaTeX as the public site; boxes render as plain framed
 * blocks and quizzes, cards and widgets as labelled placeholders. The public
 * site's compiler (Front-End/public-site/src/lib/learning/lmd.ts) is the
 * reference rendering; the backend validator is the gate on save.
 */
import rehypeKatex from 'rehype-katex'
import rehypeStringify from 'rehype-stringify'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'

interface Node {
  type: string
  name?: string
  lang?: string | null
  meta?: string | null
  value?: string
  children?: Node[]
  data?: Record<string, unknown>
  position?: { start: { line: number } }
}

const CONTAINERS = new Set([
  'intuition',
  'definition',
  'theorem',
  'proof',
  'example',
  'pitfall',
  'note',
  'summary',
  'xray',
  'stage',
  'depth',
  'level',
  'exercise',
  'hint',
  'solution',
  'feynman',
])
const FENCES = new Set(['quiz', 'cards', 'widget', 'conceptmap'])

const parser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkDirective)
const toHtml = unified()
  .use(remarkRehype)
  .use(rehypeKatex, {
    throwOnError: false,
    strict: false,
    macros: { '\\R': '\\mathbb{R}' },
  })
  .use(rehypeStringify)

export interface PreviewIssue {
  line: number
  code: string
  message: string
}

function walk(node: Node, issues: PreviewIssue[]): void {
  const line = node.position?.start.line ?? 1
  if (node.type === 'containerDirective') {
    if (!CONTAINERS.has(node.name ?? ''))
      issues.push({
        line,
        code: 'unknown-directive',
        message: `unknown box :::${node.name}`,
      })
    const first = node.children?.[0]
    let label = node.name ?? ''
    if (first?.type === 'paragraph' && first.data?.directiveLabel) {
      label = (first.children ?? []).map((c) => c.value ?? '').join('') || label
      node.children = node.children!.slice(1)
    }
    node.data = {
      hName: 'div',
      hProperties: { className: ['lmd-box', `lmd-box--${node.name}`] },
    }
    node.children = [
      {
        type: 'paragraph',
        data: { hProperties: { className: ['lmd-box__label'] } },
        children: [{ type: 'text', value: label }],
      },
      ...(node.children ?? []),
    ]
  } else if (node.type === 'leafDirective') {
    node.data = {
      hName: 'div',
      hProperties: { className: ['lmd-block'] },
      hChildren: [{ type: 'text', value: `::${node.name}` }],
    }
  } else if (node.type === 'textDirective') {
    node.data = { hName: 'span' }
  } else if (
    node.type === 'code' &&
    FENCES.has((node.lang ?? '').toLowerCase())
  ) {
    const id = /(^|\n)id:\s*(.+)/.exec(node.value ?? '')?.[2] ?? ''
    const kind = `${node.lang}${node.meta ? ` ${node.meta}` : ''}`
    Object.assign(node, {
      type: 'lmdBlock',
      data: {
        hName: 'div',
        hProperties: { className: ['lmd-block'] },
        hChildren: [{ type: 'text', value: `${kind}${id ? ` · ${id}` : ''}` }],
      },
    })
    return
  } else if (
    node.type === 'heading' &&
    (node as { depth?: number }).depth === 1
  ) {
    issues.push({ line, code: 'heading-h1', message: 'use ## for steps' })
  }
  node.children?.forEach((c) => walk(c, issues))
}

export function renderLmdPreview(source: string): {
  html: string
  issues: PreviewIssue[]
} {
  const issues: PreviewIssue[] = []
  try {
    const tree = parser.parse(source ?? '') as unknown as Node
    walk(tree, issues)
    const hast = toHtml.runSync(tree as never)
    return { html: String(toHtml.stringify(hast as never)), issues }
  } catch (err) {
    return {
      html: '',
      issues: [{ line: 1, code: 'error', message: (err as Error).message }],
    }
  }
}
