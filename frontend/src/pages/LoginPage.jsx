import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';

export default function LoginPage() {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { login, token, role } = useAuth();
  const navigate = useNavigate();

  if (token) return <Navigate to={role === 'agent' ? '/agent' : role === 'admin' ? '/admin' : '/my-parcels'} replace />;

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (register) await api('/auth/register', { method: 'POST', body: fields });
      const customer = await login({ email: fields.email, password: fields.password });
      navigate(customer.role === 'agent' ? '/agent' : customer.role === 'admin' ? '/admin' : '/my-parcels');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="form-panel">
    <h1>{register ? 'Create your account' : 'Sign in to SwiftParcel'}</h1>
    <form onSubmit={submit}>
      {register && <label>Name<input name="name" autoComplete="name" required /></label>}
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} required /></label>
      {register && <label>Phone <small>(optional)</small><input name="phone" type="tel" autoComplete="tel" /></label>}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form>
    <button className="text-button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
      {register ? 'Already have an account? Sign in' : 'New customer? Create an account'}
    </button>
  </section>;
}
