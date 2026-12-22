import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const { authModalOpen, authMode, setAuthMode, closeAuth, login, register } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError('');
  }, [authMode, authModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await login(identifier.trim(), password);
      } else {
        await register({ username: username.trim(), email: email.trim(), password });
      }
      setPassword('');
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={closeAuth}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/12 bg-[#13161c] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl text-[#f2eee7]">
              {authMode === 'login' ? 'Welcome back' : 'Start your shelf'}
            </h2>
            <p className="mt-1 text-xs text-[#9c968c]">
              {authMode === 'login'
                ? 'Sign in to rate, review, and build vibe lists.'
                : 'Create a free account to log books, movies, and moods.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuth}
            className="rounded-lg p-1.5 text-[#8e8980] hover:bg-white/8 hover:text-[#edeae4] transition-colors"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-lg bg-[#0b0d10] p-1 border border-white/8">
          <button
            type="button"
            onClick={() => setAuthMode('login')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              authMode === 'login' ? 'bg-amber-400 text-[#111214]' : 'text-[#9c968c] hover:text-[#edeae4]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              authMode === 'register' ? 'bg-amber-400 text-[#111214]' : 'text-[#9c968c] hover:text-[#edeae4]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {authMode === 'login' ? (
            <div>
              <label className="block text-xs font-medium text-[#b8b2a7] mb-1">
                Username or Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#b8b2a7] mb-1">Username</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="nuvair"
                  className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#b8b2a7] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#b8b2a7] mb-1">Password</label>
            <input
              type="password"
              required
              minLength={authMode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={authMode === 'register' ? 'At least 6 characters' : '••••••••'}
              className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-sm font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {authMode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
