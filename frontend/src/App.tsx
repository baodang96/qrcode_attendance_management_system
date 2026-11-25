import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import Dashboard from "./pages/Dashboard";
import SessionsPage from "./pages/SessionsPage";
import ScanPage from "./pages/ScanPage";
import AttendancePage from "./pages/AttendancePage";
import ReportsPage from "./pages/ReportsPage";
import SessionDetailPage from "./pages/SessionDetailPage";
import UsersPage from "./pages/UsersPage";
import ProfilePage from "./pages/ProfilePage";
import ImportReviewPage from "./pages/ImportReviewPage";
import ClassStudentsPage from "./pages/ClassStudentsPage";
import ClassManagementPage from "./pages/ClassManagementPage";
import ScoreManagementPage from "./pages/ScoreManagementPage";
import StudentScorePage from "./pages/StudentScorePage";
import NotificationsPage from "./pages/NotificationsPage";
import ChatPage from "./pages/ChatPage";
import AiAssistantPage from "./pages/AiAssistantPage";
import AiAssistantWidget from "./components/AiAssistantWidget";

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0f4fc]">
        <div className="animate-pulse-soft text-[#0055c9] text-lg font-bold">
          Đang tải...
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout>
              <Dashboard />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <ClassManagementPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/import-review"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <Layout>
              <ImportReviewPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes/:classGroupId/students"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <ClassStudentsPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/classes/:classGroupId/scores"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <ScoreManagementPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/scores"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <Layout>
              <StudentScorePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Layout>
              <ProfilePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sessions"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <SessionsPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sessions/:sessionId/attendance"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <SessionDetailPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/scan"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <Layout>
              <ScanPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <Layout>
              <AttendancePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute allowedRoles={["LECTURER", "ADMIN"]}>
            <Layout>
              <ReportsPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <Layout>
              <NotificationsPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <ProtectedRoute allowedRoles={["STUDENT", "LECTURER"]}>
            <Layout>
              <ChatPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ai-assistant"
        element={
          <ProtectedRoute>
            <Layout>
              <AiAssistantPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "LECTURER"]}>
            <Layout>
              <UsersPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f0f4fc]">
      <Navbar />
      <main>{children}</main>
      <AiAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
