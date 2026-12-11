import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createTestQueryClient } from '@/lib/query/client'
import { RoadmapsPage } from '@/pages/RoadmapsPage'

const api = vi.hoisted(() => ({
  listRoadmaps: vi.fn(),
  getRoadmap: vi.fn(),
  setRoadmapPublished: vi.fn(),
}))
vi.mock('@/lib/api/learning', () => api)

const ROW = {
  slug: 'mathematics-for-ai',
  kind: 'subject',
  domain: 'math',
  status: 'draft',
  version: 2,
  locales: ['fa', 'en'],
  titleFa: 'ریاضیات برای هوش مصنوعی',
  titleEn: 'Mathematics for AI',
  nodeCount: 2,
  warningCount: 1,
  source: 'repo:roadmaps/mathematics-for-ai.yaml',
  syncedAt: '2026-12-11T10:00:00Z',
  publishedAt: null,
}

const DETAIL = {
  ...ROW,
  linkReport: [
    {
      code: 'RM_LINK_UNKNOWN',
      path: 'x',
      message: "course 'stochastic' does not exist",
    },
  ],
  preview: {
    en: {
      title: 'Mathematics for AI',
      nodeCount: 2,
      onSiteCount: 1,
      stages: [
        {
          id: 'base',
          title: 'Base',
          nodes: [
            {
              id: 'calc',
              importance: 'core',
              label: 'Calculus',
              contentState: 'on-site',
              links: [
                {
                  kind: 'course',
                  ref: 'calculus',
                  title: 'Calculus',
                  href: '/en/education/calculus/',
                  published: true,
                },
              ],
            },
            {
              id: 'later',
              importance: 'optional',
              label: 'Later',
              contentState: 'none',
              links: [
                {
                  kind: 'course',
                  ref: 'stochastic',
                  title: 'Stochastic',
                  href: null,
                  published: false,
                },
              ],
            },
          ],
        },
      ],
    },
  },
}

function renderPage() {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <RoadmapsPage />
    </QueryClientProvider>,
  )
}

describe('RoadmapsPage', () => {
  beforeEach(() => {
    api.listRoadmaps.mockResolvedValue([ROW])
    api.getRoadmap.mockResolvedValue(DETAIL)
    api.setRoadmapPublished.mockResolvedValue({ ...ROW, status: 'published' })
  })

  it('lists roadmaps and opens the preview with link warnings', async () => {
    renderPage()
    fireEvent.click(
      await screen.findByRole('button', { name: /ریاضیات برای هوش مصنوعی/ }),
    )
    expect(await screen.findByText('RM_LINK_UNKNOWN')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Calculus' })).toHaveAttribute(
      'href',
      '/en/education/calculus/',
    )
    expect(screen.getByText(/stochastic \(/)).toBeInTheDocument()
  })

  it('publishes after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /ریاضیات/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }))
    await waitFor(() =>
      expect(api.setRoadmapPublished).toHaveBeenCalledWith(
        'mathematics-for-ai',
        true,
      ),
    )
    expect(
      await screen.findByText(/Published\. The site rebuilds/),
    ).toBeInTheDocument()
  })
})
