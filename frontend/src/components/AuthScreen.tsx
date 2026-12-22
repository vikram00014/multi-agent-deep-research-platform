import { type FormEvent, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '../supabase';

export function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const { error } = mode === 'sign-in'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (error) throw error;
      if (mode === 'sign-up') {
        setIsError(false);
        setMessage('Check your email to confirm your account, then sign in.');
      }
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Could not connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const login = mode === 'sign-in';
  return <form onSubmit={submit} className="stack auth">
    <label>Email
      <input id="email-input" type="email" autoComplete="email" required value={email}
        onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/>
    </label>
    <div>
      <label htmlFor="password">Password</label>
      <div className="password">
        <input id="password" type={showPassword ? 'text' : 'password'} required value={password}
          autoComplete={login ? 'current-password' : 'new-password'} onChange={e => setPassword(e.target.value)}/>
        <button className="icon reveal" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'}
          onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff/> : <Eye/>}</button>
      </div>
    </div>
    {message && <div role={isError ? 'alert' : 'status'}>{message}</div>}
    <button type="submit" className="primary" disabled={submitting}>
      {submitting ? 'Please wait…' : login ? 'Sign in' : 'Create account'}
    </button>
    <button type="button" disabled={submitting} onClick={() => {
      setMode(login ? 'sign-up' : 'sign-in');
      setMessage(null);
      setShowPassword(false);
    }}>{login ? 'New to Delve? Create an account' : 'Already registered? Sign in'}</button>
  </form>;
}
