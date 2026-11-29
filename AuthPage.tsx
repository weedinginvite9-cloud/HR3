import React, { useState } from 'react';
import { Building2, Globe, Lock, Mail } from 'lucide-react';
import { supabase } from './supabase';
import { useAuth } from './AuthContext';

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export function AuthPage() {
  const { session, profile, t, locale, setLocale, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [signupType, setSignupType] = useState<'employee' | 'company'>('employee');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    if (mode === 'signup' && signupType === 'company' && (!fullName.trim() || !companyName.trim() || !companyCode.trim())) {
      setError(locale === 'ar' ? 'اكمل الاسم واسم الشركة ورمز الشركة.' : 'Fill in your name, company name, and company code.');
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError(locale === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setSubmitting(true);

    try {
      if (mode === 'signup') {
        const isCompanySignup = signupType === 'company';
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
            data: isCompanySignup
              ? { signup_mode: 'company', full_name: fullName.trim(), company_name: companyName.trim(), company_code: companyCode.trim().toUpperCase(), locale }
              : { signup_mode: 'employee', locale },
          },
        });
        if (signUpError) throw signUpError;
        setSuccessMessage(
          data.session
            ? (isCompanySignup ? (locale === 'ar' ? 'تم إنشاء الحساب. جارٍ تجهيز الشركة.' : 'Account created. Setting up your company.') : (locale === 'ar' ? 'تم إنشاء الحساب. جارٍ ربطه بدعوة الموظف.' : 'Account created. Linking your employee invitation.'))
            : (locale === 'ar' ? 'تم إنشاء الحساب. افتح رسالة التأكيد في بريدك، وسيتم تحويلك للموقع لإكمال تسجيل الشركة.' : 'Account created. Open the confirmation email to return to the site and finish company registration.')
        );
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
      }
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          locale === 'ar' ? 'فشل تسجيل الدخول' : 'Sign in failed'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (session && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8 space-y-4 text-center">
          <h1 className="text-lg font-bold text-slate-800">
            {locale === 'ar' ? 'الحساب غير مفعّل بعد' : 'Account Not Provisioned'}
          </h1>
          <p className="text-sm text-slate-600">
            {locale === 'ar'
              ? 'هذا الحساب مسجل لكنه غير مرتبط بدعوة معتمدة من الموارد البشرية.'
              : 'This account is authenticated but has no active HR invitation.'}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold text-sm"
          >
            {t.auth.signOut}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-xl">
            <Building2 className="w-6 h-6" />
            <span>{t.appTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            <Globe className="w-4 h-4" />
            {locale === 'ar' ? 'EN' : 'عربي'}
          </button>
        </div>

        <h1 className="text-lg font-bold text-slate-800 mb-4">{mode === 'login' ? t.auth.login : (locale === 'ar' ? (signupType === 'company' ? 'تسجيل شركة جديدة' : 'إنشاء حساب') : (signupType === 'company' ? 'Register company' : 'Create account'))}</h1>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {t.auth.password}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          {mode === 'signup' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setSignupType('employee')} className={`py-2 rounded-lg border text-sm font-medium ${signupType === 'employee' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>{locale === 'ar' ? 'حساب موظف' : 'Employee account'}</button>
                <button type="button" onClick={() => setSignupType('company')} className={`py-2 rounded-lg border text-sm font-medium ${signupType === 'company' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>{locale === 'ar' ? 'تسجيل شركة' : 'Register company'}</button>
              </div>
              {signupType === 'company' && (
                <div className="space-y-3">
                  <div><label className="block text-sm font-medium text-slate-700 mb-1">{locale === 'ar' ? 'اسم المسؤول' : 'Admin full name'}</label><input required value={fullName} onChange={e => setFullName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" /></div>
                  <div><label className="block text-sm font-medium text-slate-700 mb-1">{locale === 'ar' ? 'اسم الشركة' : 'Company name'}</label><input required value={companyName} onChange={e => setCompanyName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" /></div>
                  <div><label className="block text-sm font-medium text-slate-700 mb-1">{locale === 'ar' ? 'رمز الشركة (اختياري داخليًا، مطلوب للتسجيل)' : 'Company code'}</label><input required minLength={2} value={companyCode} onChange={e => setCompanyCode(e.target.value.toUpperCase())} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm uppercase" /></div>
                </div>
              )}
              <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {locale === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-none text-sm"
                />
              </div>
            </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition disabled:opacity-50"
          >
            {submitting ? t.common.loading : mode === 'login' ? t.auth.login : (locale === 'ar' ? 'إنشاء الحساب' : 'Create account')}
          </button>
          <p className="text-center text-sm text-slate-600">
            {mode === 'login'
              ? (locale === 'ar' ? 'موظف جديد؟' : 'New employee?')
              : (locale === 'ar' ? 'لديك حساب بالفعل؟' : 'Already have an account?')}
            {' '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setError(null);
                setSuccessMessage(null);
              }}
              className="font-semibold text-indigo-700 hover:underline"
            >
              {mode === 'login' ? (locale === 'ar' ? 'إنشاء حساب' : 'Sign up') : (locale === 'ar' ? 'تسجيل الدخول' : 'Sign in')}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
