import { Navigate, Route, Routes } from "react-router-dom";
import { GuestRoute, ProtectedRoute } from "./auth/RouteGuards.jsx";
import GlobalLayout from "./layouts/GlobalLayout.jsx";
import ProjectLayout from "./layouts/ProjectLayout.jsx";
import WorkspaceLayout from "./layouts/WorkspaceLayout.jsx";
import ActivityPage from "./pages/ActivityPage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import InvitationsPage from "./pages/InvitationsPage.jsx";
import MembersPage from "./pages/MembersPage.jsx";
import MilestoneDetailPage from "./pages/MilestoneDetailPage.jsx";
import MilestonesPage from "./pages/MilestonesPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import OnboardingPage from "./pages/OnboardingPage.jsx";
import OperationsPage from "./pages/OperationsPage.jsx";
import ProjectActivityPage from "./pages/ProjectActivityPage.jsx";
import ProjectAllocationsPage from "./pages/ProjectAllocationsPage.jsx";
import ProjectMembersPage from "./pages/ProjectMembersPage.jsx";
import ProjectOverviewPage from "./pages/ProjectOverviewPage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import ProjectWorkloadPage from "./pages/ProjectWorkloadPage.jsx";
import ResourcesPage from "./pages/ResourcesPage.jsx";
import TaskDetailPage from "./pages/TaskDetailPage.jsx";
import TasksPage from "./pages/TasksPage.jsx";
import WorkspaceOverviewPage from "./pages/WorkspaceOverviewPage.jsx";
import WorkspacesPage from "./pages/WorkspacesPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Navigate to="/workspaces" replace />} />
        <Route element={<GlobalLayout />}>
          <Route path="/workspaces" element={<WorkspacesPage />} />
          <Route path="/invitations" element={<InvitationsPage />} />
        </Route>
        <Route path="/workspaces/:workspaceId" element={<WorkspaceLayout />}>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<WorkspaceOverviewPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="resources" element={<ResourcesPage />} />
          <Route path="onboarding" element={<OnboardingPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="operations" element={<OperationsPage />} />
          <Route path="projects/:projectId" element={<ProjectLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<ProjectOverviewPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="tasks/:taskId" element={<TaskDetailPage />} />
            <Route path="milestones" element={<MilestonesPage />} />
            <Route path="milestones/:milestoneId" element={<MilestoneDetailPage />} />
            <Route path="members" element={<ProjectMembersPage />} />
            <Route path="workload" element={<ProjectWorkloadPage />} />
            <Route path="allocations" element={<ProjectAllocationsPage />} />
            <Route path="activity" element={<ProjectActivityPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
