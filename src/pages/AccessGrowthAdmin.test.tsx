import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as accessApi from '@/lib/api/access'
import * as creditsApi from '@/lib/api/credits'
import * as membersApi from '@/lib/api/members'
import * as promotionsApi from '@/lib/api/promotions'
import * as rewardsApi from '@/lib/api/rewards'
import { PreferencesProvider } from '@/lib/preferences/PreferencesProvider'
import { AccessControlPage } from '@/pages/AccessControlPage'
import { InlineAccessCard } from '@/components/access/InlineAccessCard'
import { CreditsPage } from '@/pages/CreditsPage'
import { PlansPage } from '@/pages/PlansPage'
import { PromotionsPage } from '@/pages/PromotionsPage'
import { RewardsPage } from '@/pages/RewardsPage'

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <PreferencesProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    </PreferencesProvider>,
  )
}

describe('Admin Access, Plans, Promotions, Credits & Rewards pages (ADR-0013)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('AccessControlPage displays inheritance tree and saves mode changes', async () => {
    vi.spyOn(accessApi, 'fetchAccessTree').mockResolvedValue({
      learningSectionPolicy: null,
      courses: [
        {
          targetKey: 'calculus',
          slug: 'calculus',
          title: 'Calculus',
          effectiveMode: 'entitled',
          inheritedFrom: 'self',
          policy: {
            id: 1,
            targetType: 'course',
            targetKey: 'calculus',
            accessMode: 'entitled',
            previewMode: 'summary',
            creditCost: null,
            requiredPlanSlugs: [],
            isActive: true,
            note: '',
            updatedAt: '2026-12-10T00:00:00Z',
          },
          chapters: [
            {
              targetKey: 'calculus/ch1',
              slug: 'ch1',
              title: 'Limits',
              effectiveMode: 'entitled',
              inheritedFrom: 'course',
              policy: null,
              lessons: [],
            },
          ],
        },
      ],
    })
    vi.spyOn(accessApi, 'fetchAccessCatalog').mockResolvedValue({ items: [] })
    vi.spyOn(accessApi, 'fetchPolicies').mockResolvedValue({ items: [] })
    vi.spyOn(accessApi, 'fetchGroups').mockResolvedValue({ items: [] })
    vi.spyOn(accessApi, 'fetchPlans').mockResolvedValue({ items: [] })
    const upsert = vi.spyOn(accessApi, 'upsertPolicy').mockResolvedValue({
      policy: {
        id: 2,
        targetType: 'chapter',
        targetKey: 'calculus/ch1',
        accessMode: 'public',
        previewMode: 'summary',
        creditCost: null,
        requiredPlanSlugs: [],
        isActive: true,
        note: '',
        updatedAt: '2026-12-10T00:00:00Z',
      },
    })

    wrap(<AccessControlPage />)
    fireEvent.click(
      screen.getByRole('tab', { name: 'Course Inheritance Tree' }),
    )
    expect(await screen.findByText('Calculus')).toBeInTheDocument()
    expect(screen.getByText(/Limits/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Access mode for Limits'), {
      target: { value: 'public' },
    })
    await waitFor(() =>
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          targetType: 'chapter',
          targetKey: 'calculus/ch1',
          accessMode: 'public',
        }),
        expect.anything(),
      ),
    )
  })

  it('AccessControlPage catalog supports bulk hidden policy and item inspection', async () => {
    vi.spyOn(accessApi, 'fetchAccessCatalog').mockResolvedValue({
      items: [
        {
          targetType: 'project',
          targetKey: 'secret-proj',
          parentKey: '',
          titleFa: 'پروژه مخفی',
          titleEn: 'Secret Project',
          effectiveAccessMode: 'public',
          effectiveDeniedVisibility: 'show_locked',
          effectivePreviewMode: 'summary',
          effectivePreviewBlocks: 2,
          inheritedFrom: 'default',
          directPolicy: null,
          allowCount: 0,
          denyCount: 0,
        },
      ],
    })
    vi.spyOn(accessApi, 'fetchAccessTree').mockResolvedValue({
      learningSectionPolicy: null,
      courses: [],
    })
    vi.spyOn(accessApi, 'fetchPolicies').mockResolvedValue({ items: [] })
    vi.spyOn(accessApi, 'fetchGroups').mockResolvedValue({ items: [] })
    vi.spyOn(accessApi, 'fetchPlans').mockResolvedValue({ items: [] })
    const bulkPolicy = vi
      .spyOn(accessApi, 'bulkUpsertPolicy')
      .mockResolvedValue({
        policies: [],
        count: 1,
      })

    wrap(<AccessControlPage />)
    await waitFor(() =>
      expect(screen.getByText('پروژه مخفی')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByLabelText('Select project:secret-proj'))
    fireEvent.change(screen.getByLabelText('When denied'), {
      target: { value: 'hide' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Apply policy \(1\)/ }))
    await waitFor(() =>
      expect(bulkPolicy).toHaveBeenCalledWith(
        expect.objectContaining({
          targets: [{ targetType: 'project', targetKey: 'secret-proj' }],
          accessMode: 'entitled',
          deniedVisibility: 'hide',
        }),
        expect.anything(),
      ),
    )
  })

  it('InlineAccessCard applies hidden preset and explicit deny grant', async () => {
    vi.spyOn(accessApi, 'fetchAccessItemDetail').mockResolvedValue({
      targetType: 'lesson',
      targetKey: 'lin-alg/l1',
      effectiveDecision: {
        targetType: 'lesson',
        targetKey: 'lin-alg/l1',
        allowed: false,
        accessMode: 'entitled',
        reason: 'entitlement_required',
        inheritedFrom: 'course',
        previewMode: 'summary',
        previewBlocks: 2,
        deniedVisibility: 'show_locked',
      },
      inheritanceChain: [],
      directPolicy: null,
      entitlements: [],
    })
    vi.spyOn(accessApi, 'fetchGroups').mockResolvedValue({ items: [] })
    const upsert = vi.spyOn(accessApi, 'upsertPolicy').mockResolvedValue({
      policy: {
        id: 5,
        targetType: 'lesson',
        targetKey: 'lin-alg/l1',
        accessMode: 'entitled',
        deniedVisibility: 'hide',
        previewMode: 'summary',
        previewBlocks: 2,
        creditCost: null,
        requiredPlanSlugs: [],
        isActive: true,
        note: '',
        updatedAt: '2026-12-21T00:00:00Z',
      },
    })
    const bulkEnt = vi.spyOn(accessApi, 'bulkEntitlements').mockResolvedValue({
      action: 'grant',
      created: 1,
      skipped: 0,
      revoked: 0,
    })

    wrap(
      <InlineAccessCard
        entity="lesson"
        content={
          {
            id: 9,
            locale: 'fa',
            slug: 'l1',
            status: 'published',
            updatedAt: '2026-12-21T00:00:00Z',
            fields: { slug: 'l1', courseSlug: 'lin-alg' },
          } as never
        }
      />,
    )
    expect(await screen.findByText('lesson:lin-alg/l1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hidden (private)' }))
    await waitFor(() =>
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          targetType: 'lesson',
          targetKey: 'lin-alg/l1',
          deniedVisibility: 'hide',
        }),
        expect.anything(),
      ),
    )

    fireEvent.change(screen.getByLabelText('Grant target'), {
      target: { value: 'account' },
    })
    fireEvent.change(screen.getByLabelText('Effect'), {
      target: { value: 'deny' },
    })
    vi.spyOn(membersApi, 'fetchMembers').mockResolvedValue({
      items: [
        {
          id: 42,
          email: 'ali@example.com',
          displayName: 'Ali Reza',
          handle: 'ali',
          locale: 'fa',
          state: 'active',
          emailVerified: true,
          createdAt: '2026-12-01T00:00:00Z',
          lastSeenAt: null,
        },
      ],
      page: 1,
      pageSize: 8,
      total: 1,
    })
    const input = screen.getByLabelText('Member')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'ali' } })
    fireEvent.click(await screen.findByRole('button', { name: /Ali Reza/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Block access (Deny)' }))
    await waitFor(() =>
      expect(bulkEnt).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'grant',
          effect: 'deny',
          accountIds: [42],
          targets: [{ targetType: 'lesson', targetKey: 'lin-alg/l1' }],
        }),
        expect.anything(),
      ),
    )
  })

  it('CreditsPage live cost simulator computes STT audio_second charge accurately', async () => {
    vi.spyOn(creditsApi, 'fetchValuations').mockResolvedValue({
      active: {
        IRT: { currency: 'IRT', amountPerCredit: '1000' },
        USD: { currency: 'USD', amountPerCredit: '0.01' },
      },
      items: [],
    })
    vi.spyOn(creditsApi, 'fetchRateCards').mockResolvedValue({ items: [] })
    vi.spyOn(creditsApi, 'fetchGlobalLedger').mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 25,
      total: 0,
    })

    wrap(<CreditsPage />)
    expect(await screen.findByText('15 credits')).toBeInTheDocument()
    expect(await screen.findByText(/15,000 IRT/)).toBeInTheDocument()
  })

  it('PromotionsPage bulk generates codes and unlocks CSV download', async () => {
    vi.spyOn(promotionsApi, 'fetchPromoCodes').mockResolvedValue({ items: [] })
    vi.spyOn(promotionsApi, 'fetchReferralConfig').mockResolvedValue({
      config: {
        isEnabled: true,
        referrerCredits: 20,
        referredCredits: 20,
        referrerPoints: 100,
        referredPoints: 50,
        creditExpiresDays: 90,
        requireEmailVerified: true,
        maxRewardedReferralsPerAccount: 50,
      },
    })
    vi.spyOn(promotionsApi, 'fetchReferralEvents').mockResolvedValue({
      items: [],
      page: 1,
      total: 0,
    })
    vi.spyOn(promotionsApi, 'bulkCreatePromoCodes').mockResolvedValue({
      items: [
        {
          id: 10,
          code: 'FALL-ABCD1234',
          kind: 'credit_voucher',
          titleFa: '',
          titleEn: '',
          discountType: '',
          discountValue: null,
          maxDiscountAmount: null,
          creditAmount: 25,
          grantPlanSlug: null,
          grantGroupSlug: null,
          maxUsesTotal: 1,
          maxUsesPerAccount: 1,
          usedCount: 0,
          expiresAt: null,
          isActive: true,
          createdAt: '2026-12-10T00:00:00Z',
        },
      ],
    })

    wrap(<PromotionsPage />)
    const bulkBtn = await screen.findByRole('button', {
      name: 'Bulk generate codes',
    })
    fireEvent.click(bulkBtn)
    expect(
      await screen.findByRole('button', { name: /Download CSV \(1\)/ }),
    ).toBeInTheDocument()
  })

  it('PlansPage and RewardsPage render data from API cleanly', async () => {
    vi.spyOn(accessApi, 'fetchPlans').mockResolvedValue({
      items: [
        {
          id: 1,
          slug: 'pro-all',
          titleFa: 'پکیج کامل',
          titleEn: 'Pro All',
          descriptionFa: '',
          descriptionEn: '',
          includedScopes: [{ targetType: 'course', targetKey: '*' }],
          monthlyCreditGrant: 50,
          durationDays: 30,
          priceIrt: 500000,
          priceUsdCents: 1000,
          isActive: true,
          sortOrder: 1,
          updatedAt: '2026-12-10T00:00:00Z',
        },
      ],
    })
    vi.spyOn(rewardsApi, 'fetchPointRules').mockResolvedValue({
      items: [
        {
          id: 1,
          eventType: 'lesson_completed',
          titleFa: 'تکمیل درس',
          titleEn: 'Complete a lesson',
          pointsAwarded: 10,
          dailyCapPoints: 100,
          isActive: true,
        },
      ],
    })
    vi.spyOn(rewardsApi, 'fetchRewardCatalog').mockResolvedValue({ items: [] })
    vi.spyOn(rewardsApi, 'fetchRewardRedemptions').mockResolvedValue({
      items: [],
    })

    wrap(
      <>
        <PlansPage />
        <RewardsPage />
      </>,
    )
    expect(await screen.findByText('pro-all')).toBeInTheDocument()
    expect(await screen.findByText('lesson_completed')).toBeInTheDocument()
  })
})
