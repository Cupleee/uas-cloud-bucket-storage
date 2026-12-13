import { AlertCircle, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createSupabaseStorageClient,
  DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  isValidSupabaseUrl,
  translateSupabaseError,
} from '../lib/supabaseStorage';
import type { SupabaseConfig } from '../types/storage';

interface SupabaseConfigModalProps {
  isOpen: boolean;
  config: SupabaseConfig;
  onClose: () => void;
  onSaveConfig: (nextConfig: SupabaseConfig) => void;
}

export function SupabaseConfigModal({
  isOpen,
  config,
  onClose,
  onSaveConfig,
}: SupabaseConfigModalProps) {
  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(
    config.anonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY
  );
  const [isTesting, setIsTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testSuccess, setTestSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUrl(config.url);
      setAnonKey(config.anonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY);
      setTestError(null);
      setTestSuccess(null);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleResetDefaultKey = () => {
    setAnonKey(DEFAULT_SUPABASE_PUBLISHABLE_KEY);
    setTestError(null);
    setTestSuccess(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTestError(null);
    setTestSuccess(null);

    const trimmedUrl = url.trim().replace(/\/+$/, '');
    const trimmedKey = anonKey.trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

    if (!isValidSupabaseUrl(trimmedUrl)) {
      setTestError(
        'Masukkan Project URL Supabase yang valid (contoh: https://abcdefgh.supabase.co).'
      );
      return;
    }

    const nextConfig: SupabaseConfig = {
      url: trimmedUrl,
      anonKey: trimmedKey,
    };

    setIsTesting(true);
    try {
      const client = createSupabaseStorageClient(nextConfig);
      if (!client) {
        throw new Error('Konfigurasi tidak lengkap.');
      }
      const { error } = await client.storage.listBuckets();
      if (error) {
        throw error;
      }

      setTestSuccess('Koneksi ke Supabase Storage berhasil diverifikasi.');
      onSaveConfig(nextConfig);
      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err) {
      setTestError(translateSupabaseError(err));
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-config-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="supabase-config-title"
              className="text-base font-bold text-slate-900"
            >
              Konfigurasi Supabase Storage
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Hubungkan aplikasi langsung ke Project Supabase aktif
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup konfigurasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <label
              htmlFor="supabase-url-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Project URL (VITE_SUPABASE_URL)
            </label>
            <input
              id="supabase-url-input"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://project-ref-anda.supabase.co"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="supabase-key-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Publishable / Anon Key (VITE_SUPABASE_ANON_KEY)
              </label>
              <button
                type="button"
                onClick={handleResetDefaultKey}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Gunakan Key Default</span>
              </button>
            </div>
            <textarea
              id="supabase-key-input"
              rows={2}
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder={DEFAULT_SUPABASE_PUBLISHABLE_KEY}
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Fallback bawaan:{' '}
              <span className="font-mono text-slate-700">
                {DEFAULT_SUPABASE_PUBLISHABLE_KEY}
              </span>
            </p>
          </div>

          {testError && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div className="space-y-1">
                <p className="font-medium">{testError}</p>
                <button
                  type="button"
                  onClick={() => {
                    onSaveConfig({
                      url: url.trim().replace(/\/+$/, ''),
                      anonKey: anonKey.trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
                    });
                    onClose();
                  }}
                  className="font-semibold text-red-900 underline hover:text-red-700"
                >
                  Simpan konfigurasi tanpa verifikasi
                </button>
              </div>
            </div>
          )}

          {testSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{testSuccess}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isTesting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {isTesting ? 'Menghubungkan...' : 'Simpan & Hubungkan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
