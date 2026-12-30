'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Armchair,
  BookOpen,
  Brush,
  FolderKanban,
  Gamepad2,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  ScanLine,
  Settings,
  Shapes,
  Shirt,
  Sparkles,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { FIELD_DEFINITIONS, FIELD_MAP } from '@/lib/fieldPresets';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchUserProjects } from '@/lib/supabase/storage';
import type { CreativeField, ProjectRecord } from '@/types/studio';
import { OnboardingFlow } from './OnboardingFlow';
import { PwaInstallButton } from './PwaInstallButton';
import { ArtistMascot, VektraLogoMark } from './VektraLogo';

interface UserInfo {
  id: string;
  email?: string;
  name?: string;
}

type AppTab = 'beranda' | 'karya' | 'pengaturan' | 'akun';

const FIELD_TILE_STYLES: Record<
  CreativeField,
  { bg: string; cardBg: string; label: string; icon: React.ReactNode }
> = {
  graphic: {
    bg: '#CFE2FF',
    cardBg: '#93C5FD',
    label: 'Grafis',
    icon: <Shapes className="h-6 w-6 text-[#141619]" />,
  },
  illustrator: {
    bg: '#E9D5FF',
    cardBg: '#C4B5FD',
    label: 'Ilustrasi',
    icon: <Brush className="h-6 w-6 text-[#141619]" />,
  },
  comic: {
    bg: '#FDE68A',
    cardBg: '#FCD34D',
    label: 'Komik',
    icon: <MessageSquare className="h-6 w-6 text-[#141619]" />,
  },
  architect: {
    bg: '#C6F6D5',
    cardBg: '#86EFAC',
    label: 'Arsitek',
    icon: <Home className="h-6 w-6 text-[#141619]" />,
  },
  interior: {
    bg: '#FED7AA',
    cardBg: '#FDBA74',
    label: 'Interior',
    icon: <Armchair className="h-6 w-6 text-[#141619]" />,
  },
  game_asset: {
    bg: '#BAE6FD',
    cardBg: '#99F6E4',
    label: 'Game',
    icon: <Gamepad2 className="h-6 w-6 text-[#141619]" />,
  },
  fashion: {
    bg: '#FBCFE8',
    cardBg: '#F9A8D4',
    label: 'Fashion',
    icon: <Shirt className="h-6 w-6 text-[#141619]" />,
  },
};

export function DashboardClient() {
  const router = useRouter();

  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('beranda');
  const [showFieldPicker, setShowFieldPicker] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [aiAutoLine, setAiAutoLine] = useState(true);

  const [user, setUser] = useState<UserInfo | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [supabaseReady] = useState(() => isSupabaseConfigured());

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const splashTimer = setTimeout(() => setShowSplash(false), 1050);

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    const seen = window.localStorage.getItem('vektra_onboarded');
    if (!seen && !isStandalone) {
      setShowOnboarding(true);
    } else if (isStandalone && !seen) {
      window.localStorage.setItem('vektra_onboarded', '1');
    }

    const savedDark = window.localStorage.getItem('vektra_dark_mode') === '1';
    setDarkMode(savedDark);
    document.documentElement.classList.toggle('dark', savedDark);

    const savedAiLine = window.localStorage.getItem('vektra_ai_line');
    if (savedAiLine !== null) {
      setAiAutoLine(savedAiLine === '1');
    }

    return () => clearTimeout(splashTimer);
  }, []);

  useEffect(() => {
    if (!supabaseReady) {
      setLoading(false);
      return;
    }

    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          name:
            data.user.user_metadata?.full_name ||
            data.user.email?.split('@')[0] ||
            'Seniman',
        });
        const list = await fetchUserProjects(data.user.id);
        setProjects(list);
      }
      setLoading(false);
    });
  }, [supabaseReady]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    window.localStorage.setItem('vektra_dark_mode', next ? '1' : '0');
    document.documentElement.classList.toggle('dark', next);
  };

  const toggleAiLine = () => {
    const next = !aiAutoLine;
    setAiAutoLine(next);
    window.localStorage.setItem('vektra_ai_line', next ? '1' : '0');
  };

  const finishOnboarding = () => {
    window.localStorage.setItem('vektra_onboarded', '1');
    setShowOnboarding(false);
  };

  const handleGoogleLogin = async () => {
    if (!supabaseReady) return;
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    });
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseReady) {
      setAuthError('Supabase belum dikonfigurasi di .env.local');
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    const supabase = createClient();

    if (authMode === 'login') {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setAuthError(error.message);
      } else if (data.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          name: data.user.email?.split('@')[0] || 'Seniman',
        });
        const list = await fetchUserProjects(data.user.id);
        setProjects(list);
        setActiveTab('beranda');
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) {
        setAuthError(error.message);
      } else {
        setAuthError('Akun dibuat! Cek email Anda untuk verifikasi lalu masuk.');
      }
    }
    setAuthLoading(false);
  };

  const handleLogout = async () => {
    if (!supabaseReady) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProjects([]);
  };

  const handleDeleteProject = async (id: string) => {
    if (!supabaseReady) return;
    const supabase = createClient();
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (!error) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const openFieldInStudio = (field: CreativeField) => {
    const def = FIELD_MAP[field];
    const id = crypto.randomUUID();
    const params = new URLSearchParams({
      id,
      field,
      title: `Karya ${def.shortLabel}`,
    });
    setShowFieldPicker(false);
    router.push(`/studio?${params.toString()}`);
  };

  if (showSplash) {
    return (
      <div className="animate-splash-out fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#090D16] text-white">
        <div className="animate-pop-in flex flex-col items-center gap-3">
          <VektraLogoMark className="h-24 w-24 shadow-2xl" />
          <div className="text-center">
            <div className="text-2xl font-black tracking-[0.18em]">VEKTRA</div>
            <div className="text-xs font-medium text-sky-300">
              AI Creative Studio
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (showOnboarding) {
    return <OnboardingFlow onFinish={finishOnboarding} />;
  }

  if (showFieldPicker) {
    const firstSix = FIELD_DEFINITIONS.slice(0, 6);
    const fashionField = FIELD_DEFINITIONS[6];

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#4F46E5] px-5 py-8 text-[#141619]">
        <div className="w-full max-w-md space-y-5">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-3xl leading-tight font-black tracking-tight text-white">
              Mau pilih
              <br />
              bagian mana?
            </h1>
            <button
              type="button"
              onClick={() => setShowFieldPicker(false)}
              aria-label="Tutup pilih bidang"
              className="rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="vektra-card-lg animate-pop-in rounded-[28px] bg-[#CFFAFE] p-4">
            <div className="grid grid-cols-2 gap-3.5">
              {firstSix.map((field) => {
                const style = FIELD_TILE_STYLES[field.id];
                return (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => openFieldInStudio(field.id)}
                    style={{ backgroundColor: style.cardBg }}
                    className="vektra-card flex flex-col items-center justify-center gap-2.5 rounded-2xl py-5 text-center"
                  >
                    {style.icon}
                    <span className="text-sm font-extrabold text-[#141619]">
                      {field.id === 'game_asset' ? 'Aset game' : style.label}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => openFieldInStudio(fashionField.id)}
                style={{ backgroundColor: FIELD_TILE_STYLES.fashion.cardBg }}
                className="vektra-card col-span-2 flex items-center justify-center gap-3 rounded-2xl py-5"
              >
                {FIELD_TILE_STYLES.fashion.icon}
                <span className="text-sm font-extrabold text-[#141619]">
                  Fashion
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--background)] pb-24 text-[var(--foreground)]">
      {activeTab === 'akun' && !user ? (
        <div className="flex h-[calc(100dvh-4.5rem)] flex-col items-center justify-center overflow-y-auto bg-[#FCD34D] px-5 py-3">
          <div className="w-full max-w-sm">
            <div className="animate-float-slow relative z-10 -mb-4 flex justify-center">
              <ArtistMascot className="h-24 w-32 sm:h-32 sm:w-40" />
            </div>

            <div className="vektra-card-lg animate-pop-in relative z-20 rounded-[26px] bg-[#FAF7F0] p-5 text-[#141619]">
              <h1 className="mb-3.5 text-center text-xl font-black tracking-tight sm:text-2xl">
                Halo, seniman!
              </h1>

              <form onSubmit={handleEmailAuth} className="space-y-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#141619] bg-white px-3 py-2 text-sm text-[#141619] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Kata sandi
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Kata sandi kamu"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#141619] bg-white px-3 py-2 text-sm text-[#141619] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="vektra-card w-full rounded-2xl bg-[#1D4ED8] py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
                >
                  {authLoading
                    ? 'Memproses...'
                    : authMode === 'login'
                    ? 'Masuk'
                    : 'Daftar Akun'}
                </button>
              </form>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={!supabaseReady}
                className="vektra-card mt-2.5 w-full rounded-2xl bg-white py-2.5 text-sm font-extrabold text-[#141619] disabled:opacity-50"
              >
                Lanjut dengan Google
              </button>

              <p className="mt-3.5 text-center text-xs font-semibold text-slate-600">
                {authMode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((m) => (m === 'login' ? 'register' : 'login'));
                    setAuthError('');
                  }}
                  className="font-extrabold text-[#1D4ED8] hover:underline"
                >
                  {authMode === 'login' ? 'Daftar' : 'Masuk'}
                </button>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="animate-pop-in mx-auto max-w-3xl space-y-5 overflow-x-hidden px-4 pt-5">
          <header className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <VektraLogoMark className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
              <h1 className="truncate text-lg font-black tracking-tight sm:text-2xl">
                {activeTab === 'beranda'
                  ? 'Mau gambar apa?'
                  : activeTab === 'karya'
                  ? 'Galeri Karya'
                  : activeTab === 'pengaturan'
                  ? 'Pengaturan'
                  : 'Akun Kreator'}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <PwaInstallButton />
              <button
                type="button"
                onClick={() => setActiveTab('akun')}
                aria-label="Profil Akun"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#141619] text-xs font-extrabold text-white ring-2 ring-sky-400/40 transition hover:scale-105"
              >
                {user?.name ? user.name[0].toUpperCase() : 'V'}
              </button>
            </div>
          </header>

          {activeTab === 'beranda' && (
            <>
              <section className="grid grid-cols-4 gap-3">
                {FIELD_DEFINITIONS.map((field) => {
                  const tile = FIELD_TILE_STYLES[field.id];
                  return (
                    <button
                      key={field.id}
                      type="button"
                      onClick={() => openFieldInStudio(field.id)}
                      className="group flex flex-col items-center gap-1.5"
                    >
                      <div
                        style={{ backgroundColor: tile.bg }}
                        className="flex h-16 w-full items-center justify-center rounded-2xl border-2 border-transparent transition duration-150 group-hover:border-[#141619] group-active:scale-95 sm:h-20"
                      >
                        {tile.icon}
                      </div>
                      <span className="text-xs font-bold">{tile.label}</span>
                    </button>
                  );
                })}

                <Link
                  href="/studio?scan=1"
                  className="group flex flex-col items-center gap-1.5"
                >
                  <div className="flex h-16 w-full items-center justify-center rounded-2xl bg-[#141619] text-white transition duration-150 group-active:scale-95 sm:h-20">
                    <ScanLine className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold">Scan</span>
                </Link>
              </section>

              <section className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <Link
                  href="/studio"
                  className="flex items-center justify-between rounded-[24px] bg-[#1D4ED8] px-5 py-5 text-white shadow-lg shadow-blue-600/20 transition hover:bg-[#1E40AF] active:scale-[0.99]"
                >
                  <div>
                    <div className="text-lg font-black tracking-tight">
                      Kanvas kosong
                    </div>
                    <div className="text-xs font-medium text-blue-100">
                      Langsung coret, pilih bidang nanti
                    </div>
                  </div>
                  <Plus className="h-7 w-7 shrink-0" />
                </Link>

                <button
                  type="button"
                  onClick={() => setShowFieldPicker(true)}
                  className="vektra-card flex items-center justify-center gap-2 rounded-[24px] bg-[#CFFAFE] px-5 py-4 text-sm font-extrabold text-[#141619]"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>Pilih Bagian</span>
                </button>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black tracking-tight">
                    Terakhir dikerjakan
                  </h2>
                  {projects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('karya')}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      Lihat semua
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[var(--surface)] p-8 text-center text-xs font-semibold text-slate-500">
                    Memuat karya Anda...
                  </div>
                ) : projects.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[var(--surface)] p-6 text-center text-xs font-semibold text-slate-500">
                    {user
                      ? 'Belum ada karya tersimpan. Pilih bidang di atas atau buka Kanvas Kosong untuk mulai berkarya.'
                      : 'Masuk di tab Akun untuk menyimpan karya ke cloud, atau langsung coret di Kanvas Kosong.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                    {projects.slice(0, 6).map((proj) => {
                      const def = FIELD_MAP[proj.active_field] || FIELD_DEFINITIONS[0];
                      return (
                        <Link
                          key={proj.id}
                          href={`/studio?id=${proj.id}`}
                          className="group overflow-hidden rounded-2xl border-2 border-slate-200 bg-[var(--surface)] p-2.5 transition hover:border-[#1D4ED8] dark:border-slate-700"
                        >
                          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[var(--surface-muted)]">
                            {proj.thumbnail_url ? (
                              <img
                                src={proj.thumbnail_url}
                                alt={proj.title}
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs font-bold text-slate-400">
                                Vektra
                              </div>
                            )}
                          </div>
                          <div className="mt-2.5 px-1">
                            <div className="truncate text-sm font-extrabold">
                              {proj.title}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              {def.label}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'karya' && (
            <section className="space-y-4">
              {projects.length === 0 ? (
                <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-[var(--surface)] p-10 text-center">
                  <FolderKanban className="mx-auto mb-3 h-8 w-8 text-slate-400" />
                  <p className="text-sm font-bold text-slate-500">
                    {user
                      ? 'Belum ada karya di cloud Anda.'
                      : 'Masuk di tab Akun untuk melihat galeri karya cloud Anda.'}
                  </p>
                  <Link
                    href="/studio"
                    className="vektra-card mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-extrabold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Buat Karya Baru</span>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {projects.map((proj) => {
                    const def = FIELD_MAP[proj.active_field] || FIELD_DEFINITIONS[0];
                    return (
                      <article
                        key={proj.id}
                        className="vektra-card overflow-hidden rounded-2xl bg-[var(--surface)] p-2.5"
                      >
                        <Link href={`/studio?id=${proj.id}`} className="block">
                          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[var(--surface-muted)]">
                            {proj.thumbnail_url ? (
                              <img
                                src={proj.thumbnail_url}
                                alt={proj.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                                Kosong
                              </div>
                            )}
                          </div>
                        </Link>
                        <div className="mt-2.5 flex items-start justify-between gap-2 px-1">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-extrabold">
                              {proj.title}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              {def.label}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(proj.id)}
                            aria-label={`Hapus ${proj.title}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'pengaturan' && (
            <section className="space-y-3">
              <div className="vektra-card flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] p-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {darkMode ? (
                    <Moon className="h-5 w-5 shrink-0 text-sky-400" />
                  ) : (
                    <Sun className="h-5 w-5 shrink-0 text-amber-500" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">Mode Gelap</div>
                    <div className="text-xs text-slate-500">
                      Tampilan gelap nyaman di mata
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                    darkMode
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-slate-200 text-[#141619]'
                  }`}
                >
                  {darkMode ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="vektra-card flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] p-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Sparkles className="h-5 w-5 shrink-0 text-violet-500" />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">AI Perapi Garis</div>
                    <div className="text-xs text-slate-500">
                      Haluskan garis &amp; bentuk otomatis
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleAiLine}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                    aiAutoLine
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-[#141619]'
                  }`}
                >
                  {aiAutoLine ? 'Aktif' : 'Mati'}
                </button>
              </div>

              <div className="vektra-card flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] p-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <BookOpen className="h-5 w-5 shrink-0 text-sky-500" />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">Panduan 7 Bidang</div>
                    <div className="text-xs text-slate-500">
                      Putar ulang tur fitur Vektra
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOnboarding(true)}
                  className="shrink-0 rounded-full bg-[#FDE047] px-4 py-1.5 text-xs font-extrabold text-[#141619]"
                >
                  Buka
                </button>
              </div>

              <div className="vektra-card space-y-3 rounded-2xl bg-[var(--surface)] p-3.5">
                <div className="text-sm font-extrabold">Akun &amp; Sesi</div>
                {user ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      Masuk sebagai <strong className="text-[var(--foreground)]">{user.email}</strong>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold dark:border-slate-700"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>Ganti Akun</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-extrabold text-rose-700"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('akun')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>Masuk / Daftar Akun</span>
                  </button>
                )}
              </div>
            </section>
          )}

          {activeTab === 'akun' && user && (
            <section className="vektra-card-lg space-y-4 rounded-[28px] bg-[var(--surface)] p-6">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1D4ED8] text-lg font-black text-white">
                  {(user.name || 'S')[0].toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-black">{user.name}</h2>
                  <p className="text-xs font-medium text-slate-500">
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="vektra-card rounded-xl bg-[#CFE2FF] px-4 py-2 text-xs font-extrabold text-[#141619]"
                >
                  Ganti Akun Google
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pengaturan')}
                  className="vektra-card rounded-xl bg-[#FEF08A] px-4 py-2 text-xs font-extrabold text-[#141619]"
                >
                  Buka Pengaturan
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="vektra-card inline-flex items-center gap-1.5 rounded-xl bg-rose-100 px-4 py-2 text-xs font-extrabold text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            </section>
          )}

          <footer className="pt-4 text-center text-xs font-semibold text-slate-500">
            © 2026 Vektra — AI Creative Studio. Seluruh hak cipta dilindungi.
          </footer>
        </div>
      )}

      <nav
        aria-label="Navigasi Utama"
        className="fixed right-0 bottom-0 left-0 z-40 border-t-2 border-[#141619]/15 bg-[#141619] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-1">
          {[
            { id: 'beranda' as const, label: 'Beranda', icon: <Home className="h-4 w-4" /> },
            { id: 'karya' as const, label: 'Karya', icon: <LayoutGrid className="h-4 w-4" /> },
            { id: 'pengaturan' as const, label: 'Pengaturan', icon: <Settings className="h-4 w-4" /> },
            { id: 'akun' as const, label: 'Akun', icon: <User className="h-4 w-4" /> },
          ].map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold transition-all duration-200 ${
                  active
                    ? 'bg-white text-[#141619] shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
