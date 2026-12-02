import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { useCustomerAuth } from '../context/AuthContext';
import { apiForgotPassword, apiResetPassword } from '../services/apiClient';
import type { CartItem } from '../types/zevrn';
import { evaluatePasswordStrength, normalizePhone } from '../utils/commerce';

interface SignInPageProps {
  checkoutRedirect?: boolean;
  onSuccess: (serverCart: CartItem[]) => void;
  onGoRegister: () => void;
}

export function SignInPage({ checkoutRedirect = false, onSuccess, onGoRegister }: SignInPageProps) {
  const { loginCustomer } = useCustomerAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password inline panel
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginCustomer({ identifier, password, rememberMe });
      onSuccess(res.cart);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg(null);
    try {
      const res = await apiForgotPassword(resetEmail);
      setResetCodeSent(true);
      setDemoCode(res.demoVerificationCode || null);
      setResetMsg(res.message);
    } catch (err) {
      setResetMsg(err instanceof Error ? err.message : 'Unable to send code.');
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg(null);
    try {
      await apiResetPassword({ email: resetEmail, code: resetCode, newPassword });
      setResetMsg('Password updated. You can now sign in.');
      setForgotOpen(false);
    } catch (err) {
      setResetMsg(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-20 pb-24 md:pb-20 zevrn-page-enter">
      <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
            ZEVRN Member Access
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-2">
            Sign In
          </h1>
          <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1.5">
            Access your saved cart, addresses, and Cash on Delivery orders.
          </p>
        </div>

        {checkoutRedirect && (
          <div className="p-3 bg-[#E8E0D1]/55 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] text-xs text-[#172820] dark:text-[#F8F6F0]">
            <strong>Sign in required for checkout:</strong> Sign in or create an account to continue to Cash on Delivery checkout — your bag stays saved.
          </div>
        )}

        {!forgotOpen ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signin-id" className="block text-xs font-semibold mb-1.5">
                Email or Mobile Number
              </label>
              <input
                id="signin-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@domain.com or 9811234567"
                className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
            </div>

            <div>
              <label htmlFor="signin-pw" className="block text-xs font-semibold mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="signin-pw"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 pr-10 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747C6D] p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="accent-[#172820]"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(true);
                  setResetCodeSent(false);
                }}
                className="underline text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820]"
              >
                Forgot password?
              </button>
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400 font-medium">
                {error}
              </p>
            )}

            {resetMsg && (
              <p className="text-xs text-[#172820] dark:text-[#A5AA91] font-medium">{resetMsg}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 min-h-[46px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Reset Password</h2>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="text-xs underline"
              >
                Back to Sign In
              </button>
            </div>

            {!resetCodeSent ? (
              <form onSubmit={handleRequestReset} className="space-y-3">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Account email address"
                  className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
                >
                  Send Verification Code
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="space-y-3">
                {demoCode && (
                  <p className="text-xs bg-[#E8E0D1]/55 dark:bg-[#1D2E25] p-2.5 border border-[#D7D1C4] dark:border-[#2D4035] font-mono-num">
                    Dev Verification Code: <strong>{demoCode}</strong>
                  </p>
                )}
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="6-digit verification code"
                  className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 characters)"
                  className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
                >
                  Update Password
                </button>
              </form>
            )}
            {resetMsg && <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">{resetMsg}</p>}
          </div>
        )}

        <div className="pt-4 border-t border-[#D7D1C4] dark:border-[#2D4035] flex items-center justify-between text-xs">
          <span className="text-[#747C6D] dark:text-[#A5AA91]">New to ZEVRN?</span>
          <button
            type="button"
            onClick={onGoRegister}
            className="inline-flex items-center gap-1 font-semibold text-[#172820] dark:text-[#F8F6F0] underline hover:text-[#B49A75]"
          >
            <span>Create Account</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </main>
  );
}

interface RegisterPageProps {
  checkoutRedirect?: boolean;
  onSuccess: () => void;
  onGoSignIn: () => void;
  onOpenTerms: () => void;
}

export function RegisterPage({
  checkoutRedirect = false,
  onSuccess,
  onGoSignIn,
  onOpenTerms,
}: RegisterPageProps) {
  const { registerCustomer } = useCustomerAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (normalizePhone(phone).length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions to create your account.');
      return;
    }
    setLoading(true);
    try {
      await registerCustomer({ fullName, email, phone, password });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16 pb-24 md:pb-20 zevrn-page-enter">
      <div className="bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
            WEAR THE VIBE.
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-2">
            Create Account
          </h1>
          <p className="text-xs text-[#747C6D] dark:text-[#A5AA91] mt-1.5">
            Register once for faster Cash on Delivery checkout and live order tracking.
          </p>
        </div>

        {checkoutRedirect && (
          <div className="p-3 bg-[#E8E0D1]/55 dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] text-xs text-[#172820] dark:text-[#F8F6F0]">
            <strong>Checkout Account Step:</strong> Complete quick registration to continue to Cash on Delivery checkout with your saved bag.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold mb-1.5">
              Full Name
            </label>
            <input
              id="reg-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Malhotra"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold mb-1.5">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@domain.com"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-xs font-semibold mb-1.5">
              Mobile Number
            </label>
            <input
              id="reg-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9811234567"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm font-mono-num"
            />
          </div>

          <div>
            <label htmlFor="reg-pw" className="block text-xs font-semibold mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-pw"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 pr-10 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747C6D] p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password && (
              <div className="mt-2 space-y-1">
                <div className="grid grid-cols-4 gap-1 h-1">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={
                        strength.score >= step
                          ? strength.score >= 3
                            ? 'bg-[#172820] dark:bg-[#A5AA91]'
                            : 'bg-[#B49A75]'
                          : 'bg-[#D7D1C4] dark:bg-[#2D4035]'
                      }
                    />
                  ))}
                </div>
                <p className="text-[11px] text-[#747C6D]">Strength: {strength.label}</p>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-pw2" className="block text-xs font-semibold mb-1.5">
              Confirm Password
            </label>
            <input
              id="reg-pw2"
              type={showPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#252A26]/85 dark:text-[#E8E0D1] cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 accent-[#172820]"
            />
            <span>
              I accept the{' '}
              <button type="button" onClick={onOpenTerms} className="underline font-semibold">
                Terms &amp; Conditions
              </button>{' '}
              and Cash on Delivery policy.
            </span>
          </label>

          {error && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400 font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 min-h-[46px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] disabled:opacity-50"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#D7D1C4] dark:border-[#2D4035] flex items-center justify-between text-xs">
          <span className="text-[#747C6D] dark:text-[#A5AA91]">Already registered?</span>
          <button type="button" onClick={onGoSignIn} className="font-semibold underline text-[#172820] dark:text-[#F8F6F0]">
            Sign In
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#747C6D] dark:text-[#A5AA91] pt-1">
          <Lock className="w-3.5 h-3.5 shrink-0 text-[#B49A75]" />
          <span>Salted scrypt password hashing · Zero card data collected</span>
        </div>
      </div>
    </main>
  );
}
