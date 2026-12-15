import type { SupabaseClient } from '@supabase/supabase-js';
import DOMPurify from 'dompurify';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  HardDrive,
  Loader2,
  X,
} from 'lucide-react';
import mammoth from 'mammoth/mammoth.browser';
import {
  useEffect,
  useState,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import * as XLSX from 'xlsx';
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
type OfficePreviewStatus = 'idle' | 'loading' | 'ready' | 'error';

interface ParsedSheetData {
  name: string;
  rows: string[][];
  colCount: number;
  totalRows: number;
  truncated: boolean;
}

const MAX_PREVIEW_ROWS = 2000;
const MAX_PREVIEW_COLS = 100;

function getExcelColumnLabel(index: number): string {
  let label = '';
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

async function fetchEntryBlob(
  entry: StorageEntry,
  bucketName: string | null,
  supabaseClient: SupabaseClient | null
): Promise<Blob> {
  if (supabaseClient && bucketName) {
    const { data, error } = await supabaseClient.storage
      .from(bucketName)
      .download(entry.fullPath);
    if (!error && data) {
      return data;
    }
  }

  if (entry.publicUrl) {
    const response = await fetch(entry.publicUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.blob();
  }

  throw new Error('File tidak dapat diakses dari Supabase Storage.');
}

function isWordType(fileType: StorageEntry['fileType']): boolean {
  return fileType === 'DOCX' || fileType === 'DOC';
}

function isExcelType(fileType: StorageEntry['fileType']): boolean {
  return fileType === 'XLSX' || fileType === 'XLS' || fileType === 'CSV';
}

export function FilePreviewModal({
  entry,
  bucketName,
  supabaseClient,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  // State pratinjau PDF
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfStatus, setPdfStatus] = useState<PdfPreviewStatus>('loading');

  // State pratinjau Word (.docx / .doc)
  const [wordStatus, setWordStatus] = useState<OfficePreviewStatus>('idle');
  const [wordHtml, setWordHtml] = useState<string>('');
  const [wordError, setWordError] = useState<string | null>(null);

  // State pratinjau Excel (.xlsx / .xls / .csv)
  const [excelStatus, setExcelStatus] = useState<OfficePreviewStatus>('idle');
  const [excelSheets, setExcelSheets] = useState<ParsedSheetData[]>([]);
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);
  const [excelError, setExcelError] = useState<string | null>(null);

  useEffect(() => {
    setCopiedUrl(false);
  }, [entry]);

  // Muat pratinjau PDF via Blob lokal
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
        const rawBlob = await fetchEntryBlob(entry, bucketName, supabaseClient);
        if (cancelled) return;

        const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
        activeBlobUrl = URL.createObjectURL(pdfBlob);
        setPdfBlobUrl(activeBlobUrl);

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
    if (
      !entry ||
      entry.fileType !== 'PDF' ||
      !pdfBlobUrl ||
      pdfStatus !== 'loading'
    ) {
      return;
    }

    const timer = setTimeout(() => {
      setPdfStatus((current) => (current === 'loading' ? 'blocked' : current));
    }, 2000);

    return () => clearTimeout(timer);
  }, [entry, pdfBlobUrl, pdfStatus]);

  // Muat & konversi pratinjau Word (.docx / .doc) menggunakan Mammoth
  useEffect(() => {
    if (!entry || !isWordType(entry.fileType)) {
      setWordStatus('idle');
      setWordHtml('');
      setWordError(null);
      return;
    }

    let cancelled = false;
    setWordStatus('loading');
    setWordHtml('');
    setWordError(null);

    const loadWordDocument = async () => {
      try {
        const blob = await fetchEntryBlob(entry, bucketName, supabaseClient);
        const arrayBuffer = await blob.arrayBuffer();
        if (cancelled) return;

        const result = await mammoth.convertToHtml({ arrayBuffer });
        if (cancelled) return;

        const cleanHtml = DOMPurify.sanitize(result.value, {
          ADD_DATA_URI_TAGS: ['img'],
        });

        setWordHtml(cleanHtml);
        setWordStatus('ready');
      } catch {
        if (!cancelled) {
          setWordError(
            entry.fileType === 'DOC'
              ? 'Format file Word lama (.doc) tidak dapat diparsing langsung di browser. Gunakan Office Web Viewer atau unduh dokumen untuk membukanya.'
              : 'Dokumen Word (.docx) gagal diparsing atau format file tidak terbaca. Anda dapat membukanya melalui Office Web Viewer atau mengunduh dokumen.'
          );
          setWordStatus('error');
        }
      }
    };

    void loadWordDocument();

    return () => {
      cancelled = true;
    };
  }, [entry, bucketName, supabaseClient]);

  // Muat & parsing workbook Excel (.xlsx / .xls / .csv) menggunakan SheetJS
  useEffect(() => {
    if (!entry || !isExcelType(entry.fileType)) {
      setExcelStatus('idle');
      setExcelSheets([]);
      setActiveSheetIndex(0);
      setExcelError(null);
      return;
    }

    let cancelled = false;
    setExcelStatus('loading');
    setExcelSheets([]);
    setActiveSheetIndex(0);
    setExcelError(null);

    const loadSpreadsheet = async () => {
      try {
        const blob = await fetchEntryBlob(entry, bucketName, supabaseClient);
        const arrayBuffer = await blob.arrayBuffer();
        if (cancelled) return;

        const workbook =
          entry.fileType === 'CSV'
            ? XLSX.read(new TextDecoder('utf-8').decode(arrayBuffer), {
                type: 'string',
              })
            : XLSX.read(arrayBuffer, { type: 'array' });

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('Workbook tidak memiliki sheet.');
        }

        const parsedSheets: ParsedSheetData[] = workbook.SheetNames.map(
          (sheetName) => {
            const sheet = workbook.Sheets[sheetName];
            const rawGrid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
              header: 1,
              defval: '',
              raw: false,
            });

            // Hapus baris kosong di bagian paling bawah sheet
            let lastNonEmptyRow = -1;
            for (let r = rawGrid.length - 1; r >= 0; r--) {
              const row = rawGrid[r] ?? [];
              if (row.some((cell) => String(cell ?? '').trim() !== '')) {
                lastNonEmptyRow = r;
                break;
              }
            }

            const trimmedRows =
              lastNonEmptyRow >= 0 ? rawGrid.slice(0, lastNonEmptyRow + 1) : [];
            const totalRows = trimmedRows.length;
            const truncated = totalRows > MAX_PREVIEW_ROWS;
            const boundedRows = trimmedRows.slice(0, MAX_PREVIEW_ROWS);

            // Hitung jumlah kolom maksimal yang terisi agar grid tetap proporsional
            let maxCol = 0;
            for (const row of boundedRows) {
              for (let c = row.length - 1; c >= 0; c--) {
                if (String(row[c] ?? '').trim() !== '') {
                  if (c + 1 > maxCol) maxCol = c + 1;
                  break;
                }
              }
            }

            const colCount = Math.min(Math.max(maxCol, 1), MAX_PREVIEW_COLS);
            const normalizedRows = boundedRows.map((row) =>
              Array.from({ length: colCount }, (_, colIdx) =>
                String(row[colIdx] ?? '')
              )
            );

            return {
              name: sheetName,
              rows: normalizedRows,
              colCount,
              totalRows,
              truncated,
            };
          }
        );

        if (cancelled) return;
        setExcelSheets(parsedSheets);
        setActiveSheetIndex(0);
        setExcelStatus('ready');
      } catch {
        if (!cancelled) {
          setExcelError(
            'File spreadsheet gagal diparsing atau format tidak terbaca di browser. Gunakan Office Web Viewer atau unduh dokumen untuk membukanya.'
          );
          setExcelStatus('error');
        }
      }
    };

    void loadSpreadsheet();

    return () => {
      cancelled = true;
    };
  }, [entry, bucketName, supabaseClient]);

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
  const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
    entry.publicUrl
  )}`;
  const activeSheet = excelSheets[activeSheetIndex] ?? null;

  const isWidePreview =
    isWordType(entry.fileType) ||
    isExcelType(entry.fileType) ||
    entry.fileType === 'PDF';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col rounded-xl border border-slate-200 bg-white shadow-xl ${
          isWidePreview ? 'max-w-4xl' : 'max-w-3xl'
        }`}
      >
        {/* Header Modal */}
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

        {/* Body Pratinjau */}
        <div className="flex-1 overflow-auto bg-slate-100/70 p-5">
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
          ) : isWordType(entry.fileType) ? (
            wordStatus === 'loading' ? (
              <div className="flex h-[52vh] flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-blue-600"
                  aria-hidden="true"
                />
                <p className="mt-3 text-xs font-medium text-slate-600">
                  Mengunduh dan mengonversi dokumen Word...
                </p>
              </div>
            ) : wordStatus === 'error' ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
                  <AlertCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 max-w-md truncate text-sm font-bold text-slate-900">
                  {entry.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Dokumen Word ({entry.fileType}) · {formatBytes(entry.size)}
                </p>
                <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-600">
                  {wordError}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <a
                    href={officeViewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Buka di Office Web Viewer</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{copiedUrl ? 'URL Disalin' : 'Salin URL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(entry)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Unduh Dokumen</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white px-6 py-7 shadow-sm sm:px-10 sm:py-9">
                  {wordHtml.trim() ? (
                    <div
                      className="docx-preview"
                      dangerouslySetInnerHTML={{ __html: wordHtml }}
                    />
                  ) : (
                    <p className="py-10 text-center text-sm text-slate-500">
                      Dokumen Word ini tidak memiliki teks atau konten yang dapat
                      ditampilkan.
                    </p>
                  )}
                </div>
                <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                  <span>Pratinjau dokumen Word dirender langsung di modal.</span>
                  <a
                    href={officeViewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka di Office Web Viewer</span>
                  </a>
                </div>
              </div>
            )
          ) : isExcelType(entry.fileType) ? (
            excelStatus === 'loading' ? (
              <div className="flex h-[52vh] flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 text-center">
                <Loader2
                  className="h-6 w-6 animate-spin text-emerald-600"
                  aria-hidden="true"
                />
                <p className="mt-3 text-xs font-medium text-slate-600">
                  Mengunduh dan membaca lembar kerja spreadsheet...
                </p>
              </div>
            ) : excelStatus === 'error' ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
                  <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 max-w-md truncate text-sm font-bold text-slate-900">
                  {entry.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Spreadsheet ({entry.fileType}) · {formatBytes(entry.size)}
                </p>
                <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-600">
                  {excelError}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <a
                    href={officeViewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Buka di Office Web Viewer</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{copiedUrl ? 'URL Disalin' : 'Salin URL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(entry)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Unduh Dokumen</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Bar Tab Sheet + Ringkasan Dimensi */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {excelSheets.length > 1 ? (
                    <div
                      role="tablist"
                      aria-label="Pemilih sheet spreadsheet"
                      className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
                    >
                      {excelSheets.map((sheet, idx) => {
                        const isActive = idx === activeSheetIndex;
                        return (
                          <button
                            key={`${sheet.name}-${idx}`}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveSheetIndex(idx)}
                            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {sheet.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-700">
                      Sheet: {activeSheet?.name ?? 'Utama'}
                    </span>
                  )}

                  {activeSheet && (
                    <span className="text-xs text-slate-500 tabular-nums">
                      {activeSheet.totalRows} baris · {activeSheet.colCount}{' '}
                      kolom
                      {activeSheet.truncated
                        ? ` (menampilkan ${MAX_PREVIEW_ROWS} baris pertama)`
                        : ''}
                    </span>
                  )}
                </div>

                {/* Tabel Spreadsheet Scrollable */}
                {activeSheet && activeSheet.rows.length > 0 ? (
                  <div className="max-h-[56vh] overflow-auto rounded-lg border border-slate-200 bg-white">
                    <table className="min-w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
                        <tr>
                          <th className="sticky left-0 z-20 w-11 border-r border-b border-slate-200 bg-slate-100 px-2.5 py-2 text-center font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                            #
                          </th>
                          {Array.from(
                            { length: activeSheet.colCount },
                            (_, colIdx) => (
                              <th
                                key={colIdx}
                                className="border-r border-b border-slate-200 px-3 py-2 text-center font-mono text-[11px] font-semibold text-slate-600 whitespace-nowrap"
                              >
                                {getExcelColumnLabel(colIdx)}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {activeSheet.rows.map((row, rowIdx) => (
                          <tr
                            key={rowIdx}
                            className={
                              rowIdx === 0
                                ? 'bg-slate-50/80 font-semibold text-slate-900'
                                : 'bg-white text-slate-800 hover:bg-blue-50/40'
                            }
                          >
                            <td className="sticky left-0 z-10 border-r border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                              {rowIdx + 1}
                            </td>
                            {row.map((cellValue, colIdx) => (
                              <td
                                key={colIdx}
                                className="max-w-[280px] truncate border-r border-b border-slate-200 px-3 py-1.5 tabular-nums whitespace-nowrap"
                                title={cellValue}
                              >
                                {cellValue}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
                    Sheet ini tidak memiliki data sel yang terisi.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                  <span>
                    Pratinjau lembar kerja {entry.fileType} dirender langsung di
                    modal.
                  </span>
                  <a
                    href={officeViewerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka di Office Web Viewer</span>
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
                Unduh file ke perangkat Anda atau buka melalui URL publik
                Supabase Storage.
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
