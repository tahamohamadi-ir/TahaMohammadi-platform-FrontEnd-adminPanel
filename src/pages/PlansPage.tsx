import { useState } from 'react'
import { toast } from 'sonner'

import { Notice, Table, TextField } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import {
  useCreatePlan,
  useDeletePlan,
  usePlans,
} from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

export function PlansPage() {
  const tr = useTr()
  const plans = usePlans()
  const create = useCreatePlan()
  const del = useDeletePlan()

  const [slug, setSlug] = useState('')
  const [titleFa, setTitleFa] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [scopesText, setScopesText] = useState('course:*')
  const [monthlyCredits, setMonthlyCredits] = useState('0')
  const [durationDays, setDurationDays] = useState('')
  const [priceIrt, setPriceIrt] = useState('')
  const [priceUsdCents, setPriceUsdCents] = useState('')

  async function handleCreate() {
    const includedScopes = scopesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((part) => {
        const [targetType, targetKey = '*'] = part.split(':')
        return { targetType: targetType.trim(), targetKey: targetKey.trim() }
      })
    try {
      await create.mutateAsync({
        slug: slug.trim(),
        titleFa: titleFa.trim(),
        titleEn: titleEn.trim(),
        includedScopes,
        monthlyCreditGrant: Number(monthlyCredits || 0),
        durationDays: durationDays ? Number(durationDays) : null,
        priceIrt: priceIrt ? Number(priceIrt) : null,
        priceUsdCents: priceUsdCents ? Number(priceUsdCents) : null,
      })
      setSlug('')
      setTitleFa('')
      setTitleEn('')
      toast.success(tr('Saved'))
    } catch {
      toast.error('Could not create plan.')
    }
  }

  return (
    <main className="page">
      <h1>{tr('Plans & Bundles')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        Reusable bundles combining course/feature scopes, optional monthly
        credit grants, duration and reference prices.
      </p>

      <section className="admin-panel space-y-4">
        <h2>Create Plan</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            id="plan-slug"
            label="Slug"
            value={slug}
            onChange={setSlug}
            placeholder="pro-all"
          />
          <TextField
            id="plan-fa"
            label="Title (FA)"
            value={titleFa}
            onChange={setTitleFa}
          />
          <TextField
            id="plan-en"
            label="Title (EN)"
            value={titleEn}
            onChange={setTitleEn}
          />
          <TextField
            id="plan-scopes"
            label="Scopes (comma-separated)"
            value={scopesText}
            onChange={setScopesText}
            placeholder="course:*, feature:stt.transcribe.hq"
          />
          <TextField
            id="plan-credits"
            label="Monthly credits"
            value={monthlyCredits}
            onChange={setMonthlyCredits}
          />
          <TextField
            id="plan-days"
            label="Duration days (blank=permanent)"
            value={durationDays}
            onChange={setDurationDays}
          />
          <TextField
            id="plan-irt"
            label="Price (IRT)"
            value={priceIrt}
            onChange={setPriceIrt}
          />
          <TextField
            id="plan-usd"
            label="Price (USD cents)"
            value={priceUsdCents}
            onChange={setPriceUsdCents}
          />
        </div>
        <button
          type="button"
          className="admin-button"
          disabled={
            !slug.trim() ||
            !titleFa.trim() ||
            !titleEn.trim() ||
            create.isPending
          }
          onClick={() => void handleCreate()}
        >
          {tr('Create')}
        </button>
      </section>

      <section className="admin-panel">
        {plans.isLoading ? <LoadingState label="Loading plans…" /> : null}
        {plans.isError ? (
          <Notice tone="error" title="Could not load plans" />
        ) : null}
        {plans.data ? (
          plans.data.items.length === 0 ? (
            <EmptyState title="No plans created yet." />
          ) : (
            <Table
              caption="Plans"
              rows={plans.data.items}
              rowKey={(p) => p.id}
              columns={[
                {
                  key: 'slug',
                  header: 'Slug',
                  render: (p) => <code dir="ltr">{p.slug}</code>,
                },
                {
                  key: 'titles',
                  header: 'Title',
                  render: (p) => `${p.titleFa} / ${p.titleEn}`,
                },
                {
                  key: 'scopes',
                  header: 'Scopes',
                  render: (p) => (
                    <code dir="ltr" className="text-xs">
                      {p.includedScopes
                        .map((s) => `${s.targetType}:${s.targetKey}`)
                        .join(', ') || '—'}
                    </code>
                  ),
                },
                {
                  key: 'credits',
                  header: 'Monthly credits',
                  render: (p) => p.monthlyCreditGrant,
                },
                {
                  key: 'days',
                  header: 'Duration',
                  render: (p) =>
                    p.durationDays ? `${p.durationDays}d` : 'Permanent',
                },
                {
                  key: 'actions',
                  header: '',
                  render: (p) => (
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      onClick={() =>
                        void del
                          .mutateAsync(p.id)
                          .then(() => toast.success(tr('Delete')))
                      }
                    >
                      {tr('Delete')}
                    </button>
                  ),
                },
              ]}
            />
          )
        ) : null}
      </section>
    </main>
  )
}
