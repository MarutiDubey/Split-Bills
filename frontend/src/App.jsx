import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { clearAuth, getStoredUser, getToken } from './api';
import LoginPage from './pages/LoginPage';
import GroupsPage from './pages/GroupsPage';
import GroupDetailPage from './pages/GroupDetailPage';

export default function App() {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));

  function handleLogout() {
    clearAuth();
    setUser(null);
  }

  return (
    <BrowserRouter>
      <div className="app-shell">
        {user && (
          <header className="topbar">
            <div className="topbar-inner">
              <span className="brand">Split Bills</span>
              <div className="topbar-user">
                <span className="user-name">{user.name}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </div>
          </header>
        )}

        <main className="main-content">
          <Routes>
            <Route
              path="/login"
              element={user ? <Navigate to="/groups" replace /> : <LoginPage onLogin={setUser} />}
            />
            <Route
              path="/groups"
              element={user ? <GroupsPage user={user} /> : <Navigate to="/login" replace />}
            />
            <Route
              path="/groups/:id"
              element={user ? <GroupDetailPage user={user} /> : <Navigate to="/login" replace />}
            />
            <Route
              path="*"
              element={<Navigate to={user ? '/groups' : '/login'} replace />}
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
