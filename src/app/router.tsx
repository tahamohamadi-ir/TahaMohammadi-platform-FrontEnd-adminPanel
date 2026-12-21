import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'

import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppShell } from '@/components/shell/AppShell'
import { LoadingState } from '@/components/ui/states'
import { DashboardPage } from '@/pages/DashboardPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SignInPage } from '@/pages/SignInPage'

const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const AtlasEditorPage = lazy(() =>
  import('@/pages/AtlasEditorPage').then((m) => ({
    default: m.AtlasEditorPage,
  })),
)
const AtlasPreviewPage = lazy(() =>
  import('@/pages/AtlasPreviewPage').then((m) => ({
    default: m.AtlasPreviewPage,
  })),
)
const AtlasTaxonomyPage = lazy(() =>
  import('@/pages/AtlasTaxonomyPage').then((m) => ({
    default: m.AtlasTaxonomyPage,
  })),
)
const AtlasVersionsPage = lazy(() =>
  import('@/pages/AtlasVersionsPage').then((m) => ({
    default: m.AtlasVersionsPage,
  })),
)
const ApprovalQueuePage = lazy(() =>
  import('@/pages/ApprovalQueuePage').then((m) => ({
    default: m.ApprovalQueuePage,
  })),
)
const ContentEditPage = lazy(() =>
  import('@/pages/ContentEditPage').then((m) => ({
    default: m.ContentEditPage,
  })),
)
const ContentListPage = lazy(() =>
  import('@/pages/ContentListPage').then((m) => ({
    default: m.ContentListPage,
  })),
)
const RoadmapsPage = lazy(() =>
  import('@/pages/RoadmapsPage').then((m) => ({ default: m.RoadmapsPage })),
)
const GraphEditPage = lazy(() =>
  import('@/pages/GraphEditPage').then((m) => ({ default: m.GraphEditPage })),
)
const GraphPage = lazy(() =>
  import('@/pages/GraphPage').then((m) => ({ default: m.GraphPage })),
)
const HomePage = lazy(() =>
  import('@/pages/HomePage').then((m) => ({ default: m.HomePage })),
)
const MediaPage = lazy(() =>
  import('@/pages/MediaPage').then((m) => ({ default: m.MediaPage })),
)
const MemberDetailPage = lazy(() =>
  import('@/pages/MemberDetailPage').then((m) => ({
    default: m.MemberDetailPage,
  })),
)
const MembersPage = lazy(() =>
  import('@/pages/MembersPage').then((m) => ({ default: m.MembersPage })),
)
const AccessControlPage = lazy(() =>
  import('@/pages/AccessControlPage').then((m) => ({
    default: m.AccessControlPage,
  })),
)
const PlansPage = lazy(() =>
  import('@/pages/PlansPage').then((m) => ({ default: m.PlansPage })),
)
const PromotionsPage = lazy(() =>
  import('@/pages/PromotionsPage').then((m) => ({
    default: m.PromotionsPage,
  })),
)
const CreditsPage = lazy(() =>
  import('@/pages/CreditsPage').then((m) => ({ default: m.CreditsPage })),
)
const RewardsPage = lazy(() =>
  import('@/pages/RewardsPage').then((m) => ({ default: m.RewardsPage })),
)
const PageBuilderPage = lazy(() =>
  import('@/pages/PageBuilderPage').then((m) => ({
    default: m.PageBuilderPage,
  })),
)
const PagesListPage = lazy(() =>
  import('@/pages/PagesListPage').then((m) => ({ default: m.PagesListPage })),
)
const PublicationJobsPage = lazy(() =>
  import('@/pages/PublicationJobsPage').then((m) => ({
    default: m.PublicationJobsPage,
  })),
)
const ResumeEditorPage = lazy(() =>
  import('@/pages/ResumeEditorPage').then((m) => ({
    default: m.ResumeEditorPage,
  })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const TimelinePage = lazy(() =>
  import('@/pages/TimelinePage').then((m) => ({ default: m.TimelinePage })),
)
const LearningGamePage = lazy(() =>
  import('@/pages/LearningGamePage').then((m) => ({
    default: m.LearningGamePage,
  })),
)

function ContentListPageRoute() {
  const { entity } = useParams()
  return <ContentListPage entity={entity ?? ''} />
}

function ContentEditPageRoute() {
  const { entity } = useParams()
  return <ContentEditPage entity={entity ?? ''} />
}

function LazyWrap({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingState label="Loading page…" />}>
      {children}
    </Suspense>
  )
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="dashboard" replace />} />
      <Route path="sign-in" element={<SignInPage />} />
      <Route
        element={
          <ProtectedRoute requireStaff>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<DashboardPage />} />
        <Route
          path="settings"
          element={
            <LazyWrap>
              <SettingsPage />
            </LazyWrap>
          }
        />
        <Route
          path="home"
          element={
            <LazyWrap>
              <HomePage />
            </LazyWrap>
          }
        />
        <Route
          path="pages"
          element={
            <LazyWrap>
              <PagesListPage />
            </LazyWrap>
          }
        />
        <Route
          path="pages/:id"
          element={
            <LazyWrap>
              <PageBuilderPage />
            </LazyWrap>
          }
        />
        <Route
          path="resumes"
          element={
            <LazyWrap>
              <ResumeEditorPage />
            </LazyWrap>
          }
        />
        <Route
          path="timeline"
          element={
            <LazyWrap>
              <TimelinePage />
            </LazyWrap>
          }
        />
        <Route
          path="learning-game"
          element={
            <LazyWrap>
              <LearningGamePage />
            </LazyWrap>
          }
        />
        <Route
          path="roadmaps"
          element={
            <LazyWrap>
              <RoadmapsPage />
            </LazyWrap>
          }
        />
        <Route
          path="approvals"
          element={
            <LazyWrap>
              <ApprovalQueuePage />
            </LazyWrap>
          }
        />
        <Route
          path="publication-jobs"
          element={
            <LazyWrap>
              <PublicationJobsPage />
            </LazyWrap>
          }
        />
        <Route
          path="analytics"
          element={
            <LazyWrap>
              <AnalyticsPage />
            </LazyWrap>
          }
        />
        <Route
          path="graph"
          element={
            <LazyWrap>
              <GraphPage />
            </LazyWrap>
          }
        />
        <Route
          path="graph/:versionId"
          element={
            <LazyWrap>
              <GraphEditPage />
            </LazyWrap>
          }
        />
        <Route
          path="media"
          element={
            <LazyWrap>
              <MediaPage />
            </LazyWrap>
          }
        />
        <Route
          path="members"
          element={
            <LazyWrap>
              <MembersPage />
            </LazyWrap>
          }
        />
        <Route
          path="members/:id"
          element={
            <LazyWrap>
              <MemberDetailPage />
            </LazyWrap>
          }
        />
        <Route
          path="access"
          element={
            <LazyWrap>
              <AccessControlPage />
            </LazyWrap>
          }
        />
        <Route
          path="plans"
          element={
            <LazyWrap>
              <PlansPage />
            </LazyWrap>
          }
        />
        <Route
          path="promotions"
          element={
            <LazyWrap>
              <PromotionsPage />
            </LazyWrap>
          }
        />
        <Route
          path="credits"
          element={
            <LazyWrap>
              <CreditsPage />
            </LazyWrap>
          }
        />
        <Route
          path="rewards"
          element={
            <LazyWrap>
              <RewardsPage />
            </LazyWrap>
          }
        />
        <Route
          path="content/:entity"
          element={
            <LazyWrap>
              <ContentListPageRoute />
            </LazyWrap>
          }
        />
        <Route
          path="content/:entity/new"
          element={
            <LazyWrap>
              <ContentEditPageRoute />
            </LazyWrap>
          }
        />
        <Route
          path="content/:entity/:id"
          element={
            <LazyWrap>
              <ContentEditPageRoute />
            </LazyWrap>
          }
        />
        <Route
          path="atlas"
          element={
            <LazyWrap>
              <AtlasVersionsPage />
            </LazyWrap>
          }
        />
        <Route
          path="atlas/:versionId"
          element={
            <LazyWrap>
              <AtlasEditorPage />
            </LazyWrap>
          }
        />
        <Route
          path="atlas/taxonomy"
          element={
            <LazyWrap>
              <AtlasTaxonomyPage />
            </LazyWrap>
          }
        />
        <Route
          path="atlas/:versionId/preview"
          element={
            <LazyWrap>
              <AtlasPreviewPage />
            </LazyWrap>
          }
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
