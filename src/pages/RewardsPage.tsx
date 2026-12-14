import { useState } from 'react'
import { toast } from 'sonner'

import { DateText } from '@/components/ui/DateText'
import { SelectField, Table, TextField } from '@/components/ui/primitives'
import {
  useCreateRewardCatalogItem,
  useDeleteRewardCatalogItem,
  usePointRules,
  useRewardCatalog,
  useRewardRedemptions,
  useUpdatePointRules,
} from '@/lib/api/hooks/useRewards'
import type { RewardCatalogItemOut } from '@/lib/api/rewards'
import { useTr } from '@/lib/i18n/copy'

export function RewardsPage() {
  const tr = useTr()
  const rules = usePointRules()
  const updateRules = useUpdatePointRules()
  const catalog = useRewardCatalog()
  const createItem = useCreateRewardCatalogItem()
  const deleteItem = useDeleteRewardCatalogItem()
  const redemptions = useRewardRedemptions()

  const [slug, setSlug] = useState('')
  const [titleFa, setTitleFa] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [pointsCost, setPointsCost] = useState('200')
  const [rewardKind, setRewardKind] =
    useState<RewardCatalogItemOut['rewardKind']>('personal_discount')
  const [discountPct, setDiscountPct] = useState('20')
  const [creditAmt, setCreditAmt] = useState('25')
  const [planSlug, setPlanSlug] = useState('')

  return (
    <main className="page">
      <h1>{tr('Points & Rewards')}</h1>
      <p className="text-muted-foreground max-w-3xl">
        Server-verified gamification point rules (earned from real lesson/course
        completions and referrals) and redeemable rewards store.
      </p>

      <section className="admin-panel space-y-3">
        <h2>Point Award Rules (Server-Verified)</h2>
        {rules.data ? (
          <Table
            caption="Point rules"
            rows={rules.data.items}
            rowKey={(r) => r.eventType}
            columns={[
              {
                key: 'ev',
                header: 'Event',
                render: (r) => <code dir="ltr">{r.eventType}</code>,
              },
              {
                key: 'title',
                header: 'Title',
                render: (r) => `${r.titleFa} / ${r.titleEn}`,
              },
              { key: 'pts', header: 'Points', render: (r) => r.pointsAwarded },
              {
                key: 'cap',
                header: 'Daily cap',
                render: (r) => r.dailyCapPoints ?? '∞',
              },
              {
                key: 'act',
                header: '',
                render: (r) => (
                  <button
                    type="button"
                    className="admin-button admin-button--secondary"
                    onClick={async () => {
                      await updateRules.mutateAsync([
                        { ...r, pointsAwarded: r.pointsAwarded + 5 },
                      ])
                      toast.success(tr('Saved'))
                    }}
                  >
                    +5 pts
                  </button>
                ),
              },
            ]}
          />
        ) : null}
      </section>

      <section className="admin-panel space-y-4">
        <h2>Rewards Catalog</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            id="rw-slug"
            label="Slug"
            value={slug}
            onChange={setSlug}
            placeholder="off-20"
          />
          <TextField
            id="rw-fa"
            label="Title (FA)"
            value={titleFa}
            onChange={setTitleFa}
            placeholder="کد تخفیف ۲۰٪"
          />
          <TextField
            id="rw-en"
            label="Title (EN)"
            value={titleEn}
            onChange={setTitleEn}
            placeholder="20% Off Discount"
          />
          <TextField
            id="rw-pts"
            label="Points cost"
            value={pointsCost}
            onChange={setPointsCost}
          />
          <SelectField
            id="rw-kind"
            label="Reward kind"
            value={rewardKind}
            onChange={(v) =>
              setRewardKind(v as RewardCatalogItemOut['rewardKind'])
            }
            options={[
              { value: 'personal_discount', label: 'Personal discount code' },
              { value: 'credit_pack', label: 'Credit pack' },
              {
                value: 'entitlement_unlock',
                label: 'Plan / entitlement unlock',
              },
            ]}
          />
          {rewardKind === 'personal_discount' ? (
            <TextField
              id="rw-dp"
              label="Discount percent"
              value={discountPct}
              onChange={setDiscountPct}
            />
          ) : null}
          {rewardKind === 'credit_pack' ? (
            <TextField
              id="rw-ca"
              label="Credits granted"
              value={creditAmt}
              onChange={setCreditAmt}
            />
          ) : null}
          {rewardKind === 'entitlement_unlock' ? (
            <TextField
              id="rw-ps"
              label="Plan slug"
              value={planSlug}
              onChange={setPlanSlug}
            />
          ) : null}
        </div>
        <button
          type="button"
          className="admin-button"
          disabled={
            !slug.trim() ||
            !titleFa.trim() ||
            !titleEn.trim() ||
            createItem.isPending
          }
          onClick={async () => {
            const config =
              rewardKind === 'personal_discount'
                ? {
                    discount_type: 'percent',
                    discount_value: Number(discountPct || 10),
                  }
                : rewardKind === 'credit_pack'
                  ? { credit_amount: Number(creditAmt || 10) }
                  : { plan_slug: planSlug.trim(), duration_days: 7 }
            await createItem.mutateAsync({
              slug: slug.trim(),
              titleFa: titleFa.trim(),
              titleEn: titleEn.trim(),
              pointsCost: Number(pointsCost || 100),
              rewardKind,
              config,
            })
            setSlug('')
            setTitleFa('')
            setTitleEn('')
            toast.success(tr('Saved'))
          }}
        >
          {tr('Create')}
        </button>

        {catalog.data ? (
          <Table
            caption="Catalog items"
            rows={catalog.data.items}
            rowKey={(c) => c.id}
            columns={[
              {
                key: 'slug',
                header: 'Slug',
                render: (c) => <code dir="ltr">{c.slug}</code>,
              },
              {
                key: 'title',
                header: 'Title',
                render: (c) => `${c.titleFa} / ${c.titleEn}`,
              },
              {
                key: 'cost',
                header: 'Cost',
                render: (c) => `${c.pointsCost} pts`,
              },
              { key: 'kind', header: 'Kind', render: (c) => c.rewardKind },
              {
                key: 'count',
                header: 'Redeemed',
                render: (c) => c.redeemedCount,
              },
              {
                key: 'del',
                header: '',
                render: (c) => (
                  <button
                    type="button"
                    className="admin-button admin-button--secondary"
                    onClick={() => void deleteItem.mutateAsync(c.id)}
                  >
                    {tr('Delete')}
                  </button>
                ),
              },
            ]}
          />
        ) : null}
      </section>

      <section className="admin-panel">
        <h2>Recent Reward Redemptions</h2>
        {redemptions.data ? (
          <Table
            caption="Redemptions"
            rows={redemptions.data.items}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'email',
                header: 'Member',
                render: (r) => <span dir="ltr">{r.memberEmail}</span>,
              },
              { key: 'item', header: 'Reward', render: (r) => r.titleEn },
              { key: 'pts', header: 'Points', render: (r) => r.pointsSpent },
              {
                key: 'out',
                header: 'Issued',
                render: (r) =>
                  r.issuedCode ||
                  (r.grantedCredits ? `${r.grantedCredits} cr` : '—'),
              },
              {
                key: 'at',
                header: 'When',
                render: (r) => <DateText value={r.createdAt} withTime />,
              },
            ]}
          />
        ) : null}
      </section>
    </main>
  )
}
