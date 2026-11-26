import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Mail, UserRound } from 'lucide-react';
import { AuthAlert, AuthButton, AuthDivider, AuthInput } from './AuthFields';
import { useAuth } from '../hooks/useAuth';
import { validateLogin } from '../services/authValidation';
import { useToast } from '../../../components/ui/Toast';

/**
 * Sign-in form. Presentational + local field state only; authentication is
 * delegated to useAuth(). Redirecting after success is handled by PublicRoute.
 */
export function LoginForm() {
  const { login, loginWithDemo, isLoading, pendingMethod, error, clearError } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({ email: '', password: '', remember: false });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const errors = validateLogin(values);
  const fieldError = (name) => ((submitted || touched[name]) && errors[name]) || error?.fields?.[name] || null;

  const update = (name) => (e) => {
    const value = name === 'remember' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [name]: value }));
    if (error) clearError();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.email) return emailRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();
    const result = await login({ email: values.email, password: values.password, remember: values.remember });
    if (result.ok) toast.success(`Welcome back, ${result.user.name.split(' ')[0]}`);
    return undefined;
  };

  const onDemo = async () => {
    if (error) clearError();
    const result = await loginWithDemo({ remember: values.remember });
    if (result.ok) toast.success(`Signed in as ${result.user.name}`, 'Demo account');
  };

  const formError = error && error.code !== 'validation' ? error.message : null;

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      {formError && <AuthAlert>{formError}</AuthAlert>}
      <AuthInput
        ref={emailRef}
        label="Work Email"
        icon={Mail}
        type="email"
        name="email"
        autoComplete="username"
        inputMode="email"
        placeholder="name@company.com"
        value={values.email}
        onChange={update('email')}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        error={fieldError('email')}
        disabled={isLoading}
      />
      <AuthInput
        ref={passwordRef}
        label="Password"
        icon={Lock}
        reveal
        name="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={values.password}
        onChange={update('password')}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        error={fieldError('password')}
        disabled={isLoading}
      />
      <div className="auth-form__row">
        <label className="auth-check">
          <input type="checkbox" checked={values.remember} onChange={update('remember')} disabled={isLoading} />
          <span>Remember me</span>
        </label>
        <Link to="/forgot-password" className="auth-link">
          Forgot password?
        </Link>
      </div>
      <AuthButton type="submit" loading={pendingMethod === 'password'} loadingText="Signing in…" disabled={isLoading}>
        Sign In
      </AuthButton>
      <AuthDivider />
      <AuthButton type="button" variant="light" icon={UserRound} loading={pendingMethod === 'demo'} loadingText="Opening demo workspace…" disabled={isLoading} onClick={onDemo}>
        Continue with Demo Account
      </AuthButton>
    </form>
  );
}
