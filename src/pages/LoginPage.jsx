import { useState } from 'react';
import KGPTLogo from '../components/KGPTLogo';
import { TERMS_SECTIONS } from '../content/termsContent';
import {
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  toAuthErrorMessage,
} from '../services/authService';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignUp(email, password, confirmPassword) {
  if (!EMAIL_RE.test(email)) return 'Please enter a valid email address.';
  if (password.length < 6) return 'Password must be at least 6 characters.';
  if (password !== confirmPassword) return 'Passwords do not match.';
  return null;
}

const LoginPage = ({ onBackToGuest }) => {
  // Sign-in state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signInError, setSignInError] = useState('');
  const [signInLoading, setSignInLoading] = useState(false);

  // Sign-up state
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpConfirm, setSignUpConfirm] = useState('');
  const [signUpError, setSignUpError] = useState('');
  const [signUpNotice, setSignUpNotice] = useState('');
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [termsMessages, setTermsMessages] = useState([
    {
      role: 'assistant',
      content: 'Hi! Ask me anything about the Terms and Privacy Notice. I’ll answer from the written notice.',
    },
  ]);
  const [termsQuestion, setTermsQuestion] = useState('');
  const [termsLoading, setTermsLoading] = useState(false);

  // Mobile: which panel is active ('signin' | 'signup')
  const [mobileTab, setMobileTab] = useState('signin');

  // Inline validation hints (only show after user has typed something)
  const emailValid = signUpEmail === '' || EMAIL_RE.test(signUpEmail);
  const passwordValid = signUpPassword === '' || signUpPassword.length >= 6;
  const confirmValid = signUpConfirm === '' || signUpConfirm === signUpPassword;

  const handleSignIn = async (event) => {
    event.preventDefault();
    setSignInError('');
    setSignInLoading(true);
    try {
      await loginWithEmail(signInEmail, signInPassword);
    } catch (err) {
      setSignInError(toAuthErrorMessage(err));
    } finally {
      setSignInLoading(false);
    }
  };

  const handleSignUp = async (event) => {
    event.preventDefault();
    setSignUpNotice('');
    if (!acceptedTerms) {
      setSignUpError('Please review and accept the Terms and Privacy Notice to create an account.');
      return;
    }
    const validationError = validateSignUp(signUpEmail, signUpPassword, signUpConfirm);
    if (validationError) {
      setSignUpError(validationError);
      return;
    }
    setSignUpError('');
    setSignUpLoading(true);
    try {
      const result = await registerWithEmail(signUpEmail, signUpPassword);
      if (result.requiresEmailConfirmation) {
        setSignUpNotice('Check your email to confirm your account, then sign in.');
      }
    } catch (err) {
      setSignUpError(toAuthErrorMessage(err));
    } finally {
      setSignUpLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSignInError('');
    setSignInLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setSignInError(toAuthErrorMessage(err));
    } finally {
      setSignInLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setSignUpError('');
    if (!acceptedTerms) {
      setSignUpError('Please review and accept the Terms and Privacy Notice to create an account.');
      return;
    }
    setSignUpLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setSignUpError(toAuthErrorMessage(err));
    } finally {
      setSignUpLoading(false);
    }
  };

  const handleTermsQuestion = async (event) => {
    event.preventDefault();
    const question = termsQuestion.trim();
    if (!question || termsLoading) return;

    setTermsMessages((previous) => [...previous, { role: 'user', content: question }]);
    setTermsQuestion('');
    setTermsLoading(true);

    try {
      const response = await fetch('/api/terms-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to answer right now.');
      }
      setTermsMessages((previous) => [...previous, {
        role: 'assistant',
        content: data.answer,
      }]);
    } catch (error) {
      setTermsMessages((previous) => [...previous, {
        role: 'assistant',
        content: error.message || 'Unable to answer right now. Please try again.',
      }]);
    } finally {
      setTermsLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-split-card">

        {/* ── Left panel: Sign In ── */}
        <div className={`login-panel login-panel--left${mobileTab !== 'signin' ? ' login-panel--mobile-hidden' : ''}`}>
          <div className="brand-lockup login-brand-lockup">
            <KGPTLogo className="brand-mark brand-mark-login" />
            <h1>The Compass</h1>
          </div>
          <h2 className="login-panel-title">Welcome back</h2>
          <p className="login-subtitle">Sign in to continue your journey.</p>

          <form onSubmit={handleSignIn} className="login-form">
            <label htmlFor="signin-email">Email</label>
            <input
              id="signin-email"
              type="email"
              value={signInEmail}
              onChange={(e) => setSignInEmail(e.target.value)}
              required
              disabled={signInLoading}
              placeholder="you@example.com"
            />

            <label htmlFor="signin-password">Password</label>
            <input
              id="signin-password"
              type="password"
              value={signInPassword}
              onChange={(e) => setSignInPassword(e.target.value)}
              required
              disabled={signInLoading}
              placeholder="Your password"
            />

            <button type="submit" disabled={signInLoading} className="login-primary-btn">
              {signInLoading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="login-divider"><span>or</span></div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signInLoading}
            className="login-google-btn"
          >
            Continue with Google
          </button>

          {signInError ? <p className="login-error">{signInError}</p> : null}

          {onBackToGuest ? (
            <button
              type="button"
              onClick={onBackToGuest}
              disabled={signInLoading}
              className="login-guest-btn"
            >
              Continue in temporary chat mode
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setMobileTab('signup')}
            className="login-mobile-toggle"
          >
            New here? Create an account
          </button>
        </div>

        {/* ── Vertical divider ── */}
        <div className="login-vertical-divider" />

        {/* ── Right panel: Sign Up ── */}
        <div className={`login-panel login-panel--right${mobileTab !== 'signup' ? ' login-panel--mobile-hidden' : ''}`}>
          <h2 className="login-panel-title login-panel-title--top">Create account</h2>
          <p className="login-subtitle">Start your free journey with The Compass.</p>

          <form onSubmit={handleSignUp} className="login-form">
            <label htmlFor="signup-email">Email</label>
            <input
              id="signup-email"
              type="email"
              value={signUpEmail}
              onChange={(e) => setSignUpEmail(e.target.value)}
              required
              disabled={signUpLoading}
              placeholder="you@example.com"
              className={signUpEmail && !emailValid ? 'input-invalid' : ''}
            />
            {signUpEmail && !emailValid ? (
              <span className="login-field-hint login-field-hint--error">Enter a valid email address.</span>
            ) : null}

            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              value={signUpPassword}
              onChange={(e) => setSignUpPassword(e.target.value)}
              required
              minLength={6}
              disabled={signUpLoading}
              placeholder="Minimum 6 characters"
              className={signUpPassword && !passwordValid ? 'input-invalid' : ''}
            />
            {signUpPassword && !passwordValid ? (
              <span className="login-field-hint login-field-hint--error">Password must be at least 6 characters.</span>
            ) : null}
            {signUpPassword && passwordValid ? (
              <span className="login-field-hint login-field-hint--ok">Looks good!</span>
            ) : null}

            <label htmlFor="signup-confirm">Confirm Password</label>
            <input
              id="signup-confirm"
              type="password"
              value={signUpConfirm}
              onChange={(e) => setSignUpConfirm(e.target.value)}
              required
              disabled={signUpLoading}
              placeholder="Re-enter your password"
              className={signUpConfirm && !confirmValid ? 'input-invalid' : ''}
            />
            {signUpConfirm && !confirmValid ? (
              <span className="login-field-hint login-field-hint--error">Passwords do not match.</span>
            ) : null}
            {signUpConfirm && confirmValid ? (
              <span className="login-field-hint login-field-hint--ok">Passwords match!</span>
            ) : null}

            <div className="signup-consent">
              <input
                id="signup-terms"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                disabled={signUpLoading}
              />
              <span>
                <label htmlFor="signup-terms">I agree to the</label>{' '}
                <button type="button" className="terms-link" onClick={() => setShowTerms(true)}>
                  Terms and Privacy Notice
                </button>.
              </span>
            </div>

            <button type="submit" disabled={signUpLoading} className="login-primary-btn login-primary-btn--signup">
              {signUpLoading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <div className="login-divider"><span>or</span></div>

          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={signUpLoading}
            className="login-google-btn"
          >
            Create account with Google
          </button>

          {signUpError ? <p className="login-error">{signUpError}</p> : null}
          {signUpNotice ? <p className="login-success">{signUpNotice}</p> : null}

          <button
            type="button"
            onClick={() => setMobileTab('signin')}
            className="login-mobile-toggle"
          >
            Already have an account? Sign in
          </button>
        </div>

      </div>

      {showTerms ? (
        <div
          className="terms-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowTerms(false);
          }}
        >
          <section
            className="terms-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-dialog-title"
          >
            <header className="terms-dialog-header">
              <div>
                <h2 id="terms-dialog-title">Terms and Privacy Notice</h2>
                <p>What The Compass stores, how it is used, and your choices.</p>
              </div>
              <button
                type="button"
                className="terms-close"
                onClick={() => setShowTerms(false)}
                aria-label="Close Terms and Privacy Notice"
              >
                ×
              </button>
            </header>
            <div className="terms-dialog-content">
              <div className="terms-document">
                {TERMS_SECTIONS.map(({ title, content }) => (
                  <section key={title}>
                    <h3>{title}</h3>
                    <p>{content}</p>
                  </section>
                ))}
              </div>
              <aside className="terms-assistant">
                <h3>Ask about the notice</h3>
                <p className="terms-assistant-note">
                  Your question is sent to our AI provider to generate an answer and is not saved in your account chat history.
                </p>
                <div className="terms-chat" aria-live="polite">
                  {termsMessages.map((message, index) => (
                    <p
                      key={`${message.role}-${index}`}
                      className={`terms-chat-message terms-chat-message--${message.role}`}
                    >
                      {message.content}
                    </p>
                  ))}
                  {termsLoading ? <p className="terms-chat-status">Thinking…</p> : null}
                </div>
                <form className="terms-chat-form" onSubmit={handleTermsQuestion}>
                  <label className="terms-visually-hidden" htmlFor="terms-question">Ask a question about the notice</label>
                  <input
                    id="terms-question"
                    value={termsQuestion}
                    onChange={(event) => setTermsQuestion(event.target.value)}
                    maxLength={1000}
                    placeholder="Ask a question…"
                    disabled={termsLoading}
                  />
                  <button type="submit" disabled={termsLoading || !termsQuestion.trim()}>
                    Ask
                  </button>
                </form>
              </aside>
            </div>
            <footer className="terms-dialog-footer">
              <button type="button" onClick={() => setShowTerms(false)}>Close</button>
              <button
                type="button"
                className="terms-accept-btn"
                onClick={() => {
                  setAcceptedTerms(true);
                  setShowTerms(false);
                }}
              >
                I agree
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default LoginPage;
