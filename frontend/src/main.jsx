import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { LeadsPage } from './pages/LeadsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LayoutDashboard, Users } from 'lucide-react';
import './index.css';

function Layout({ children }) {
  const navClass = ({ isActive }) =>
    `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
    }`;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
        <div className="px-5 py-6">
          <h1 className="text-base font-bold text-gray-900">AI Outreach</h1>
          <p className="text-xs text-gray-400 mt-0.5">Lead Generation Agent</p>
        </div>
        <nav className="px-3 space-y-1 flex-1">
          <NavLink to="/" end className={navClass}>
            <LayoutDashboard size={16} />
            Dashboard
          </NavLink>
          <NavLink to="/leads" className={navClass}>
            <Users size={16} />
            Leads
          </NavLink>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-8 overflow-auto">
        {children}
      </main>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/leads" element={<LeadsPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  </React.StrictMode>
);
