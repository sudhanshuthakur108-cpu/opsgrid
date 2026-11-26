import { useRef, useState } from 'react';
import { Lock, Mail, UserRound } from 'lucide-react';
import { AuthAlert, AuthButton, AuthInput } from './AuthFields';
import { useAuth } from '../hooks/useAuth';
import { PASSWORD_MIN, passwordStrength, validateSignup } from '../services/authValidation';
import { useToast } from '../../../components/ui/Toast';

const FIELDS = ['name', 'email', 'password', 'confirmPassword'];
const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

/** Local demo registration. Accounts are stored only in this browser. */
export function SignupForm() {
  const { signup, isLoading, pendingMethod, error, clearError } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null), confirmPassword: useRef(null) };

  const errors = validateSignup(values);
  const fieldError = (name) => ((submitted || touched[name]) && errors[name]) || error?.fields?.[name] || null;
  const strength = passwordStrength(values.password);

  const field = (name) => ({
    name,
    ref: refs[name],
    value: values[name],
    disabled: isLoading,
    error: fieldError(name),
    onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      if (error) clearError();
    },
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const firstInvalid = FIELDS.find((f) => errors[f]);
    if (firstInvalid) {
      refs[firstInvalid].current?.focus();
      return;
    }
    const result = await signup(values);
    if (result.ok) toast.success(`Welcome to OPSGRID, ${result.user.name.split(' ')[0]}`, 'Your demo account is saved in this browser.');
  };

  const formError = error && error.code !== 'validation' && !error.fields ? error.message : null;

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      {formError && <AuthAlert>{formError}</AuthAlert>}
      <AuthInput label="Full Name" icon={UserRound} autoComplete="name" placeholder="Jordan Lee" {...field('name')} />
      <AuthInput label="Work Email" icon={Mail} type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" {...field('email')} />
      <AuthInput
        label="Password"
        icon={Lock}
        reveal
        autoComplete="new-password"
        placeholder={`At least ${PASSWORD_MIN} characters`}
        hint="Use 8+ characters with at least one letter and one number."
        {...field('password')}
      />
      {values.password && (
        <div className="auth-strength" aria-live="polite">
          <div className="auth-strength__bars" data-score={strength} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          <span>Password strength: {STRENGTH[strength]}</span>
        </div>
      )}
      <AuthInput label="Confirm Password" icon={Lock} reveal autoComplete="new-password" placeholder="Re-enter your password" {...field('confirmPassword')} />
      <AuthButton type="submit" loading={pendingMethod === 'signup'} loadingText="Creating account…" disabled={isLoading}>
        Create account
      </AuthButton>
      <p className="auth-form__fineprint">
        Demo registration: the account is stored only in this browser — no server account is created and no email is sent.
      </p>
    </form>
  );
}
