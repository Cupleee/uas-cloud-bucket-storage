import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  HardDrive,
  Loader2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useState,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import {
  formatBytes,
  validateBucketName,
  validateFolderName,
} from '../lib/supabaseStorage';
import type { StorageEntry } from '../types/storage';

const SUGGESTED_BUCKETS = [
  'bucket-akademik',
  'bucket-dosen',
  'bucket-materi',
  'bucket-administrasi',
  'bucket-arsip',
];

const SUGGESTED_FOLDERS = [
  'Data_Mahasiswa',
  'Data_Nilai',
  'Kartu_Rencana_Studi',
  'Transkrip_Nilai',
  'Data_Dosen',
  'RPS',
  'Materi_Pengajaran',
];

interface CreateBucketModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (bucketName: string) => Promise<void>;
}

export function CreateBucketModal({
  isOpen,
  isSubmitting,
  onClose,
  onCreate,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim().toLowerCase();
    const validationError = validateBucketName(clean);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    try {
      await onCreate(clean);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bucket-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h2
              id="create-bucket-title"
              className="text-base font-bold text-slate-900"
            >
              Buat Bucket Baru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <label
              htmlFor="new-bucket-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Nama Bucket (Akses Publik)
            </label>
            <input
              id="new-bucket-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value.toLowerCase());
                setError(null);
              }}
              placeholder="contoh: bucket-akademik"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Gunakan huruf kecil, angka, tanda hubung (-), atau garis bawah (_).
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-600">
              Pilihan cepat bucket akademik:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_BUCKETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setName(preset);
                    setError(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Membuat...' : 'Buat bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  isOpen: boolean;
  bucketName: string;
  currentPath: string;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  isOpen,
  bucketName,
  currentPath,
  isSubmitting,
  onClose,
  onCreate,
}: CreateFolderModalProps) {
  const [folderName, setFolderName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFolderName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const targetDisplay = currentPath
    ? `${bucketName}/${currentPath}`
    : `${bucketName}/`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationError = validateFolderName(folderName);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    try {
      await onCreate(folderName.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-folder-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h2
              id="create-folder-title"
              className="text-base font-bold text-slate-900"
            >
              Buat Folder Baru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <p className="mb-2 text-xs text-slate-500">
              Lokasi tujuan:{' '}
              <span className="font-mono font-medium text-slate-800">
                {targetDisplay}
              </span>
            </p>
            <label
              htmlFor="new-folder-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Nama Folder
            </label>
            <input
              id="new-folder-name"
              type="text"
              autoFocus
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                setError(null);
              }}
              placeholder="contoh: Data_Mahasiswa"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Folder kosong disimpan menggunakan file penanda{' '}
              <span className="font-mono">.keep</span> agar langsung tampil di
              Supabase Storage.
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-600">
              Pilihan cepat folder akademik:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_FOLDERS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setFolderName(preset);
                    setError(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !folderName.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Membuat...' : 'Buat folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  isOpen,
  title,
  description,
  confirmLabel,
  isDeleting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start gap-3.5 px-6 pt-6 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="confirm-delete-title"
              className="text-base font-bold text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            {isDeleting ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  entry: StorageEntry | null;
  bucketName: string | null;
  supabaseClient: SupabaseClient | null;
  onClose: () => void;
  onDownload: (entry: StorageEntry) => void;
}

type PdfPreviewStatus = 'loading' | 'ready' | 'blocked' | 'error';

export function FilePreviewModal({
  entry,
  bucketName,
  supabaseClient,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfStatus, setPdfStatus] = useState<PdfPreviewStatus>('loading');

  useEffect(() => {
    setCopiedUrl(false);
  }, [entry]);

  useEffect(() => {
    if (!entry || entry.fileType !== 'PDF') {
      setPdfBlobUrl(null);
      setPdfStatus('loading');
      return;
    }

    let cancelled = false;
    let activeBlobUrl: string | null = null;
    setPdfBlobUrl(null);
    setPdfStatus('loading');

    const loadPdfAsBlob = async () => {
      try {
        let rawBlob: Blob | null = null;

        if (supabaseClient && bucketName) {
          const { data, error } = await supabaseClient.storage
            .from(bucketName)
            .download(entry.fullPath);
          if (!error && data) {
            rawBlob = data;
          }
        }

        if (!rawBlob && entry.publicUrl) {
          const response = await fetch(entry.publicUrl);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          rawBlob = await response.blob();
        }

        if (!rawBlob) {
          throw new Error('Dokumen PDF tidak dapat dimuat.');
        }

        if (cancelled) return;

        const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
        activeBlobUrl = URL.createObjectURL(pdfBlob);
        setPdfBlobUrl(activeBlobUrl);

        // Jika browser menonaktifkan PDF viewer bawaan, langsung tampilkan kartu info PDF
        if (navigator.pdfViewerEnabled === false) {
          setPdfStatus('blocked');
        }
      } catch {
        if (!cancelled) {
          setPdfStatus('error');
        }
      }
    };

    void loadPdfAsBlob();

    return () => {
      cancelled = true;
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [entry, bucketName, supabaseClient]);

  // Timeout pengaman jika iframe Blob PDF diblokir diam-diam tanpa memicu onLoad
  useEffect(() => {
    if (!entry || entry.fileType !== 'PDF' || !pdfBlobUrl || pdfStatus !== 'loading') {
      return;
    }

    const timer = setTimeout(() => {
      setPdfStatus((current) => (current === 'loading' ? 'blocked' : current));
    }, 2000);

    return () => clearTimeout(timer);
  }, [entry, pdfBlobUrl, pdfStatus]);

  if (!entry) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(entry.publicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Abaikan jika clipboard gagal
    }
  };

  const handlePdfIframeLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    try {
      const frame = e.currentTarget;
      const doc = frame.contentDocument;
      const href = frame.contentWindow?.location.href;

      // Jika browser memblokir frame (chrome-error://), doc null atau akses location melempar SecurityError
      if (!doc || !href || href.startsWith('chrome-error://')) {
        setPdfStatus('blocked');
        return;
      }

      const hasPdfViewer =
        Boolean(doc.querySelector('embed, object')) ||
        doc.contentType === 'application/pdf' ||
        (doc.body !== null && doc.body.children.length > 0);

      setPdfStatus(hasPdfViewer ? 'ready' : 'blocked');
    } catch {
      setPdfStatus('blocked');
    }
  };

  const pdfOpenHref = pdfBlobUrl || entry.publicUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="file-preview-title"
              className="truncate text-base font-bold text-slate-900"
            >
              {entry.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {entry.fileType} · {formatBytes(entry.size)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">URL Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin URL</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onDownload(entry)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Tutup pratinjau"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 p-5">
          {entry.fileType === 'JPG' ? (
            <div className="flex min-h-[280px] items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
              <img
                src={entry.publicUrl}
                alt={entry.name}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] w-auto rounded object-contain"
              />
            </div>
          ) : entry.fileType === 'PDF' ? (
            pdfStatus === 'blocked' || pdfStatus === 'error' ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-200/80 bg-red-50 text-red-600">
                  <FileText className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 max-w-md truncate text-sm font-bold text-slate-900">
                  {entry.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Dokumen PDF · {formatBytes(entry.size)}
                </p>
                <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-600">
                  {pdfStatus === 'error'
                    ? 'Dokumen PDF tidak dapat dimuat ke pratinjau modal. Anda tetap dapat membukanya di tab baru atau mengunduhnya langsung.'
                    : 'Pratinjau PDF di dalam iframe dibatasi oleh kebijakan keamanan browser pada lingkungan ini. Buka dokumen di tab baru atau unduh untuk melihat isi file.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={pdfOpenHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Buka PDF di Tab Baru</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onDownload(entry)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Unduh PDF</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative h-[60vh] overflow-hidden rounded-lg border border-slate-200 bg-white">
                  {pdfStatus === 'loading' && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white px-6 text-center">
                      <Loader2
                        className="h-6 w-6 animate-spin text-blue-600"
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-xs font-medium text-slate-600">
                        Menyiapkan pratinjau dokumen PDF...
                      </p>
                    </div>
                  )}
                  {pdfBlobUrl && (
                    <iframe
                      src={pdfBlobUrl}
                      title={entry.name}
                      onLoad={handlePdfIframeLoad}
                      onError={() => setPdfStatus('blocked')}
                      className={`h-full w-full transition-opacity duration-150 ${
                        pdfStatus === 'ready' ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                  <span>
                    Dokumen dimuat melalui Blob lokal agar aman dari pemblokiran
                    frame eksternal.
                  </span>
                  <a
                    href={pdfOpenHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka PDF di Tab Baru</span>
                  </a>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-900">
                Pratinjau langsung tidak tersedia untuk format {entry.fileType}
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                Dokumen Word (.docx) dan Excel (.xlsx) dapat diunduh ke perangkat
                Anda atau dibuka melalui URL publik Supabase Storage.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onDownload(entry)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh Dokumen</span>
                </button>
                <a
                  href={entry.publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Buka URL Publik</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
