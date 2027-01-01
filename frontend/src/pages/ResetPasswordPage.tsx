import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await api.post('/api/auth/reset-password', { token, newPassword });
    setMessage('Password updated. You can now sign in.');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 dark:bg-navy-900">
        <h1 className="text-2xl font-semibold">Reset password</h1>
        <label className="label mt-6">Reset token</label>
        <input className="input" value={token} onChange={(e) => setToken(e.target.value)} required />
        <label className="label mt-4">New password</label>
        <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
        <button className="btn-primary mt-6 w-full">Update password</button>
        {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
        <Link to="/login" className="mt-4 block text-center text-sm">Back to login</Link>
      </form>
    </div>
  );
}
