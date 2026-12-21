import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, saveAuth } from '../api';

const DEMO_ACCOUNTS = [
  { name: 'Amit Sharma', email: 'amit@example.com', password: 'password123' },
  { name: 'Riya Verma', email: 'riya@example.com', password: 'password123' },
  { name: 'Kabir Patel', email: 'kabir@example.com', password: 'password123' },
];

export default function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('amit@example.com');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveAuth(data.token, data.user);
      onLogin(data.user);
      navigate('/groups');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="auth-container">
      <div className="card auth-card">
        <h1 className="page-title">Split Bills</h1>
        <p className="subtitle">Sign in to manage shared trip & group expenses</p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-stack">
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amit@example.com"
              required
              disabled={loading}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              disabled={loading}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="demo-box">
          <p className="demo-title">Seeded Demo Users (click to fill):</p>
          <div className="demo-buttons">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo(acc)}
                disabled={loading}
              >
                {acc.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
