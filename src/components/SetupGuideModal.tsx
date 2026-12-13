import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_SUPABASE_PUBLISHABLE_KEY } from '../lib/supabaseStorage';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SQL_SETUP_SCRIPT = `-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor
-- agar aplikasi frontend dengan akses publik / publishable key
-- dapat membuat, melihat, mengunggah, dan menghapus bucket & dokumen.

-- 1. Kebijakan akses publik untuk mengelola daftar bucket (storage.buckets)
CREATE POLICY "Public Bucket Select"
ON storage.buckets FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Public Bucket Insert"
ON storage.buckets FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Public Bucket Update"
ON storage.buckets FOR UPDATE
TO anon, authenticated
USING (true);

CREATE POLICY "Public Bucket Delete"
ON storage.buckets FOR DELETE
TO anon, authenticated
USING (true);

-- 2. Kebijakan akses publik untuk mengelola file & folder (storage.objects)
CREATE POLICY "Public Object Select"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Public Object Insert"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Public Object Update"
ON storage.objects FOR UPDATE
TO anon, authenticated
USING (true);

CREATE POLICY "Public Object Delete"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (true);`;

export function SetupGuideModal({ isOpen, onClose }: SetupGuideModalProps) {
  const [copiedSql, setCopiedSql] = useState(false);

  if (!isOpen) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SETUP_SCRIPT);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="setup-guide-title"
              className="text-base font-bold text-slate-900"
            >
              Panduan Setup Supabase Storage
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Konfigurasi bucket publik, Storage Policies, dan deployment ke server
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup panduan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Isi Panduan */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm text-slate-700">
          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">
              1. Hubungkan Project URL & Publishable Key
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Ambil <span className="font-mono font-medium text-slate-800">Project URL</span> dari
              Dashboard Supabase pada menu{' '}
              <span className="font-medium text-slate-800">
                Project Settings → API
              </span>
              . Masukkan ke tombol <span className="font-medium text-slate-800">Konfigurasi</span>{' '}
              atau atur melalui file <span className="font-mono">.env</span> saat deploy:
            </p>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
{`VITE_SUPABASE_URL="https://project-ref-anda.supabase.co"
VITE_SUPABASE_ANON_KEY="${DEFAULT_SUPABASE_PUBLISHABLE_KEY}"`}
            </pre>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">
                2. Aktifkan Storage Policies (Bucket & Objek Publik)
              </h3>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                {copiedSql ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin SQL</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Secara default, Supabase membatasi operasi Storage melalui Row Level
              Security (RLS). Jalankan query berikut di{' '}
              <span className="font-medium text-slate-800">SQL Editor</span> agar
              aplikasi dapat membuat bucket publik, folder, serta mengunggah/menghapus
              dokumen akademik:
            </p>
            <pre className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
              {SQL_SETUP_SCRIPT}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-slate-900">
              3. Rekomendasi Struktur Dokumen Akademik
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Anda dapat membuat bucket seperti{' '}
              <span className="font-mono text-slate-800">bucket-akademik</span>,{' '}
              <span className="font-mono text-slate-800">bucket-dosen</span>,{' '}
              <span className="font-mono text-slate-800">bucket-materi</span>,{' '}
              <span className="font-mono text-slate-800">bucket-administrasi</span>, dan{' '}
              <span className="font-mono text-slate-800">bucket-arsip</span>, lalu
              menyusun folder seperti{' '}
              <span className="font-mono text-slate-800">Data_Mahasiswa/</span>,{' '}
              <span className="font-mono text-slate-800">Data_Nilai/</span>,{' '}
              <span className="font-mono text-slate-800">Kartu_Rencana_Studi/</span>,{' '}
              <span className="font-mono text-slate-800">Transkrip_Nilai/</span>,{' '}
              <span className="font-mono text-slate-800">Data_Dosen/</span>,{' '}
              <span className="font-mono text-slate-800">RPS/</span>, dan{' '}
              <span className="font-mono text-slate-800">Materi_Pengajaran/</span>.
            </p>
          </section>
        </div>

        {/* Footer Modal */}
        <div className="flex justify-end border-t border-slate-200 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
}
