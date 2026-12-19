import { Navigate, Route, Routes, useParams } from 'react-router-dom'

import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppShell } from '@/components/shell/AppShell'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { AtlasEditorPage } from '@/pages/AtlasEditorPage'
import { AtlasPreviewPage } from '@/pages/AtlasPreviewPage'
import { AtlasTaxonomyPage } from '@/pages/AtlasTaxonomyPage'
import { AtlasVersionsPage } from '@/pages/AtlasVersionsPage'
import { ApprovalQueuePage } from '@/pages/ApprovalQueuePage'
import { ContentEditPage } from '@/pages/ContentEditPage'
import { ContentListPage } from '@/pages/ContentListPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { RoadmapsPage } from '@/pages/RoadmapsPage'
import { GraphEditPage } from '@/pages/GraphEditPage'
import { GraphPage } from '@/pages/GraphPage'
import { HomePage } from '@/pages/HomePage'
import { MediaPage } from '@/pages/MediaPage'
import { MemberDetailPage } from '@/pages/MemberDetailPage'
import { MembersPage } from '@/pages/MembersPage'
import { AccessControlPage } from '@/pages/AccessControlPage'
import { PlansPage } from '@/pages/PlansPage'
import { PromotionsPage } from '@/pages/PromotionsPage'
import { CreditsPage } from '@/pages/CreditsPage'
import { RewardsPage } from '@/pages/RewardsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PageBuilderPage } from '@/pages/PageBuilderPage'
import { PagesListPage } from '@/pages/PagesListPage'
import { PublicationJobsPage } from '@/pages/PublicationJobsPage'
import { ResumeEditorPage } from '@/pages/ResumeEditorPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { SignInPage } from '@/pages/SignInPage'
import { TimelinePage } from '@/pages/TimelinePage'
import { LearningGamePage } from '@/pages/LearningGamePage'

function ContentListPageRoute() {
  const { entity } = useParams()
  return <ContentListPage entity={entity ?? ''} />
}

function ContentEditPageRoute() {
  const { entity } = useParams()
  return <ContentEditPage entity={entity ?? ''} />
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
        <Route path="settings" element={<SettingsPage />} />
        <Route path="home" element={<HomePage />} />
        <Route path="pages" element={<PagesListPage />} />
        <Route path="pages/:id" element={<PageBuilderPage />} />
        <Route path="resumes" element={<ResumeEditorPage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="learning-game" element={<LearningGamePage />} />
        <Route path="roadmaps" element={<RoadmapsPage />} />
        <Route path="approvals" element={<ApprovalQueuePage />} />
        <Route path="publication-jobs" element={<PublicationJobsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="graph" element={<GraphPage />} />
        <Route path="graph/:versionId" element={<GraphEditPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="members/:id" element={<MemberDetailPage />} />
        <Route path="access" element={<AccessControlPage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route path="promotions" element={<PromotionsPage />} />
        <Route path="credits" element={<CreditsPage />} />
        <Route path="rewards" element={<RewardsPage />} />
        <Route path="content/:entity" element={<ContentListPageRoute />} />
        <Route path="content/:entity/new" element={<ContentEditPageRoute />} />
        <Route path="content/:entity/:id" element={<ContentEditPageRoute />} />
        <Route path="atlas" element={<AtlasVersionsPage />} />
        <Route path="atlas/:versionId" element={<AtlasEditorPage />} />
        <Route path="atlas/taxonomy" element={<AtlasTaxonomyPage />} />
        <Route path="atlas/:versionId/preview" element={<AtlasPreviewPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
