import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { PageError } from '../components/PageState';

export function ForgotPasswordPage() {
  const [username, setUsername] = useState('');
  const [message, setMessage] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await api.post<{ message: string; resetUrl?: string }>('/api/auth/forgot-password', { username });
      setMessage(data.message);
      setResetUrl(data.resetUrl || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create a reset request');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="safe-top flex min-h-screen items-center justify-center bg-navy-950 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 dark:bg-navy-900">
        <h1 className="text-2xl font-semibold">Forgot password</h1>
        <p className="muted mt-2">Enter your username. If email is configured, a reset notice is sent. Otherwise use the server reset command.</p>
        <label className="label mt-6" htmlFor="forgot-username">Username or email</label>
        <input id="forgot-username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
        <button className="btn-primary mt-6 w-full" disabled={saving}>{saving ? 'Sending...' : 'Create reset request'}</button>
        {error ? <div className="mt-4"><PageError message={error} /></div> : null}
        {message ? <p className="mt-4 text-sm">{message}</p> : null}
        {resetUrl ? (
          <p className="link mt-2 break-all text-sm">
            Development reset link: <a href={resetUrl}>{resetUrl}</a>
          </p>
        ) : null}
        <Link to="/login" className="mt-4 block text-center text-sm">Back to login</Link>
      </form>
    </div>
  );
}
