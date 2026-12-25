'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  FolderOpen,
  LogIn,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FIELD_DEFINITIONS, FIELD_MAP } from '@/lib/fieldPresets';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchUserProjects } from '@/lib/supabase/storage';
import type { CreativeField, ProjectRecord } from '@/types/studio';
import { PwaInstallButton } from './PwaInstallButton';

interface UserInfo {
  id: string;
  email?: string;
  name?: string;
}

export function DashboardClient() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [user, setUser] = useState<UserInfo | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [supabaseReady] = useState(() => isSupabaseConfigured());

  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('Karya Vektra Baru');
  const [newField, setNewField] = useState<CreativeField>('graphic');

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
            'Kreator',
        });
        const list = await fetchUserProjects(data.user.id);
        setProjects(list);
      }
      setLoading(false);
    });
  }, [supabaseReady]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  const handleGoogleLogin = async () => {
    if (!supabaseReady) return;
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  const handleLogout = async () => {
    if (!supabaseReady) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProjects([]);
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const id = crypto.randomUUID();
    const params = new URLSearchParams({
      id,
      field: newField,
      title: newTitle.trim() || 'Karya Vektra Baru',
    });
    setModalOpen(false);
    router.push(`/studio?${params.toString()}`);
  };

  const handleDeleteProject = async (id: string) => {
    if (!supabaseReady) return;
    const supabase = createClient();
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (!error) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500 text-sm font-black text-slate-950 shadow-lg shadow-sky-500/20">
              V
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">
                Vektra
              </div>
              <div className="text-[11px] text-slate-400">
                All-in-One AI Creative Studio (7 Bidang • 2D → 3D)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PwaInstallButton />

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 sm:inline-block">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={!supabaseReady}
                title={
                  supabaseReady
                    ? 'Masuk dengan akun Google'
                    : 'Konfigurasikan .env terlebih dahulu untuk Google OAuth'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <LogIn className="h-3.5 w-3.5 text-sky-400" />
                <span>Masuk Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Proyek Baru</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-6 sm:p-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ruang Kreatif Presisi • 2D ke 3D</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Satu Kanvas Cerdas untuk 7 Bidang Kreatif
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Berpindah bebas antara Desainer Grafis, Ilustrator, Komikus, Arsitek,
              Desainer Interior, Kreator Aset Game, dan Desain Fashion. Mendukung
              Stylus Pressure, Touch, Mouse, Hand Tracking Kamera, Scan Sketsa Kertas,
              serta pratinjau 3D putar 360°.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
              >
                <Plus className="h-4 w-4" />
                <span>Mulai Proyek Baru</span>
              </button>
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                <span>Buka Studio Cepat</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white">
            7 Bidang Kreatif dalam Satu Workspace
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FIELD_DEFINITIONS.map((field) => (
              <Link
                key={field.id}
                href={`/studio?field=${field.id}&title=${encodeURIComponent(
                  `Proyek ${field.shortLabel}`
                )}`}
                className="group rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-sky-500/50 hover:bg-slate-900"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: field.accentHex }}
                  />
                  <span className="text-[11px] text-slate-400 group-hover:text-sky-300">
                    Buka →
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-white">
                  {field.label}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {field.tagline}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Galeri Proyek Tersimpan
            </h2>
            {!supabaseReady && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-300">
                Mode Lokal (Isi .env.local untuk Cloud Sync Supabase)
              </span>
            )}
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              Memuat proyek dari cloud...
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/30 p-10 text-center">
              <p className="text-sm text-slate-400">
                {user
                  ? 'Belum ada proyek tersimpan. Klik "Buat Proyek Baru" untuk mulai berkarya.'
                  : 'Masuk dengan Google untuk menyinkronkan proyek ke cloud, atau langsung buka Studio Cepat.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((proj) => {
                const field = FIELD_MAP[proj.active_field] || FIELD_DEFINITIONS[0];
                return (
                  <article
                    key={proj.id}
                    className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70"
                  >
                    <div className="aspect-video bg-slate-950">
                      {proj.thumbnail_url ? (
                        <img
                          src={proj.thumbnail_url}
                          alt={proj.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-500">
                          Tanpa Pratinjau
                        </div>
                      )}
                    </div>
                    <div className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            {proj.title}
                          </h3>
                          <span className="mt-1 inline-block rounded bg-slate-800 px-2 py-0.5 text-[11px] text-sky-300">
                            {field.label}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id)}
                          aria-label={`Hapus ${proj.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <Link
                        href={`/studio?id=${proj.id}`}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Buka &amp; Edit</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950/90 py-6 text-center text-xs text-slate-400">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          © 2026 Vektra — AI Creative Studio. Seluruh hak cipta dilindungi.
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        aria-labelledby="new-project-title"
        onClose={() => setModalOpen(false)}
        className="m-auto w-[min(92vw,520px)] rounded-2xl border border-slate-700 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h1 id="new-project-title" className="text-sm font-semibold">
            Buat Proyek Kreatif Baru
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Tutup dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreateProject} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Judul Proyek
            </label>
            <input
              type="text"
              autoFocus
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Bidang Awal (bisa diganti kapan saja di kanvas)
            </label>
            <select
              value={newField}
              onChange={(e) => setNewField(e.target.value as CreativeField)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              {FIELD_DEFINITIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} — {f.tagline}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Buka Kanvas Studio
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
