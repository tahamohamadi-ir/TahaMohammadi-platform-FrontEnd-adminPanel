import { useState } from 'react'
import { toast } from 'sonner'

import { DateText } from '@/components/ui/DateText'
import { SelectField, Table, TextField } from '@/components/ui/primitives'
import { LoadingState } from '@/components/ui/states'
import {
  useCreateRateCard,
  useCreateValuation,
  useDeleteRateCard,
  useGlobalLedger,
  useRateCards,
  useValuations,
} from '@/lib/api/hooks/useCredits'
import { useTr } from '@/lib/i18n/copy'

export function CreditsPage() {
  const tr = useTr()
  const [tab, setTab] = useState<'pricing' | 'valuations' | 'ledger'>('pricing')
  const valuations = useValuations()
  const rateCards = useRateCards()
  const ledger = useGlobalLedger()
  const createVal = useCreateValuation()
  const createCard = useCreateRateCard()
  const deleteCard = useDeleteRateCard()

  // Valuation form
  const [currency, setCurrency] = useState<'IRT' | 'USD'>('IRT')
  const [amountPerCredit, setAmountPerCredit] = useState('1000')
  const [valNote, setValNote] = useState('')

  // Rate card form + live simulator
  const [featureKey, setFeatureKey] = useState('stt.transcribe.hq')
  const [serviceKey, setServiceKey] = useState('stt-gpu')
  const [titleFa, setTitleFa] = useState('تبدیل گفتار باکیفیت')
  const [titleEn, setTitleEn] = useState('HQ Speech-to-Text')
  const [unitType, setUnitType] = useState('audio_second')
  const [unitSize, setUnitSize] = useState('60')
  const [roundingMode, setRoundingMode] = useState<'ceil' | 'exact' | 'floor'>(
    'ceil',
  )
  const [baseCost, setBaseCost] = useState('0')
  const [unitCost, setUnitCost] = useState('5')
  const [freeDaily, setFreeDaily] = useState('0')
  const [providerCost, setProviderCost] = useState('0.0002')
  const [simUnits, setSimUnits] = useState('150')

  // Live cost simulator math (mirrors backend calculate_feature_cost)
  const unitsNum = Math.max(0, Number(simUnits || 0))
  const sizeNum = Math.max(0.001, Number(unitSize || 1))
  const rawBlocks = unitsNum / sizeNum
  const blocks =
    roundingMode === 'ceil'
      ? Math.ceil(rawBlocks)
      : roundingMode === 'floor'
        ? Math.floor(rawBlocks)
        : rawBlocks
  const simCredits =
    unitsNum <= 0
      ? 0
      : Number(baseCost || 0) + Math.round(blocks * Number(unitCost || 0))
  const irtRate = Number(valuations.data?.active?.IRT?.amountPerCredit ?? 0)
  const usdRate = Number(valuations.data?.active?.USD?.amountPerCredit ?? 0)

  return (
    <main className="page">
      <h1>{tr('Credits & Pricing')}</h1>
      <div className="flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          className={`admin-button ${tab === 'pricing' ? '' : 'admin-button--secondary'}`}
          onClick={() => setTab('pricing')}
        >
          Service Rate Cards & Simulator
        </button>
        <button
          type="button"
          className={`admin-button ${tab === 'valuations' ? '' : 'admin-button--secondary'}`}
          onClick={() => setTab('valuations')}
        >
          Credit Valuations (IRT / USD)
        </button>
        <button
          type="button"
          className={`admin-button ${tab === 'ledger' ? '' : 'admin-button--secondary'}`}
          onClick={() => setTab('ledger')}
        >
          Global Credit Ledger
        </button>
      </div>

      {tab === 'pricing' ? (
        <section className="admin-panel space-y-4">
          <h2>Create Rate Card (AI, STT, Mentoring)</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <TextField
              id="rc-fk"
              label="Feature key"
              value={featureKey}
              onChange={setFeatureKey}
            />
            <TextField
              id="rc-sk"
              label="Service key"
              value={serviceKey}
              onChange={setServiceKey}
            />
            <TextField
              id="rc-tfa"
              label="Title (FA)"
              value={titleFa}
              onChange={setTitleFa}
            />
            <TextField
              id="rc-ten"
              label="Title (EN)"
              value={titleEn}
              onChange={setTitleEn}
            />
            <SelectField
              id="rc-ut"
              label="Unit type"
              value={unitType}
              onChange={setUnitType}
              options={[
                { value: 'request', label: 'request' },
                { value: 'audio_second', label: 'audio_second' },
                { value: 'token_1k', label: 'token_1k' },
                { value: 'character_1k', label: 'character_1k' },
                { value: 'session', label: 'session' },
                { value: 'service_minute', label: 'service_minute' },
                { value: 'mb', label: 'mb' },
              ]}
            />
            <TextField
              id="rc-us"
              label="Unit size"
              value={unitSize}
              onChange={setUnitSize}
            />
            <SelectField
              id="rc-rm"
              label="Rounding"
              value={roundingMode}
              onChange={(v) => setRoundingMode(v as 'ceil' | 'exact' | 'floor')}
              options={[
                { value: 'ceil', label: 'ceil' },
                { value: 'exact', label: 'exact' },
                { value: 'floor', label: 'floor' },
              ]}
            />
            <TextField
              id="rc-uc"
              label="Unit cost (credits)"
              value={unitCost}
              onChange={setUnitCost}
            />
            <TextField
              id="rc-bc"
              label="Base cost"
              value={baseCost}
              onChange={setBaseCost}
            />
            <TextField
              id="rc-fd"
              label="Free daily units"
              value={freeDaily}
              onChange={setFreeDaily}
            />
            <TextField
              id="rc-pc"
              label="Provider USD / unit"
              value={providerCost}
              onChange={setProviderCost}
            />
          </div>

          <div className="rounded border bg-muted/40 p-4 space-y-2">
            <strong>{tr('Live cost simulator')}</strong>
            <div className="flex flex-wrap items-end gap-4">
              <TextField
                id="sim-u"
                label={`Sample units (${unitType})`}
                value={simUnits}
                onChange={setSimUnits}
              />
              <div className="text-sm space-y-1">
                <div>
                  Estimated charge:{' '}
                  <strong dir="ltr">{simCredits} credits</strong>
                  {irtRate > 0
                    ? ` · ${Math.round(simCredits * irtRate).toLocaleString()} IRT`
                    : ''}
                  {usdRate > 0
                    ? ` · $${(simCredits * usdRate).toFixed(2)} USD`
                    : ''}
                </div>
                {providerCost ? (
                  <div className="text-muted-foreground">
                    Provider cost estimate: $
                    {(unitsNum * Number(providerCost)).toFixed(4)} USD
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="admin-button"
            disabled={!featureKey.trim() || createCard.isPending}
            onClick={async () => {
              await createCard.mutateAsync({
                featureKey: featureKey.trim(),
                serviceKey: serviceKey.trim(),
                titleFa,
                titleEn,
                unitType,
                unitSize,
                roundingMode,
                baseCost: Number(baseCost || 0),
                unitCost: Number(unitCost || 0),
                freeDailyUnits: freeDaily || '0',
                providerCostPerUnitUsd: providerCost || null,
              })
              toast.success(tr('Saved'))
            }}
          >
            {tr('Create')}
          </button>

          {rateCards.data ? (
            <Table
              caption="Active rate cards"
              rows={rateCards.data.items}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'fk',
                  header: 'Feature',
                  render: (r) => <code dir="ltr">{r.featureKey}</code>,
                },
                { key: 'sk', header: 'Service', render: (r) => r.serviceKey },
                {
                  key: 'unit',
                  header: 'Rule',
                  render: (r) =>
                    `${r.unitCost} cr / ${r.unitSize} ${r.unitType} (${r.roundingMode})`,
                },
                {
                  key: 'free',
                  header: 'Free/day',
                  render: (r) => r.freeDailyUnits,
                },
                {
                  key: 'del',
                  header: '',
                  render: (r) => (
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      onClick={() => void deleteCard.mutateAsync(r.id)}
                    >
                      {tr('Delete')}
                    </button>
                  ),
                },
              ]}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'valuations' ? (
        <section className="admin-panel space-y-4">
          <h2>Set Credit Valuation</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              id="val-cur"
              label="Currency"
              value={currency}
              onChange={(v) => setCurrency(v as 'IRT' | 'USD')}
              options={[
                { value: 'IRT', label: 'IRT (Toman)' },
                { value: 'USD', label: 'USD (Dollar)' },
              ]}
            />
            <TextField
              id="val-amt"
              label="Amount per 1 credit"
              value={amountPerCredit}
              onChange={setAmountPerCredit}
            />
            <TextField
              id="val-note"
              label="Note"
              value={valNote}
              onChange={setValNote}
            />
          </div>
          <button
            type="button"
            className="admin-button"
            disabled={createVal.isPending}
            onClick={async () => {
              await createVal.mutateAsync({
                currency,
                amountPerCredit,
                note: valNote,
              })
              toast.success(tr('Saved'))
            }}
          >
            {tr('Save')}
          </button>

          {valuations.data ? (
            <Table
              caption="Valuation history"
              rows={valuations.data.items}
              rowKey={(v) => v.id}
              columns={[
                { key: 'cur', header: 'Currency', render: (v) => v.currency },
                {
                  key: 'amt',
                  header: '1 Credit =',
                  render: (v) => <span dir="ltr">{v.amountPerCredit}</span>,
                },
                {
                  key: 'eff',
                  header: 'Effective',
                  render: (v) => <DateText value={v.effectiveFrom} withTime />,
                },
                { key: 'note', header: 'Note', render: (v) => v.note || '—' },
              ]}
            />
          ) : null}
        </section>
      ) : null}

      {tab === 'ledger' ? (
        <section className="admin-panel">
          {ledger.isLoading ? <LoadingState label="Loading ledger…" /> : null}
          {ledger.data ? (
            <Table
              caption="Global credit ledger"
              rows={ledger.data.items}
              rowKey={(e) => e.id}
              columns={[
                {
                  key: 'email',
                  header: 'Member',
                  render: (e) => <span dir="ltr">{e.memberEmail}</span>,
                },
                { key: 'type', header: 'Type', render: (e) => e.entryType },
                { key: 'bucket', header: 'Bucket', render: (e) => e.bucket },
                {
                  key: 'delta',
                  header: 'Delta',
                  render: (e) => (
                    <span dir="ltr">
                      {e.delta >= 0 ? `+${e.delta}` : e.delta}
                    </span>
                  ),
                },
                {
                  key: 'bal',
                  header: 'Balance',
                  render: (e) => e.balanceAfter,
                },
                {
                  key: 'note',
                  header: 'Note',
                  render: (e) => e.note || e.featureKey || '—',
                },
                {
                  key: 'at',
                  header: 'When',
                  render: (e) => <DateText value={e.createdAt} withTime />,
                },
              ]}
            />
          ) : null}
        </section>
      ) : null}
    </main>
  )
}
