import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Mail, Phone, Smartphone } from 'lucide-react';
import { CustomerLayout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../lib/api';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();

  const [mode, setMode] = useState<'otp' | 'password' | 'forgot'>('otp');
  const [phone, setPhone] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpNote, setDevOtpNote] = useState('');
  const [nameForOtp, setNameForOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSendOtp = async (purpose: 'login' | 'reset_password') => {
    setLoading(true);
    setError('');
    setDevOtpNote('');
    try {
      const res = await api.post('/auth/otp/send', { phone: phone.trim(), purpose });
      setOtpSent(true);
      setSuccess(res.data.message);
      if (res.data.dev_otp_preview) {
        setDevOtpNote(`Local dev OTP preview (SMS gateway not configured): ${res.data.dev_otp_preview}`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/otp/verify', {
        phone: phone.trim(),
        otp: otp.trim(),
        name: nameForOtp.trim() || undefined,
      });
      setSession(res.data.token, res.data.user);
      navigate('/my-account');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', {
        identifier: identifier.trim(),
        password,
      });
      setSession(res.data.token, res.data.user);
      const role = res.data.user.role;
      if (role === 'admin' || role === 'dispatcher') navigate('/admin/dashboard');
      else if (role === 'driver') navigate('/driver/dashboard');
      else navigate('/my-account');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/password/reset', {
        phone: phone.trim(),
        otp: otp.trim(),
        password: newPassword,
      });
      setSuccess(res.data.message);
      setMode('password');
      setOtp('');
      setOtpSent(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 sm:p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-[#101D35]">Sign In to Sunny Taxi Services</h1>
          <p className="text-xs text-slate-500 mt-1">Manage upcoming rides, tickets &amp; saved passengers.</p>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 mt-5 p-1 rounded-lg bg-[#F8F7F3] border border-[#E9EAE7]">
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setError('');
              }}
              className={`h-9 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 ${
                mode === 'otp' ? 'bg-[#101D35] text-white' : 'text-slate-600'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setError('');
              }}
              className={`h-9 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 ${
                mode === 'password' ? 'bg-[#101D35] text-white' : 'text-slate-600'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" /> Password
            </button>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {devOtpNote && (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
              {devOtpNote}
            </div>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number</label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="flex-1 h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <button
                    type="button"
                    disabled={loading || phone.length !== 10}
                    onClick={() => handleSendOtp('login')}
                    className="px-4 h-11 rounded-lg bg-[#101D35] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {otpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
              </div>

              {otpSent && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Enter 6-Digit OTP</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm tracking-widest font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Your Name (for new users)</label>
                    <input
                      type="text"
                      value={nameForOtp}
                      onChange={(e) => setNameForOtp(e.target.value)}
                      placeholder="Full Name"
                      className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm"
                  >
                    {loading ? 'Verifying...' : 'Verify & Continue'}
                  </button>
                </>
              )}
            </form>
          )}

          {mode === 'password' && (
            <form onSubmit={handlePasswordLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number or Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or ankit@example.com"
                    className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setOtpSent(false);
                      setError('');
                    }}
                    className="text-xs text-[#E66A35] font-semibold hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Registered Mobile Number</label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="flex-1 h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => handleSendOtp('reset_password')}
                    className="px-4 h-11 rounded-lg bg-[#101D35] text-white text-xs font-semibold"
                  >
                    Send OTP
                  </button>
                </div>
              </div>
              {otpSent && (
                <>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Password (min 6 chars)"
                    className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                  />
                  <button type="submit" className="w-full h-11 rounded-lg bg-[#E66A35] text-white font-semibold text-sm">
                    Reset Password
                  </button>
                </>
              )}
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-[#E9EAE7] text-center text-xs text-slate-600">
            New to Sunny Taxi Services?{' '}
            <Link to="/register" className="font-semibold text-[#E66A35] hover:underline">
              Create Customer Account
            </Link>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/register', {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        password,
      });
      setSession(res.data.token, res.data.user);
      navigate('/my-account');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white border border-[#E9EAE7] rounded-xl p-6 sm:p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-[#101D35]">Create Customer Account</h1>
          <p className="text-xs text-slate-500 mt-1">Faster bookings, saved co-passengers, and instant ticket history.</p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number (10 digits) *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password (min 6 chars) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-[#F8F7F3] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#E66A35] hover:bg-[#CF5A27] text-white font-semibold text-sm"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E9EAE7] text-center text-xs text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#E66A35] hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
