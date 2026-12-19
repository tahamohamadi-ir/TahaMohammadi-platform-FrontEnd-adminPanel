import { useCallback, useEffect, useState } from 'react'

import {
  fetchResume,
  saveResume,
  type ResumeData,
  type ResumeLocale,
  type ResumeVariant,
} from '@/lib/api/resumes'
import { usePreferences } from '@/lib/preferences/PreferencesProvider'

const EMPTY_DATA: ResumeData = {
  header: { fullName: '', headline: '', location: '', email: '', links: [] },
  summary: '',
  researchInterests: [],
  education: [],
  experience: [],
  projects: [],
  publications: [],
  skills: [],
  certificates: [],
  languages: [],
}

export function ResumeEditorPage() {
  const { locale: uiLocale } = usePreferences()
  const isFa = uiLocale === 'fa'

  const [variant, setVariant] = useState<ResumeVariant>('academic')
  const [locale, setLocale] = useState<ResumeLocale>('en')
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState('draft')
  const [ifMatch, setIfMatch] = useState<string | undefined>(undefined)
  const [data, setData] = useState<ResumeData>(EMPTY_DATA)
  const [mode, setMode] = useState<'form' | 'json'>('form')
  const [rawJson, setRawJson] = useState(JSON.stringify(EMPTY_DATA, null, 2))
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{
    kind: 'ok' | 'err'
    text: string
  } | null>(null)

  const load = useCallback(async (v: ResumeVariant, l: ResumeLocale) => {
    setLoading(true)
    setNotice(null)
    try {
      const doc = await fetchResume(v, l)
      if (doc) {
        setTitle(doc.title)
        setStatus(doc.status)
        setIfMatch(doc.updatedAt)
        setData(doc.data ?? EMPTY_DATA)
        setRawJson(JSON.stringify(doc.data ?? EMPTY_DATA, null, 2))
      } else {
        const defaultTitle =
          v === 'academic'
            ? l === 'fa'
              ? 'رزومه آکادمیک (فارسی)'
              : 'Academic CV (English)'
            : l === 'fa'
              ? 'رزومه حرفه‌ای (فارسی)'
              : 'Industry Resume (English)'
        setTitle(defaultTitle)
        setStatus('draft')
        setIfMatch(undefined)
        setData(EMPTY_DATA)
        setRawJson(JSON.stringify(EMPTY_DATA, null, 2))
      }
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to load resume.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(variant, locale)
  }, [variant, locale, load])

  async function handleSave(targetStatus: 'draft' | 'published') {
    setSaving(true)
    setNotice(null)
    try {
      const nextData =
        mode === 'json' ? (JSON.parse(rawJson) as ResumeData) : data
      const saved = await saveResume(
        variant,
        locale,
        { title, data: nextData, status: targetStatus },
        ifMatch,
      )
      setStatus(saved.status)
      setIfMatch(saved.updatedAt)
      setData(saved.data)
      setRawJson(JSON.stringify(saved.data, null, 2))
      setNotice({
        kind: 'ok',
        text:
          targetStatus === 'published'
            ? isFa
              ? 'رزومه منتشر شد.'
              : 'Resume published.'
            : isFa
              ? 'پیش‌نویس ذخیره شد.'
              : 'Draft saved.',
      })
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Save failed.',
      })
    } finally {
      setSaving(false)
    }
  }

  function updateHeader(
    key: keyof NonNullable<ResumeData['header']>,
    val: string,
  ) {
    setData((prev) => ({
      ...prev,
      header: { ...(prev.header ?? {}), [key]: val },
    }))
  }

  const exportUrl = `/api/v1/cv/${locale}/${variant}/export?format=html&print=1`

  return (
    <div
      style={{
        maxWidth: 960,
        margin: '0 auto',
        padding: 24,
        display: 'grid',
        gap: 16,
      }}
    >
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>
            {isFa
              ? 'ویرایشگر داده‌محور رزومه'
              : 'Structured CV / Resume Editor'}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.75 }}>
            {isFa
              ? 'رزومه به‌عنوان داده ذخیره می‌شود و هنگام دانلود به‌صورت PDF (چاپ A4)، Markdown یا JSON تولید می‌گردد.'
              : 'Edit once as structured data — visitors generate fresh A4 PDF, Markdown, or JSON on download.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              border: '1px solid var(--border, #334155)',
            }}
          >
            {status}
          </span>
          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid var(--border, #334155)',
              textDecoration: 'none',
              fontSize: 13,
            }}
          >
            {isFa ? 'پیش‌نمایش / PDF' : 'Preview / PDF'}
          </a>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
        }}
      >
        {(['academic', 'industry'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={variant === v}
            onClick={() => setVariant(v)}
            style={{
              padding: '6px 14px',
              borderRadius: 6,
              border: '1px solid var(--border, #334155)',
              fontWeight: variant === v ? 700 : 400,
              cursor: 'pointer',
            }}
          >
            {v === 'academic'
              ? isFa
                ? 'آکادمیک'
                : 'Academic CV'
              : isFa
                ? 'حرفه‌ای / صنعتی'
                : 'Industry Resume'}
          </button>
        ))}
        <span style={{ opacity: 0.4 }}>|</span>
        {(['en', 'fa'] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={locale === l}
            onClick={() => setLocale(l)}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid var(--border, #334155)',
              fontWeight: locale === l ? 700 : 400,
              cursor: 'pointer',
            }}
          >
            {l.toUpperCase()}
          </button>
        ))}
        <span style={{ opacity: 0.4 }}>|</span>
        <button
          type="button"
          onClick={() => {
            if (mode === 'form') setRawJson(JSON.stringify(data, null, 2))
            else {
              try {
                setData(JSON.parse(rawJson) as ResumeData)
              } catch {
                setNotice({ kind: 'err', text: 'Invalid JSON syntax.' })
                return
              }
            }
            setMode(mode === 'form' ? 'json' : 'form')
          }}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid var(--border, #334155)',
            cursor: 'pointer',
          }}
        >
          {mode === 'form' ? 'JSON' : isFa ? 'فرم' : 'Form'}
        </button>
      </div>

      {notice && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: 6,
            border: `1px solid ${notice.kind === 'ok' ? '#097b69' : '#b3261e'}`,
            fontSize: 13,
          }}
        >
          {notice.text}
        </div>
      )}

      {loading ? (
        <p>{isFa ? 'در حال بارگذاری…' : 'Loading…'}</p>
      ) : mode === 'json' ? (
        <label style={{ display: 'grid', gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Resume JSON</span>
          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            rows={26}
            dir="ltr"
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: 12,
              padding: 12,
              borderRadius: 8,
              border: '1px solid var(--border, #334155)',
              width: '100%',
            }}
          />
        </label>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {isFa ? 'عنوان رزومه' : 'Title'}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                padding: 8,
                borderRadius: 6,
                border: '1px solid var(--border, #334155)',
              }}
            />
          </label>

          <fieldset
            style={{
              border: '1px solid var(--border, #334155)',
              borderRadius: 8,
              padding: 16,
              display: 'grid',
              gap: 10,
            }}
          >
            <legend>{isFa ? 'اطلاعات سربرگ' : 'Header'}</legend>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 10,
              }}
            >
              <input
                type="text"
                placeholder={isFa ? 'نام کامل' : 'Full name'}
                value={data.header?.fullName ?? ''}
                onChange={(e) => updateHeader('fullName', e.target.value)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid var(--border, #334155)',
                }}
              />
              <input
                type="text"
                placeholder={isFa ? 'عنوان تخصصی' : 'Headline'}
                value={data.header?.headline ?? ''}
                onChange={(e) => updateHeader('headline', e.target.value)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid var(--border, #334155)',
                }}
              />
              <input
                type="text"
                placeholder={isFa ? 'موقعیت مکانی' : 'Location'}
                value={data.header?.location ?? ''}
                onChange={(e) => updateHeader('location', e.target.value)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid var(--border, #334155)',
                }}
              />
              <input
                type="email"
                placeholder={isFa ? 'ایمیل' : 'Email'}
                value={data.header?.email ?? ''}
                onChange={(e) => updateHeader('email', e.target.value)}
                style={{
                  padding: 8,
                  borderRadius: 6,
                  border: '1px solid var(--border, #334155)',
                }}
              />
            </div>
          </fieldset>

          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {isFa ? 'خلاصه حرفه‌ای' : 'Summary'}
            </span>
            <textarea
              rows={4}
              value={data.summary ?? ''}
              onChange={(e) =>
                setData((prev) => ({ ...prev, summary: e.target.value }))
              }
              style={{
                padding: 10,
                borderRadius: 6,
                border: '1px solid var(--border, #334155)',
              }}
            />
          </label>

          <p style={{ margin: 0, fontSize: 12, opacity: 0.75 }}>
            {isFa
              ? 'برای ویرایش جزئیات تحصیلات، سوابق شغلی، پروژه‌ها، مقالات، مهارت‌ها و گواهی‌ها به تب JSON بروید یا از ابزار taha-cms MCP استفاده کنید.'
              : 'Use the JSON tab (or taha-cms MCP) to edit Education, Experience, Projects, Publications, Skills, and Certificates in bulk.'}
          </p>
        </div>
      )}

      <footer style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave('draft')}
          style={{
            padding: '8px 16px',
            borderRadius: 6,
            border: '1px solid var(--border, #334155)',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {isFa ? 'ذخیره پیش‌نویس' : 'Save Draft'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave('published')}
          style={{
            padding: '8px 16px',
            borderRadius: 6,
            border: 0,
            background: '#097b69',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {isFa ? 'انتشار' : 'Publish'}
        </button>
      </footer>
    </div>
  )
}
