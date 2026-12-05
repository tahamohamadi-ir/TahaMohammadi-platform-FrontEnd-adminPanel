/**
 * The public site's lesson renderer, loaded at run time (Learning v2 P2-02).
 *
 * The site build publishes /lx-widgets/index.json with the URLs of its LMD
 * compiler (renderPreview, registryContract) and widget runtime. The admin is
 * served from the same origin, so the preview uses exactly the code the live
 * site renders lessons with. When the files cannot be loaded (tests, an
 * offline dev server) callers fall back to the simple built-in preview.
 */

export interface LxIssue {
  code: string
  message: string
  line: number
}

export interface LxSchema {
  type?: string | string[]
  enum?: (string | number | boolean | null)[]
  properties?: Record<string, LxSchema>
  required?: string[]
  items?: LxSchema
  minItems?: number
  maxItems?: number
  additionalProperties?: boolean
  'x-ui'?: 'matrix' | 'vector' | 'list' | 'expr' | 'yaml'
  'x-label'?: { fa: string; en: string }
}

export interface LxLabel {
  fa: string
  en: string
}

export interface LxWidget {
  name: string
  status: 'ready' | 'planned'
  phase: number
  label: LxLabel
  element?: string
  schema: LxSchema
  translatable: string[]
  snippet: string
}

export interface LxEntry {
  name: string
  label: LxLabel
  snippet?: string
  kind?: 'container' | 'leaf' | 'text'
}

export interface LxContract {
  version: number
  widgets: LxWidget[]
  fences: LxEntry[]
  quizTypes: LxEntry[]
  directives: LxEntry[]
}

export interface LxPreview {
  html: string
  issues: LxIssue[]
  widgets: string[]
}

export interface LxSite {
  css: string
  js: string
  contract: LxContract
  renderPreview(source: string, opts: { locale: 'fa' | 'en' }): LxPreview
}

interface LxIndex {
  version: number
  lmd: string
  js: string
  css: string
}

interface LxModule {
  renderPreview: LxSite['renderPreview']
  registryContract: () => LxContract
}

let loading: Promise<LxSite> | null = null

async function load(): Promise<LxSite> {
  const r = await fetch('/lx-widgets/index.json', { cache: 'no-store' })
  if (!r.ok) throw new Error(`lx-widgets index: HTTP ${r.status}`)
  const index = (await r.json()) as LxIndex
  if (index.version !== 1 || !index.lmd.startsWith('/lx-widgets/'))
    throw new Error('lx-widgets index: unexpected format')
  const mod = (await import(/* @vite-ignore */ index.lmd)) as LxModule
  return {
    css: index.css,
    js: index.js,
    contract: mod.registryContract(),
    renderPreview: mod.renderPreview,
  }
}

/** Load once per page; a failure is remembered for this page load too. */
export function loadLxSite(): Promise<LxSite> {
  loading ??= load()
  return loading
}

/** The document shown in the preview iframe. */
export function previewDocument(
  site: Pick<LxSite, 'css' | 'js'>,
  html: string,
  locale: 'fa' | 'en',
  theme: 'light' | 'dark',
): string {
  const dir = locale === 'fa' ? 'rtl' : 'ltr'
  return `<!doctype html><html lang="${locale}" dir="${dir}" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${site.css}"><style>body{margin:0;padding:1rem 1.25rem 4rem;background:var(--bg,Canvas);color:var(--text,CanvasText);font-family:var(--font-body,system-ui,sans-serif);line-height:1.7}</style></head><body>${html}<script type="module" src="${site.js}"></script></body></html>`
}
