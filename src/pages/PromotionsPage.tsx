import { useState } from 'react'
import { toast } from 'sonner'

import { DateText } from '@/components/ui/DateText'
import { SelectField, Table, TextField } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import {
  useBulkCreatePromoCodes,
  useCreatePromoCode,
  useDeletePromoCode,
  usePromoCodes,
  useReferralConfig,
  useReferralEvents,
  useRejectReferralEvent,
  useUpdateReferralConfig,
} from '@/lib/api/hooks/usePromotions'
import type { PromoCodeOut } from '@/lib/api/promotions'
import { useTr } from '@/lib/i18n/copy'

const KIND_OPTIONS = [
  { value: '', label: 'All kinds' },
  { value: 'invite', label: 'Invite code' },
  { value: 'credit_voucher', label: 'Credit voucher' },
  { value: 'entitlement_grant', label: 'Entitlement grant' },
  { value: 'discount', label: 'Discount code' },
]

export function PromotionsPage() {
  const tr = useTr()
  const [tab, setTab] = useState<'codes' | 'referrals'>('codes')
  const [kindFilter, setKindFilter] = useState('')
  const [q, setQ] = useState('')

  const codes = usePromoCodes(kindFilter || undefined, q || undefined)
  const createCode = useCreatePromoCode()
  const bulkCreate = useBulkCreatePromoCodes()
  const deleteCode = useDeletePromoCode()

  const refCfg = useReferralConfig()
  const updateRefCfg = useUpdateReferralConfig()
  const refEvents = useReferralEvents()
  const rejectRef = useRejectReferralEvent()

  // Single/Bulk code form
  const [code, setCode] = useState('')
  const [kind, setKind] = useState<PromoCodeOut['kind']>('credit_voucher')
  const [creditAmount, setCreditAmount] = useState('25')
  const [discountType, setDiscountType] = useState('percent')
  const [discountValue, setDiscountValue] = useState('20')
  const [grantGroupSlug, setGrantGroupSlug] = useState('')
  const [grantPlanSlug, setGrantPlanSlug] = useState('')
  const [maxUses, setMaxUses] = useState('1')
  const [bulkPrefix, setBulkPrefix] = useState('FALL-')
  const [bulkCount, setBulkCount] = useState('10')
  const [lastBulk, setLastBulk] = useState<PromoCodeOut[]>([])

  // Referral config local edits
  const cfg = refCfg.data?.config
  const [refCredits, setRefCredits] = useState('')
  const [refdCredits, setRefdCredits] = useState('')
  const [refPoints, setRefPoints] = useState('')

  function downloadBulkCsv(items: PromoCodeOut[]) {
    const csv = [
      'code,kind,creditAmount,discountType,discountValue,maxUsesTotal',
    ]
      .concat(
        items.map((i) =>
          [
            i.code,
            i.kind,
            i.creditAmount ?? '',
            i.discountType,
            i.discountValue ?? '',
            i.maxUsesTotal ?? '',
          ].join(','),
        ),
      )
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'promo-codes.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="page">
      <h1>{tr('Promos & Referrals')}</h1>
      <div className="flex gap-2" role="tablist">
        <button
          type="button"
          className={`admin-button ${tab === 'codes' ? '' : 'admin-button--secondary'}`}
          onClick={() => setTab('codes')}
        >
          Promo, Invite & Discount Codes
        </button>
        <button
          type="button"
          className={`admin-button ${tab === 'referrals' ? '' : 'admin-button--secondary'}`}
          onClick={() => setTab('referrals')}
        >
          Referral Program
        </button>
      </div>

      {tab === 'codes' ? (
        <>
          <section className="admin-panel space-y-4">
            <h2>Create Single or Bulk Codes</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <TextField
                id="pr-code"
                label="Code (blank=auto)"
                value={code}
                onChange={setCode}
                placeholder="WELCOME25"
              />
              <SelectField
                id="pr-kind"
                label="Kind"
                value={kind}
                onChange={(v) => setKind(v as PromoCodeOut['kind'])}
                options={KIND_OPTIONS.slice(1)}
              />
              <TextField
                id="pr-max"
                label="Max total uses"
                value={maxUses}
                onChange={setMaxUses}
              />
              {kind === 'credit_voucher' || kind === 'invite' ? (
                <TextField
                  id="pr-cred"
                  label="Credit amount"
                  value={creditAmount}
                  onChange={setCreditAmount}
                />
              ) : null}
              {kind === 'discount' ? (
                <>
                  <SelectField
                    id="pr-dt"
                    label="Discount type"
                    value={discountType}
                    onChange={setDiscountType}
                    options={[
                      { value: 'percent', label: 'Percent (%)' },
                      { value: 'fixed_irt', label: 'Fixed IRT' },
                      { value: 'fixed_usd_cents', label: 'Fixed USD cents' },
                    ]}
                  />
                  <TextField
                    id="pr-dv"
                    label="Discount value"
                    value={discountValue}
                    onChange={setDiscountValue}
                  />
                </>
              ) : null}
              {kind === 'invite' || kind === 'entitlement_grant' ? (
                <>
                  <TextField
                    id="pr-grp"
                    label="Grant group slug"
                    value={grantGroupSlug}
                    onChange={setGrantGroupSlug}
                  />
                  <TextField
                    id="pr-pln"
                    label="Grant plan slug"
                    value={grantPlanSlug}
                    onChange={setGrantPlanSlug}
                  />
                </>
              ) : null}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <button
                type="button"
                className="admin-button"
                disabled={createCode.isPending}
                onClick={async () => {
                  await createCode.mutateAsync({
                    code: code.trim() || undefined,
                    kind,
                    creditAmount: creditAmount ? Number(creditAmount) : null,
                    discountType: kind === 'discount' ? discountType : '',
                    discountValue:
                      kind === 'discount' ? Number(discountValue || 0) : null,
                    grantGroupSlug: grantGroupSlug.trim() || undefined,
                    grantPlanSlug: grantPlanSlug.trim() || undefined,
                    maxUsesTotal: maxUses ? Number(maxUses) : null,
                  })
                  setCode('')
                  toast.success(tr('Saved'))
                }}
              >
                {tr('Create')}
              </button>
              <TextField
                id="pr-bp"
                label="Bulk prefix"
                value={bulkPrefix}
                onChange={setBulkPrefix}
              />
              <TextField
                id="pr-bc"
                label="Bulk count (1-200)"
                value={bulkCount}
                onChange={setBulkCount}
              />
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={bulkCreate.isPending}
                onClick={async () => {
                  const res = await bulkCreate.mutateAsync({
                    prefix: bulkPrefix,
                    count: Number(bulkCount || 10),
                    kind,
                    creditAmount: creditAmount ? Number(creditAmount) : null,
                    grantGroupSlug: grantGroupSlug.trim() || undefined,
                    grantPlanSlug: grantPlanSlug.trim() || undefined,
                    maxUsesTotal: maxUses ? Number(maxUses) : 1,
                  })
                  setLastBulk(res.items)
                  toast.success(`Generated ${res.items.length} codes.`)
                }}
              >
                {tr('Bulk generate codes')}
              </button>
              {lastBulk.length > 0 ? (
                <button
                  type="button"
                  className="admin-button admin-button--secondary"
                  onClick={() => downloadBulkCsv(lastBulk)}
                >
                  {tr('Download CSV')} ({lastBulk.length})
                </button>
              ) : null}
            </div>
          </section>

          <section className="admin-panel space-y-3">
            <div className="flex flex-wrap gap-3">
              <TextField
                id="pr-q"
                label="Search codes"
                value={q}
                onChange={setQ}
              />
              <SelectField
                id="pr-kf"
                label="Filter kind"
                value={kindFilter}
                onChange={setKindFilter}
                options={KIND_OPTIONS}
              />
            </div>
            {codes.isLoading ? <LoadingState label="Loading codes…" /> : null}
            {codes.data ? (
              codes.data.items.length === 0 ? (
                <EmptyState title="No promo codes found." />
              ) : (
                <Table
                  caption="Promo codes"
                  rows={codes.data.items}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      key: 'code',
                      header: 'Code',
                      render: (r) => <code dir="ltr">{r.code}</code>,
                    },
                    { key: 'kind', header: 'Kind', render: (r) => r.kind },
                    {
                      key: 'benefit',
                      header: 'Benefit',
                      render: (r) =>
                        r.creditAmount
                          ? `${r.creditAmount} credits`
                          : r.discountValue
                            ? `${r.discountValue} (${r.discountType})`
                            : r.grantPlanSlug || r.grantGroupSlug || '—',
                    },
                    {
                      key: 'used',
                      header: 'Uses',
                      render: (r) => `${r.usedCount}/${r.maxUsesTotal ?? '∞'}`,
                    },
                    {
                      key: 'active',
                      header: 'Active',
                      render: (r) => (r.isActive ? 'Yes' : 'No'),
                    },
                    {
                      key: 'del',
                      header: '',
                      render: (r) => (
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          onClick={() => void deleteCode.mutateAsync(r.id)}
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
        </>
      ) : (
        <section className="admin-panel space-y-4">
          <h2>Referral Program Settings</h2>
          {cfg ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <TextField
                id="rc-rr"
                label={`Referrer credits (current: ${cfg.referrerCredits})`}
                value={refCredits}
                onChange={setRefCredits}
                placeholder={String(cfg.referrerCredits)}
              />
              <TextField
                id="rc-rd"
                label={`Referred credits (current: ${cfg.referredCredits})`}
                value={refdCredits}
                onChange={setRefdCredits}
                placeholder={String(cfg.referredCredits)}
              />
              <TextField
                id="rc-rp"
                label={`Referrer points (current: ${cfg.referrerPoints})`}
                value={refPoints}
                onChange={setRefPoints}
                placeholder={String(cfg.referrerPoints)}
              />
              <div className="flex items-end">
                <button
                  type="button"
                  className="admin-button"
                  onClick={async () => {
                    await updateRefCfg.mutateAsync({
                      referrerCredits: refCredits
                        ? Number(refCredits)
                        : cfg.referrerCredits,
                      referredCredits: refdCredits
                        ? Number(refdCredits)
                        : cfg.referredCredits,
                      referrerPoints: refPoints
                        ? Number(refPoints)
                        : cfg.referrerPoints,
                    })
                    toast.success(tr('Saved'))
                  }}
                >
                  {tr('Save')}
                </button>
              </div>
            </div>
          ) : null}

          {refEvents.data ? (
            <Table
              caption="Referral events"
              rows={refEvents.data.items}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'referrer',
                  header: 'Referrer',
                  render: (r) => <span dir="ltr">{r.referrerEmail}</span>,
                },
                {
                  key: 'referred',
                  header: 'Referred',
                  render: (r) => <span dir="ltr">{r.referredEmail}</span>,
                },
                {
                  key: 'code',
                  header: 'Code',
                  render: (r) => <code dir="ltr">{r.codeUsed}</code>,
                },
                { key: 'status', header: 'Status', render: (r) => r.status },
                {
                  key: 'at',
                  header: 'Created',
                  render: (r) => <DateText value={r.createdAt} withTime />,
                },
                {
                  key: 'act',
                  header: '',
                  render: (r) =>
                    r.status !== 'rejected' ? (
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() =>
                          void rejectRef.mutateAsync({
                            id: r.id,
                            reason: 'Manual review rejection',
                          })
                        }
                      >
                        {tr('Reject')}
                      </button>
                    ) : null,
                },
              ]}
            />
          ) : null}
        </section>
      )}
    </main>
  )
}
