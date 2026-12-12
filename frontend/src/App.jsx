import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SiteContentProvider } from "./context/SiteContentContext";
import { ThemeProvider } from "./context/ThemeContext";
import PublicLayout from "./components/PublicLayout";
import PublicHomePage from "./pages/public/PublicHomePage";
import AboutPage from "./pages/public/AboutPage";
import ProductsPage from "./pages/public/ProductsPage";
import ProductDetailPage from "./pages/public/ProductDetailPage";
import ServicesPage from "./pages/public/ServicesPage";
import PublicAIShowcasePage from "./pages/public/PublicAIShowcasePage";
import ContactPage from "./pages/public/ContactPage";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import OwnerDashboard from "./pages/OwnerDashboard";
import CoconutPage from "./pages/CoconutPage";
import CopraPage from "./pages/CopraPage";
import TransportPage from "./pages/TransportPage";
import PartiesPage from "./pages/PartiesPage";
import FinancePage from "./pages/FinancePage";
import AIIntelligenceCenter from "./pages/AIIntelligenceCenter";
import BatchTraceabilityPage from "./pages/BatchTraceabilityPage";
import AdminPage from "./pages/AdminPage";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-stone-500">Loading Ajai Coconuts...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function HomeRouter() {
  const { hasPermission } = useAuth();
  if (!hasPermission("view_dashboard") && hasPermission("view_transport")) {
    return <Navigate to="/portal/transport" replace />;
  }
  return <OwnerDashboard />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SiteContentProvider>
          <BrowserRouter>
            <Routes>
            {/* Experience 1: Public Corporate Website */}
            <Route path="/" element={<PublicLayout />}>
              <Route index element={<PublicHomePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="products/:slug" element={<ProductDetailPage />} />
              <Route path="services" element={<ServicesPage />} />
              <Route path="intelligence" element={<PublicAIShowcasePage />} />
              <Route path="contact" element={<ContactPage />} />
            </Route>

            {/* Authentication */}
            <Route path="/login" element={<LoginPage />} />

            {/* Experience 2: Private AI Business Management System */}
            <Route
              path="/portal"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomeRouter />} />
              <Route path="ai-center" element={<AIIntelligenceCenter />} />
              <Route path="coconut" element={<CoconutPage />} />
              <Route path="copra" element={<CopraPage />} />
              <Route path="transport" element={<TransportPage />} />
              <Route path="parties" element={<PartiesPage />} />
              <Route path="finance" element={<FinancePage />} />
              <Route path="batches" element={<BatchTraceabilityPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>

            {/* Legacy ERP direct-path redirects */}
            <Route path="/ai-center" element={<Navigate to="/portal/ai-center" replace />} />
            <Route path="/coconut" element={<Navigate to="/portal/coconut" replace />} />
            <Route path="/copra" element={<Navigate to="/portal/copra" replace />} />
            <Route path="/transport" element={<Navigate to="/portal/transport" replace />} />
            <Route path="/parties" element={<Navigate to="/portal/parties" replace />} />
            <Route path="/finance" element={<Navigate to="/portal/finance" replace />} />
            <Route path="/batches" element={<Navigate to="/portal/batches" replace />} />
            <Route path="/admin" element={<Navigate to="/portal/admin" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        </SiteContentProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
