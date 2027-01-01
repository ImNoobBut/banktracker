import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get<{ needsSetup: boolean }>('/api/auth/setup-status').then((data) => setNeedsSetup(data.needsSetup)).catch(() => undefined);
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-8 dark:bg-navy-900">
        <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Private access</p>
        <h1 className="mt-2 text-3xl font-semibold">ZY & ICY</h1>
        <p className="mt-2 text-sm text-slate-500">Joint savings management for the two authorized account holders.</p>
        {needsSetup ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            No accounts exist yet. Run <code>npm run setup</code> on the server before signing in.
          </p>
        ) : null}
        <label className="label mt-6">Username or email</label>
        <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        <label className="label mt-4">Password</label>
        <div className="relative">
          <input
            className="input pr-20"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-2 text-sm text-emerald-700"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
        <button className="btn-primary mt-6 w-full" disabled={submitting}>{submitting ? 'Signing in...' : 'Sign in'}</button>
        <Link to="/forgot-password" className="mt-4 block text-center text-sm text-emerald-700">
          Forgot password
        </Link>
      </form>
    </div>
  );
}
