'use client';

import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useLocale, Locale } from '../i18n/LocaleProvider';
import ThemeToggle from './ThemeToggle';
import { User as UserIcon, BarChart3, Shield, GraduationCap, Trophy, Zap } from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';
import { ROUTES, API_ROUTES, ROLES } from '../../lib/constants';
import { useAlgorithmStore } from '../store/useAlgorithmStore';
import { useGlobalAnalytics } from '../hooks/useGlobalAnalytics';

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();

  const isAuthLoading = status === 'loading';
  const isAuthenticated = !!session;
  const user = session?.user as
    | {
        firstName?: string;
        lastName?: string;
        imageUrl?: string;
        image?: string | null;
        role?: string;
      }
    | undefined;
  const isAdmin = user?.role === ROLES.ADMIN;
  const isAdminOrEditor = isAdmin || user?.role === ROLES.EDITOR;
  const firstName = user?.firstName || '';
  const lastName = user?.lastName || '';
  const avatarUrl = user?.imageUrl || user?.image || null;

  const getInitials = () => {
    if (firstName && lastName) return (firstName[0] + lastName[0]).toUpperCase();
    if (firstName) return firstName[0].toUpperCase();
    if (lastName) return lastName[0].toUpperCase();
    return '';
  };
  const initials = getInitials();

  const [menuOpen, setMenuOpen] = useState(false);
  const { locale, setLocale, t } = useLocale();
  const { trackGlobalEvent } = useGlobalAnalytics();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const { clearStore } = useAlgorithmStore();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  // Close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target as Node)
      ) {
        setProfileDropdownOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setLangDropdownOpen(false);
        setProfileDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const languages: { code: Locale; label: string; flag: string }[] = [
    { code: 'en', label: 'EN', flag: '/flags/gb.png' },
    { code: 'hu', label: 'HU', flag: '/flags/hu.png' },
    { code: 'ro', label: 'RO', flag: '/flags/ro.png' },
  ];

  const currentLang = languages.find((l) => l.code === locale) || languages[0];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[var(--header-height)] bg-[#269984]">
      <div className="max-w-[1400px] mx-auto h-full flex items-center justify-between px-6 lg:px-12">
        {/* Hidden preloader for all flags to ensure they are ready when dropdown opens */}
        <div className="hidden" aria-hidden="true">
          {languages.map((lang) => (
            <Image
              key={`preload-${lang.code}`}
              src={lang.flag}
              alt=""
              width={20}
              height={15}
              priority
            />
          ))}
        </div>
        {/* Logo */}
        <Link href={ROUTES.HOME} className="flex-shrink-0">
          <Image
            src="/assets/logowhite.svg"
            alt="AlgoRythmics Logo - Dance to Code"
            width={294}
            height={57}
            priority
            sizes="(max-width: 768px) 150px, 200px"
            style={{
              height: 'clamp(40px, 4vw, 48px)',
              width: 'auto',
            }}
          />
        </Link>

        {/* Desktop Nav — centre links */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-8">
          {isAuthenticated ? (
            <>
              <NavLink href={ROUTES.HOME} label={t('nav.home')} active={pathname === ROUTES.HOME} />
              <NavLink
                href={ROUTES.ALGORITHMS}
                label={t('nav.algorithms')}
                active={pathname?.startsWith(ROUTES.ALGORITHMS) ?? false}
                prefetch={true}
              />
              <NavLink
                href={ROUTES.COURSES}
                label={t('nav.courses')}
                active={pathname?.startsWith(ROUTES.COURSES) ?? false}
                prefetch={true}
              />
              <NavLink
                href={ROUTES.COOP}
                label={t('nav.coop')}
                active={pathname?.startsWith(ROUTES.COOP) ?? false}
                prefetch={true}
              />
            </>
          ) : (
            <NavLink
              href={ROUTES.ALGORITHMS}
              label={t('nav.algorithms')}
              active={pathname?.startsWith(ROUTES.ALGORITHMS) ?? false}
              prefetch={true}
            />
          )}
        </nav>

        {/* Right actions (Desktop) */}
        <div className="hidden md:flex items-center gap-4 lg:gap-6">
          {!isAuthLoading && !isAuthenticated && (
            <>
              <button
                onClick={() => router.push(ROUTES.REGISTER)}
                className="font-montserrat text-white hover:text-white/80 transition-colors text-sm lg:text-base"
              >
                {t('nav.register')}
              </button>
              <button
                onClick={() => router.push(ROUTES.LOGIN)}
                className="font-montserrat text-white hover:text-white/80 transition-colors text-sm lg:text-base"
              >
                {t('nav.login')}
              </button>
            </>
          )}
          <ThemeToggle />

          {/* Language Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setLangDropdownOpen(!langDropdownOpen)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity p-2"
              aria-label={t('nav.language')}
              aria-expanded={langDropdownOpen}
              aria-haspopup="menu"
            >
              <Image
                src={currentLang.flag}
                alt={`${currentLang.label} flag`}
                width={20}
                height={15}
                priority
                className="rounded-sm"
                style={{ width: '20px', height: '15px', objectFit: 'cover' }}
              />
              <span className="font-montserrat text-white text-sm lg:text-base uppercase">
                {currentLang.code}
              </span>
              <Image
                src="/assets/path_1568.svg"
                alt=""
                width={10}
                height={10}
                style={{
                  width: 'auto',
                  height: 'auto',
                  filter: 'brightness(0) invert(1)',
                  transform: langDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s',
                }}
              />
            </button>

            {/* Language Selection Menu */}
            {langDropdownOpen && (
              <div
                className="absolute top-full right-0 mt-2 w-32 bg-white dark:bg-[#161616] rounded-lg shadow-xl overflow-hidden py-1 border border-gray-100 dark:border-white/10"
                role="menu"
              >
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    role="menuitem"
                    onClick={() => {
                      const oldLocale = locale;
                      setLocale(lang.code);
                      setLangDropdownOpen(false);
                      trackGlobalEvent('language_switched', { from: oldLocale, to: lang.code });
                      router.refresh();
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${
                      locale === lang.code
                        ? 'bg-gray-50 dark:bg-white/10 font-bold text-[var(--brand-teal)]'
                        : 'text-gray-700 dark:text-gray-200'
                    }`}
                  >
                    <Image
                      src={lang.flag}
                      alt={`${lang.label} flag`}
                      width={20}
                      height={15}
                      className="rounded-sm"
                      style={{ width: '20px', height: '15px', objectFit: 'cover' }}
                    />
                    <span className="font-montserrat text-sm uppercase">{lang.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Profile Dropdown (Far Right) */}
          {isAuthLoading && (
            <div className="w-10 h-10 rounded-full bg-white/15 animate-pulse" aria-hidden="true" />
          )}
          {isAuthenticated && (
            <div className="relative" ref={profileDropdownRef}>
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                aria-label={t('nav.profile')}
                aria-expanded={profileDropdownOpen}
                aria-haspopup="menu"
                className="flex items-center justify-center w-10 h-10 rounded-full border-2 border-white/20 hover:border-white/50 transition-colors overflow-hidden bg-white/10"
              >
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt="Profile"
                    width={40}
                    height={40}
                    className="w-full h-full object-cover"
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : initials ? (
                  <span className="text-white text-sm font-bold uppercase">{initials}</span>
                ) : (
                  <UserIcon className="w-6 h-6 text-white/70" />
                )}
              </button>

              {profileDropdownOpen && (
                <div className="absolute top-full right-0 mt-2 w-52 bg-white dark:bg-[#161616] rounded-xl shadow-2xl overflow-hidden py-2 border border-blue-50/50 dark:border-white/10 transform origin-top-right transition-all animate-in fade-in zoom-in duration-200">
                  <Link
                    href={ROUTES.PROFILE}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-blue-50/50 dark:hover:bg-white/5 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-teal-500/15 flex items-center justify-center group-hover:bg-blue-100 dark:group-hover:bg-teal-500/25 transition-colors">
                      <UserIcon className="w-4 h-4 text-[#269984]" />
                    </div>
                    <span className="font-montserrat text-sm font-semibold">
                      {t('nav.profile')}
                    </span>
                  </Link>

                  <Link
                    href={ROUTES.LEADERBOARD}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-amber-50/60 dark:hover:bg-white/5 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center group-hover:bg-amber-100 dark:group-hover:bg-amber-500/25 transition-colors">
                      <Trophy className="w-4 h-4 text-amber-500" />
                    </div>
                    <span className="font-montserrat text-sm font-semibold group-hover:text-amber-700 dark:group-hover:text-amber-400">
                      {t('nav.leaderboard')}
                    </span>
                  </Link>

                  {isAdminOrEditor && (
                    <>
                      <Link
                        href={ROUTES.STUDIO}
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-emerald-50/60 dark:hover:bg-white/5 transition-colors group"
                      >
                        <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center group-hover:bg-emerald-100 dark:group-hover:bg-emerald-500/25 transition-colors">
                          <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="font-montserrat text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                          {locale === 'en'
                            ? 'Teacher Studio'
                            : locale === 'ro'
                              ? 'Studioul Profesorului'
                              : 'Tanári Stúdió'}
                        </span>
                      </Link>

                      <Link
                        href={ROUTES.ADMIN_STATISTICS}
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-teal-50/60 dark:hover:bg-white/5 transition-colors group"
                      >
                        <div className="w-8 h-8 rounded-full bg-teal-50 dark:bg-teal-500/15 flex items-center justify-center group-hover:bg-teal-100 dark:group-hover:bg-teal-500/25 transition-colors">
                          <BarChart3 className="w-4 h-4 text-[#269984]" />
                        </div>
                        <span className="font-montserrat text-sm font-semibold text-[#269984]">
                          {isAdmin
                            ? locale === 'en'
                              ? 'System Statistics'
                              : locale === 'ro'
                                ? 'Statistici Sistem'
                                : 'Rendszer Statisztikák'
                            : locale === 'en'
                              ? 'My Statistics'
                              : locale === 'ro'
                                ? 'Statisticile Mele'
                                : 'Saját Statisztikák'}
                        </span>
                      </Link>

                      {isAdmin && (
                        <Link
                          href={ROUTES.ALGORITHM_STATISTICS}
                          onClick={() => setProfileDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-purple-50/60 dark:hover:bg-white/5 transition-colors group"
                        >
                          <div className="w-8 h-8 rounded-full bg-purple-50 dark:bg-purple-500/15 flex items-center justify-center group-hover:bg-purple-100 dark:group-hover:bg-purple-500/25 transition-colors">
                            <Zap className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          </div>
                          <span className="font-montserrat text-sm font-semibold text-purple-600 dark:text-purple-400">
                            {locale === 'en'
                              ? 'Algorithm Statistics'
                              : locale === 'ro'
                                ? 'Statistici Algoritmi'
                                : 'Algoritmus Statisztikák'}
                          </span>
                        </Link>
                      )}

                      {isAdmin && (
                        <Link
                          href="/api/auth/sso?redirect=/admin"
                          prefetch={false}
                          onClick={() => setProfileDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-gray-700 dark:text-gray-200 hover:bg-purple-50/60 dark:hover:bg-white/5 transition-colors group"
                        >
                          <div className="w-8 h-8 rounded-full bg-purple-50 dark:bg-purple-500/15 flex items-center justify-center group-hover:bg-purple-100 dark:group-hover:bg-purple-500/25 transition-colors">
                            <Shield className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          </div>
                          <span className="font-montserrat text-sm font-semibold text-purple-600 dark:text-purple-400">
                            Admin Panel
                          </span>
                        </Link>
                      )}
                    </>
                  )}

                  <div className="h-px bg-gray-100 dark:bg-white/10 my-1 mx-4" />
                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      clearStore(); // Clear storage on logout
                      await axios.post(API_ROUTES.AUTH.LOGOUT).catch(() => {});
                      try {
                        await signOut({ redirect: false });
                      } catch {
                        // ignore redirect/html JSON parsing errors
                      }
                      window.location.href = ROUTES.LOGIN;
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-500/15 flex items-center justify-center group-hover:bg-red-100 dark:group-hover:bg-red-500/25 transition-colors">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                        />
                      </svg>
                    </div>
                    <span className="font-montserrat text-sm font-bold uppercase tracking-wider">
                      {t('nav.logout')}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label={t('nav.menu') || 'Toggle navigation menu'}
          aria-expanded={menuOpen}
          className="md:hidden flex flex-col gap-1.5 p-2"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span
            className={`block w-6 h-0.5 bg-white transition-transform ${menuOpen ? 'rotate-45 translate-y-2' : ''}`}
          />
          <span
            className={`block w-6 h-0.5 bg-white transition-opacity ${menuOpen ? 'opacity-0' : ''}`}
          />
          <span
            className={`block w-6 h-0.5 bg-white transition-transform ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`}
          />
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden absolute top-[var(--header-height)] left-0 right-0 max-h-[calc(100vh-var(--header-height))] overflow-y-auto bg-[#269984] shadow-2xl border-t border-white/10 animate-in slide-in-from-top-2 duration-300">
          <nav className="flex flex-col p-8 gap-6">
            {isAuthenticated ? (
              <div className="flex flex-col gap-5">
                <Link
                  href={ROUTES.HOME}
                  className={`font-montserrat text-xl ${pathname === ROUTES.HOME ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.home')}
                </Link>
                <Link
                  href={ROUTES.ALGORITHMS}
                  className={`font-montserrat text-xl ${pathname?.startsWith(ROUTES.ALGORITHMS) ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.algorithms')}
                </Link>
                <Link
                  href={ROUTES.COURSES}
                  className={`font-montserrat text-xl ${pathname?.startsWith(ROUTES.COURSES) ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.courses')}
                </Link>
                <Link
                  href={ROUTES.COOP}
                  className={`font-montserrat text-xl ${pathname?.startsWith(ROUTES.COOP) ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.coop')}
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                <Link
                  href={ROUTES.ALGORITHMS}
                  className={`font-montserrat text-xl ${pathname?.startsWith(ROUTES.ALGORITHMS) ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.algorithms')}
                </Link>
              </div>
            )}

            <Link
              href="/contact"
              className={`font-montserrat text-xl ${pathname === '/contact' ? 'text-white font-bold' : 'text-white/80 transition-colors'}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.contact')}
            </Link>

            <div className="pt-6 border-t border-white/10 mt-2">
              <p className="text-white/50 text-[10px] uppercase tracking-widest font-montserrat font-bold mb-4">
                {t('nav.language')}
              </p>
              <div className="flex flex-wrap gap-3">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      const oldLocale = locale;
                      setLocale(lang.code);
                      setMenuOpen(false);
                      trackGlobalEvent('language_switched', {
                        from: oldLocale,
                        to: lang.code,
                        platform: 'mobile',
                      });
                      router.refresh();
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all active:scale-95 ${
                      locale === lang.code
                        ? 'bg-white text-[#269984] shadow-lg'
                        : 'bg-white/10 text-white border border-white/10'
                    }`}
                  >
                    <Image
                      src={lang.flag}
                      alt={lang.code}
                      width={18}
                      height={12}
                      className="rounded-[1px]"
                      style={{ width: '18px', height: '12px', objectFit: 'cover' }}
                    />
                    <span className="font-montserrat text-sm uppercase font-bold">{lang.code}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 mt-2 flex items-center justify-between w-full text-left transition-all outline-none">
              <div className="flex items-center gap-3 text-white">
                <ThemeToggle />
                <span className="font-montserrat text-sm font-medium">{t('nav.switch_theme')}</span>
              </div>
            </div>

            {isAuthLoading ? (
              <div className="mt-4 pt-6 border-t border-white/10" aria-hidden="true">
                <div className="h-11 w-full rounded-xl bg-white/15 animate-pulse" />
              </div>
            ) : !isAuthenticated ? (
              <div className="grid grid-cols-2 gap-4 mt-4 pt-6 border-t border-white/10">
                <Link
                  href={ROUTES.REGISTER}
                  className="font-montserrat bg-white text-[#269984] py-3 rounded-xl text-center font-bold text-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.register')}
                </Link>
                <Link
                  href={ROUTES.LOGIN}
                  className="font-montserrat border border-white/30 text-white py-3 rounded-xl text-center font-bold text-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.login')}
                </Link>
              </div>
            ) : (
              <div className="mt-4 pt-6 border-t border-white/10 flex flex-col gap-4">
                <Link
                  href={ROUTES.PROFILE}
                  className="flex items-center gap-4 font-montserrat text-white"
                  onClick={() => setMenuOpen(false)}
                >
                  <div className="w-10 h-10 rounded-full border-2 border-white/20 overflow-hidden bg-white/10 flex items-center justify-center">
                    {avatarUrl ? (
                      <Image
                        src={avatarUrl}
                        alt="Profile"
                        width={40}
                        height={40}
                        className="w-full h-full object-cover"
                        style={{ width: '100%', height: '100%' }}
                      />
                    ) : initials ? (
                      <span className="text-white text-xs font-bold uppercase">{initials}</span>
                    ) : (
                      <UserIcon className="w-6 h-6 text-white/70" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold">
                      {firstName} {lastName}
                    </p>
                    <p className="text-[10px] text-white/60 uppercase tracking-widest">
                      {t('nav.profile')}
                    </p>
                  </div>
                </Link>

                <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                  <Link
                    href={ROUTES.LEADERBOARD}
                    className="flex items-center gap-3 font-montserrat text-amber-100 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors text-sm font-bold"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Trophy className="w-4 h-4 text-amber-300" />
                    <span>{t('nav.leaderboard')}</span>
                  </Link>

                  {isAdminOrEditor && (
                    <>
                      <Link
                        href={ROUTES.STUDIO}
                        className="flex items-center gap-3 font-montserrat text-emerald-100 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors text-sm font-bold"
                        onClick={() => setMenuOpen(false)}
                      >
                        <GraduationCap className="w-4 h-4 text-emerald-300" />
                        <span>{t('nav.teacher_studio') || 'Tanári Stúdió'}</span>
                      </Link>
                      <Link
                        href={ROUTES.ADMIN_STATISTICS}
                        className="flex items-center gap-3 font-montserrat text-teal-100 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors text-sm font-bold"
                        onClick={() => setMenuOpen(false)}
                      >
                        <BarChart3 className="w-4 h-4 text-teal-200" />
                        <span>
                          {isAdmin
                            ? t('admin.pedagogy_statistics') || 'Rendszer Statisztikák'
                            : locale === 'en'
                              ? 'My Statistics'
                              : locale === 'ro'
                                ? 'Statisticile mele'
                                : 'Saját Statisztikák'}
                        </span>
                      </Link>
                      {isAdmin && (
                        <Link
                          href={ROUTES.ALGORITHM_STATISTICS}
                          className="flex items-center gap-3 font-montserrat text-purple-100 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors text-sm font-bold"
                          onClick={() => setMenuOpen(false)}
                        >
                          <Zap className="w-4 h-4 text-purple-200" />
                          <span>
                            {locale === 'en'
                              ? 'Algorithm Statistics (Admin)'
                              : locale === 'ro'
                                ? 'Statistici Algoritmi (Admin)'
                                : 'Algoritmus Statisztikák (Admin)'}
                          </span>
                        </Link>
                      )}
                      {isAdmin && (
                        <Link
                          href="/api/auth/sso?redirect=/admin"
                          prefetch={false}
                          className="flex items-center gap-3 font-montserrat text-purple-100 bg-white/10 hover:bg-white/20 p-2.5 rounded-xl transition-colors text-sm font-bold"
                          onClick={() => setMenuOpen(false)}
                        >
                          <Shield className="w-4 h-4 text-purple-200" />
                          <span>{t('nav.admin') || 'Payload Admin Panel'}</span>
                        </Link>
                      )}
                    </>
                  )}
                </div>

                <button
                  onClick={async () => {
                    setMenuOpen(false);
                    clearStore();
                    await axios.post(API_ROUTES.AUTH.LOGOUT).catch(() => {});
                    try {
                      await signOut({ redirect: false });
                    } catch {
                      // ignore redirect/html JSON parsing errors
                    }
                    window.location.href = ROUTES.LOGIN;
                  }}
                  className="w-full font-montserrat bg-red-500/20 text-red-50 py-3 rounded-xl text-center font-bold text-sm border border-red-500/20"
                >
                  {t('nav.logout')}
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function NavLink({
  href,
  label,
  active,
  prefetch,
}: {
  href: string;
  label: string;
  active: boolean;
  prefetch?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={`font-montserrat transition-colors text-sm lg:text-[17px] ${
        active ? 'text-white font-bold' : 'text-white/90 hover:text-white'
      }`}
    >
      {label}
    </Link>
  );
}
