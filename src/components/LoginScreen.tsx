/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, User, AlertCircle, Eye, EyeOff, Globe, ShieldCheck, Archive, FileSearch, Layers } from 'lucide-react';
import { Language } from '../types';
import Logo from './Logo';
import loginRobot from '../assets/login-robot.png';

interface LoginScreenProps {
  onLoginSuccess: (role: 'admin' | 'user', username: string) => void;
  lang: Language;
  onLangToggle: () => void;
}

export default function LoginScreen({ onLoginSuccess, lang, onLangToggle }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    setTimeout(() => {
      const u = username.trim();
      if (u === 'admin' && password === '123') {
        onLoginSuccess('admin', u);
      } else if (u === 'user' && password === '456') {
        onLoginSuccess('user', u);
      } else {
        if (lang === 'ar') {
          setError('اسم المستخدم أو كلمة المرور غير صحيحة');
        } else {
          setError('Incorrect username or password');
        }
      }
      setIsLoading(false);
    }, 600);
  };

  const features = [
    {
      icon: Archive,
      titleAr: 'أرشفة المشاريع الهندسية',
      titleEn: 'Engineering Project Archiving',
      descAr: 'تخزين منظم لجميع مستندات ومخططات المشاريع',
      descEn: 'Structured storage for all project documents and drawings',
    },
    {
      icon: FileSearch,
      titleAr: 'بحث ذكي بالذكاء الاصطناعي',
      titleEn: 'AI-Powered Search',
      descAr: 'استخراج المعلومات من الملفات الهندسية بدقة',
      descEn: 'Extract insights from engineering files with precision',
    },
    {
      icon: Layers,
      titleAr: 'تصنيف حسب الأقسام',
      titleEn: 'Department Classification',
      descAr: 'تنظيم المشاريع حسب التخصص الهندسي',
      descEn: 'Organize projects by engineering discipline',
    },
  ];

  return (
    <div
      className="min-h-screen w-full flex flex-col bg-brand-bg relative overflow-hidden"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      id="login_screen_container"
    >
      {/* Background accents */}
      <div className="absolute top-0 right-0 w-[520px] h-[520px] rounded-full bg-brand-primary/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[420px] h-[420px] rounded-full bg-brand-dark-green/5 blur-3xl pointer-events-none" />

      {/* Top bar */}
      <header className="relative z-20 w-full px-6 py-5 flex items-center justify-between" id="login_header">
        <div className="hidden md:flex items-center gap-2 text-[11px] font-bold text-brand-gray/45">
          <ShieldCheck className="w-4 h-4 text-brand-primary" />
          <span>
            {lang === 'ar'
              ? 'بوابة داخلية آمنة — للموظفين المعتمدين فقط'
              : 'Secure Internal Portal — Authorized Staff Only'}
          </span>
        </div>

        <button
          onClick={onLangToggle}
          className="ms-auto flex items-center gap-2 px-4 py-2 rounded-full border border-brand-gray/15 bg-white text-brand-gray hover:bg-brand-gray/5 text-xs font-bold shadow-sm transition-all duration-200 cursor-pointer"
          id="login_lang_toggle"
        >
          <Globe className="w-3.5 h-3.5 text-brand-primary" />
          <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
        </button>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 pb-8" id="login_main">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] rounded-3xl overflow-hidden shadow-2xl shadow-brand-primary/10 border border-brand-gray/10 bg-white"
          id="login_shell"
        >
          {/* Brand panel */}
          <div
            className="relative bg-gradient-to-br from-[#1f6b2f] via-brand-primary to-brand-dark-green text-white p-8 md:p-10 flex flex-col justify-between min-h-[280px] lg:min-h-[620px]"
            id="login_brand_panel"
          >
            <div className="absolute inset-0 pointer-events-none overflow-hidden" id="login_brand_visual">
              <img
                src={loginRobot}
                alt=""
                className="hidden lg:block absolute inset-x-0 bottom-0 w-full h-[78%] object-cover object-[center_12%] select-none rtl:-scale-x-100"
                style={{
                  maskImage: 'linear-gradient(to top, black 48%, rgba(0,0,0,0.7) 72%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to top, black 48%, rgba(0,0,0,0.7) 72%, transparent 100%)',
                }}
                id="login_robot_image"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-transparent via-[#1f6b2f]/15 to-[#1f6b2f]/70"
                id="login_robot_blend"
              />
            </div>

            <div className="relative z-10 space-y-8 lg:pb-28" id="login_brand_content">
              <Logo size="lg" lang={lang} variant="light" />

              <div className="space-y-3" id="login_brand_copy">
                <h1
                  className="text-2xl md:text-3xl font-black leading-tight"
                  style={{ fontFamily: 'var(--font-sans)' }}
                  id="login_portal_title"
                >
                  {lang === 'ar' ? 'محرك المشاريع المرجعية' : 'Projects Reference Engine'}
                </h1>
              </div>

              <ul className="hidden md:flex flex-col gap-4 pt-2" id="login_feature_list">
                {features.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <li key={feature.titleEn} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold leading-snug">
                          {lang === 'ar' ? feature.titleAr : feature.titleEn}
                        </p>
                        <p className="text-xs text-white/65 font-medium mt-0.5">
                          {lang === 'ar' ? feature.descAr : feature.descEn}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Login form panel */}
          <div className="p-8 md:p-10 flex flex-col justify-center bg-white" id="login_form_panel">
            <div className="mb-8 space-y-2" id="login_form_header">
              <h2
                className="text-xl md:text-2xl font-black text-brand-gray"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </h2>
              <p className="text-sm text-brand-gray/55 font-medium">
                {lang === 'ar'
                  ? 'أدخل بيانات حسابك للوصول إلى أرشيف المشاريع'
                  : 'Enter your credentials to access the project archive'}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5" id="login_form">
              <div id="login_username_field">
                <label className="block text-xs font-extrabold text-brand-gray/70 mb-2">
                  {lang === 'ar' ? 'اسم المستخدم' : 'Username'}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-0 ps-3.5 flex items-center text-brand-gray/35 pointer-events-none">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={lang === 'ar' ? 'أدخل اسم المستخدم' : 'Enter your username'}
                    className="w-full ps-11 pe-4 py-3 rounded-xl border border-brand-gray/15 focus:outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10 transition-all text-sm font-semibold text-brand-gray bg-brand-bg/30 hover:bg-white placeholder:text-brand-gray/40"
                    id="login_username_input"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div id="login_password_field">
                <label className="block text-xs font-extrabold text-brand-gray/70 mb-2">
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 start-0 ps-3.5 flex items-center text-brand-gray/35 pointer-events-none">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={lang === 'ar' ? 'أدخل كلمة المرور' : 'Enter your password'}
                    className="w-full ps-11 pe-12 py-3 rounded-xl border border-brand-gray/15 focus:outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/10 transition-all text-sm font-semibold text-brand-gray bg-brand-bg/30 hover:bg-white placeholder:text-brand-gray/40"
                    id="login_password_input"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 end-0 pe-3.5 flex items-center text-brand-gray/40 hover:text-brand-gray/70 transition-colors cursor-pointer"
                    id="login_password_toggle_visibility"
                    aria-label={lang === 'ar' ? 'إظهار كلمة المرور' : 'Toggle password visibility'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-100 text-red-700 text-xs leading-relaxed font-semibold"
                  id="login_error_alert"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl font-extrabold text-sm text-white bg-brand-primary hover:bg-brand-dark-green disabled:bg-brand-primary/60 transition-all duration-300 shadow-lg shadow-brand-primary/20 hover:shadow-brand-primary/30 cursor-pointer"
                id="login_submit_btn"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{lang === 'ar' ? 'جاري التحقق...' : 'Verifying...'}</span>
                  </div>
                ) : (
                  <span>{lang === 'ar' ? 'تسجيل الدخول إلى الأرشيف' : 'Sign In to Archive'}</span>
                )}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-brand-gray/8 flex items-start gap-2.5" id="login_security_note">
              <ShieldCheck className="w-4 h-4 text-brand-primary shrink-0 mt-0.5" />
              <p className="text-[11px] text-brand-gray/45 font-semibold leading-relaxed">
                {lang === 'ar'
                  ? 'هذه بوابة داخلية مشفرة. يُمنع مشاركة بيانات الدخول. '
                  : 'This is an encrypted internal portal. Do not share login credentials.'}
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Mobile footer */}
      <footer className="relative z-10 w-full text-center px-4 pb-6 text-[10px] text-brand-gray/40 font-semibold lg:hidden" id="login_footer">
        {lang === 'ar'
          ? '© ٢٠٢٦ شركة مستقبل للاستشارات الهندسية والبيئية. جميع الحقوق محفوظة.'
          : '© 2026 MOSTAQBAL Engineering and Environmental Consultants. All rights reserved.'}
      </footer>
    </div>
  );
}
