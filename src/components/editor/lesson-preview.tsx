import { useMemo, useRef } from 'react'
import { renderLmdPreview } from '@/lib/lmd-preview'
import { previewDocument, type LxIssue, type LxSite } from '@/lib/lx-site'

export type PreviewTheme = 'light' | 'dark'

/**
 * Lesson preview (Learning v2 P2-02). With the site's renderer it shows the
 * lesson exactly as the site does — real widgets, quizzes and math — in a
 * same-origin iframe; progress made there stays in memory. Without it, the
 * simple built-in preview is shown with placeholders for widgets.
 */
export function LessonPreview({
  site,
  source,
  locale,
  theme,
}: {
  site: LxSite | null | undefined
  source: string
  locale: 'fa' | 'en'
  theme: PreviewTheme
}) {
  const scroll = useRef(0)
  const result = useMemo(() => {
    if (!site) return null
    try {
      return site.renderPreview(source, { locale })
    } catch (e) {
      return {
        html: '',
        widgets: [],
        issues: [{ code: 'render', message: String(e), line: 1 }],
      }
    }
  }, [site, source, locale])
  const fallback = useMemo(
    () => (result ? null : renderLmdPreview(source)),
    [result, source],
  )
  const issues: LxIssue[] = result?.issues ?? fallback?.issues ?? []

  return (
    <div className="lmd-editor__preview" aria-label="Preview">
      {issues.length ? (
        <ul className="lmd-editor__issues" role="alert">
          {issues.map((i, n) => (
            <li key={`${i.line}-${i.code}-${n}`}>
              line {i.line}: {i.message}
            </li>
          ))}
        </ul>
      ) : null}
      {result && site ? (
        <iframe
          className="lmd-editor__frame"
          title="Lesson preview"
          srcDoc={previewDocument(site, result.html, locale, theme)}
          onLoad={(e) => {
            const win = e.currentTarget.contentWindow
            if (!win) return
            win.scrollTo(0, scroll.current)
            win.addEventListener('scroll', () => {
              scroll.current = win.scrollY
            })
          }}
        />
      ) : (
        <div
          dir={locale === 'fa' ? 'rtl' : 'ltr'}
          dangerouslySetInnerHTML={{ __html: fallback?.html ?? '' }}
        />
      )}
    </div>
  )
}
