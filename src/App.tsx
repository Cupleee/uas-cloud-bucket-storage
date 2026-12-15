import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  Eye,
  FolderPlus,
  HardDrive,
  Menu,
  Search,
  Settings,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
} from './components/BucketAndFolderModals';
import { FileTypeIcon } from './components/FileTypeIcon';
import { SetupGuideModal } from './components/SetupGuideModal';
import { Sidebar } from './components/Sidebar';
import { SupabaseConfigModal } from './components/SupabaseConfigModal';
import {
  createFolderKeepFile,
  createPublicBucket,
  createSupabaseStorageClient,
  DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  deleteBucketAndContents,
  deleteFileObject,
  deleteFolderRecursive,
  downloadStorageFile,
  formatBytes,
  isSupabaseConfigured,
  isSupportedAcademicFile,
  isValidSupabaseUrl,
  listBucketsWithStats,
  listFolderEntries,
  loadInitialSupabaseConfig,
  saveSupabaseConfig,
  searchFilesInBucket,
  translateSupabaseError,
  uploadFileToFolder,
} from './lib/supabaseStorage';
import type {
  BucketSummary,
  StorageEntry,
  SupabaseConfig,
  ToastMessage,
  UploadTask,
} from './types/storage';

type DeleteTarget =
  | { kind: 'bucket'; name: string }
  | { kind: 'folder'; entry: StorageEntry }
  | { kind: 'file'; entry: StorageEntry };

export default function App() {
  // Konfigurasi Supabase Storage (menggunakan fallback publishable key default)
  const [config, setConfig] = useState<SupabaseConfig>(() =>
    loadInitialSupabaseConfig()
  );
  const [inlineUrlInput, setInlineUrlInput] = useState(() => config.url);
  const [inlineKeyInput, setInlineKeyInput] = useState(
    () => config.anonKey || DEFAULT_SUPABASE_PUBLISHABLE_KEY
  );
  const [isConnectingInline, setIsConnectingInline] = useState(false);

  const supabaseClient = useMemo(
    () => createSupabaseStorageClient(config),
    [config]
  );
  const isConfigured = isSupabaseConfigured(config);

  // State daftar bucket, bucket aktif, dan navigasi folder
  const [buckets, setBuckets] = useState<BucketSummary[]>([]);
  const [activeBucket, setActiveBucket] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [entries, setEntries] = useState<StorageEntry[]>([]);

  // State pencarian
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<StorageEntry[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // State loading & error
  const [isLoadingBuckets, setIsLoadingBuckets] = useState<boolean>(false);
  const [isLoadingEntries, setIsLoadingEntries] = useState<boolean>(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  // State drag & drop + unggah file
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // State modal & UI mobile
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isSetupGuideOpen, setIsSetupGuideOpen] = useState(false);
  const [isSubmittingModal, setIsSubmittingModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<StorageEntry | null>(null);

  // Toast notifikasi
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  // Memuat daftar bucket dari Supabase Storage saat aplikasi dimuat / konfigurasi berubah
  const refreshBuckets = useCallback(
    async (preferredBucket?: string | null) => {
      if (!supabaseClient) {
        setBuckets([]);
        setActiveBucket(null);
        return;
      }

      setIsLoadingBuckets(true);
      setStorageError(null);
      try {
        const list = await listBucketsWithStats(supabaseClient);
        setBuckets(list);

        setActiveBucket((prevActive) => {
          const target = preferredBucket !== undefined ? preferredBucket : prevActive;
          if (target && list.some((b) => b.name === target)) {
            return target;
          }
          return list.length > 0 ? list[0].name : null;
        });
      } catch (err) {
        setStorageError(translateSupabaseError(err));
      } finally {
        setIsLoadingBuckets(false);
      }
    },
    [supabaseClient]
  );

  // Memuat daftar folder & file pada bucket + path aktif
  const refreshEntries = useCallback(async () => {
    if (!supabaseClient || !activeBucket) {
      setEntries([]);
      return;
    }

    setIsLoadingEntries(true);
    setStorageError(null);
    try {
      const list = await listFolderEntries(
        supabaseClient,
        activeBucket,
        currentPath
      );
      setEntries(list);
    } catch (err) {
      setStorageError(translateSupabaseError(err));
    } finally {
      setIsLoadingEntries(false);
    }
  }, [supabaseClient, activeBucket, currentPath]);

  useEffect(() => {
    if (isConfigured) {
      void refreshBuckets();
    } else {
      setBuckets([]);
      setActiveBucket(null);
      setEntries([]);
    }
  }, [isConfigured, refreshBuckets]);

  useEffect(() => {
    if (isConfigured && activeBucket) {
      void refreshEntries();
    } else {
      setEntries([]);
    }
  }, [isConfigured, activeBucket, currentPath, refreshEntries]);

  // Pencarian nama dokumen di seluruh folder dalam bucket aktif
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || !supabaseClient || !activeBucket) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const matched = await searchFilesInBucket(
          supabaseClient,
          activeBucket,
          trimmed
        );
        if (!cancelled) {
          setSearchResults(matched);
        }
      } catch (err) {
        if (!cancelled) {
          setStorageError(translateSupabaseError(err));
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, supabaseClient, activeBucket]);

  // Handler simpan konfigurasi Supabase (dari modal atau form awal)
  const handleSaveConfig = useCallback(
    (nextConfig: SupabaseConfig) => {
      saveSupabaseConfig(nextConfig);
      setConfig(nextConfig);
      setInlineUrlInput(nextConfig.url);
      setInlineKeyInput(nextConfig.anonKey);
      setCurrentPath('');
      setSearchQuery('');
      pushToast('success', 'Konfigurasi Supabase Storage disimpan.');
    },
    [pushToast]
  );

  const handleInlineConnect = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUrl = inlineUrlInput.trim().replace(/\/+$/, '');
    const cleanKey = inlineKeyInput.trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

    if (!isValidSupabaseUrl(cleanUrl)) {
      pushToast(
        'error',
        'Project URL tidak valid. Gunakan format https://project-ref.supabase.co'
      );
      return;
    }

    setIsConnectingInline(true);
    try {
      const nextCfg: SupabaseConfig = { url: cleanUrl, anonKey: cleanKey };
      const tempClient = createSupabaseStorageClient(nextCfg);
      if (!tempClient) throw new Error('Konfigurasi tidak valid.');

      const { error } = await tempClient.storage.listBuckets();
      if (error) throw error;

      handleSaveConfig(nextCfg);
    } catch (err) {
      setStorageError(translateSupabaseError(err));
      // Tetap simpan URL agar pengguna dapat memeriksa Panduan Setup RLS jika policy belum aktif
      saveSupabaseConfig({ url: cleanUrl, anonKey: cleanKey });
      setConfig({ url: cleanUrl, anonKey: cleanKey });
    } finally {
      setIsConnectingInline(false);
    }
  };

  // Pilih bucket di sidebar
  const handleSelectBucket = (bucketName: string) => {
    if (bucketName === activeBucket && currentPath === '' && !searchQuery) return;
    setActiveBucket(bucketName);
    setCurrentPath('');
    setSearchQuery('');
    setSearchResults(null);
  };

  // Buat bucket publik baru
  const handleCreateBucket = async (bucketName: string) => {
    if (!supabaseClient) return;
    setIsSubmittingModal(true);
    try {
      await createPublicBucket(supabaseClient, bucketName);
      setCurrentPath('');
      setSearchQuery('');
      await refreshBuckets(bucketName);
      pushToast('success', `Bucket publik "${bucketName}" berhasil dibuat.`);
    } catch (err) {
      const msg = translateSupabaseError(err);
      pushToast('error', msg);
      throw new Error(msg);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  // Buat folder baru (menggunakan marker file .keep)
  const handleCreateFolder = async (folderName: string) => {
    if (!supabaseClient || !activeBucket) return;
    setIsSubmittingModal(true);
    try {
      await createFolderKeepFile(
        supabaseClient,
        activeBucket,
        currentPath,
        folderName
      );
      await refreshEntries();
      await refreshBuckets(activeBucket);
      pushToast('success', `Folder "${folderName}" berhasil dibuat.`);
    } catch (err) {
      const msg = translateSupabaseError(err);
      pushToast('error', msg);
      throw new Error(msg);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  // Mengunggah satu atau banyak file (dari tombol Unggah file atau drag & drop)
  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (!supabaseClient || !activeBucket) return;
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const validFiles: File[] = [];
      for (const file of files) {
        if (!isSupportedAcademicFile(file.name)) {
          pushToast(
            'error',
            `Format "${file.name}" tidak didukung. Hanya PDF, DOCX, XLSX, dan JPG.`
          );
        } else {
          validFiles.push(file);
        }
      }

      if (validFiles.length === 0) return;

      const newTasks: UploadTask[] = validFiles.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${file.name}`,
        fileName: file.name,
        size: file.size,
        progress: 25,
        status: 'uploading',
      }));

      setUploadTasks((prev) => [...newTasks, ...prev].slice(0, 8));

      let successCount = 0;

      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        const taskId = newTasks[i].id;

        try {
          setUploadTasks((prev) =>
            prev.map((t) => (t.id === taskId ? { ...t, progress: 65 } : t))
          );

          await uploadFileToFolder(supabaseClient, activeBucket, currentPath, file);
          successCount += 1;

          setUploadTasks((prev) =>
            prev.map((t) =>
              t.id === taskId ? { ...t, progress: 100, status: 'done' } : t
            )
          );
        } catch (err) {
          const msg = translateSupabaseError(err);
          setUploadTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? { ...t, progress: 100, status: 'error', errorMessage: msg }
                : t
            )
          );
          pushToast('error', `Gagal mengunggah ${file.name}: ${msg}`);
        }
      }

      if (successCount > 0) {
        await refreshEntries();
        await refreshBuckets(activeBucket);
        if (searchQuery.trim()) {
          const matched = await searchFilesInBucket(
            supabaseClient,
            activeBucket,
            searchQuery
          );
          setSearchResults(matched);
        }
        pushToast(
          'success',
          `${successCount} dokumen berhasil diunggah ke ${activeBucket}/${currentPath}`
        );
      }
    },
    [
      supabaseClient,
      activeBucket,
      currentPath,
      pushToast,
      refreshEntries,
      refreshBuckets,
      searchQuery,
    ]
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  // Drag & drop handlers untuk dropzone
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files);
    }
  };

  // Unduh file
  const handleDownloadFile = async (entry: StorageEntry) => {
    if (!supabaseClient || !activeBucket) return;
    try {
      await downloadStorageFile(
        supabaseClient,
        activeBucket,
        entry.fullPath,
        entry.name
      );
      pushToast('info', `Mengunduh "${entry.name}"...`);
    } catch (err) {
      pushToast('error', translateSupabaseError(err));
    }
  };

  // Eksekusi penghapusan (Bucket / Folder / File)
  const handleConfirmDelete = async () => {
    if (!supabaseClient || !deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === 'bucket') {
        await deleteBucketAndContents(supabaseClient, deleteTarget.name);
        setCurrentPath('');
        setSearchQuery('');
        setSearchResults(null);
        await refreshBuckets(null);
        pushToast('success', `Bucket "${deleteTarget.name}" berhasil dihapus.`);
      } else if (deleteTarget.kind === 'folder' && activeBucket) {
        await deleteFolderRecursive(
          supabaseClient,
          activeBucket,
          deleteTarget.entry.fullPath
        );
        await refreshEntries();
        await refreshBuckets(activeBucket);
        pushToast(
          'success',
          `Folder "${deleteTarget.entry.name}" dan isinya berhasil dihapus.`
        );
      } else if (deleteTarget.kind === 'file' && activeBucket) {
        await deleteFileObject(
          supabaseClient,
          activeBucket,
          deleteTarget.entry.fullPath
        );
        await refreshEntries();
        await refreshBuckets(activeBucket);
        if (searchQuery.trim()) {
          const matched = await searchFilesInBucket(
            supabaseClient,
            activeBucket,
            searchQuery
          );
          setSearchResults(matched);
        }
        pushToast(
          'success',
          `Dokumen "${deleteTarget.entry.name}" berhasil dihapus.`
        );
      }
      setDeleteTarget(null);
    } catch (err) {
      pushToast('error', translateSupabaseError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  // Segmen breadcrumb dari currentPath
  const breadcrumbSegments = useMemo(() => {
    const clean = currentPath.replace(/^\/+|\/+$/g, '');
    if (!clean) return [];
    const parts = clean.split('/');
    return parts.map((label, index) => ({
      label,
      path: `${parts.slice(0, index + 1).join('/')}/`,
    }));
  }, [currentPath]);

  const handleGoBackFolder = () => {
    if (breadcrumbSegments.length <= 1) {
      setCurrentPath('');
    } else {
      setCurrentPath(breadcrumbSegments[breadcrumbSegments.length - 2].path);
    }
  };

  const displayedEntries = searchQuery.trim()
    ? (searchResults ?? [])
    : entries;

  const activeBucketSummary = buckets.find((b) => b.name === activeBucket);
  const currentLocationLabel = activeBucket
    ? `${activeBucket}/${currentPath}`
    : '';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900">
      {/* Kolom Kiri: Sidebar Bucket Storage */}
      <Sidebar
        buckets={buckets}
        activeBucket={activeBucket}
        isLoadingBuckets={isLoadingBuckets}
        isConfigured={isConfigured}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
        onRefreshBuckets={() => void refreshBuckets()}
        onOpenConfigModal={() => setIsConfigModalOpen(true)}
        onOpenSetupGuide={() => setIsSetupGuideOpen(true)}
      />

      {/* Kolom Kanan: Area Utama Manajemen Dokumen */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header Kontekstual & Toolbar */}
        <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            {/* Kiri: Tombol Menu Mobile + Nama Bucket Aktif + Breadcrumb */}
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Buka daftar bucket"
              >
                <Menu className="h-4 w-4" />
              </button>

              {activeBucket ? (
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {currentPath && (
                    <button
                      type="button"
                      onClick={handleGoBackFolder}
                      title="Kembali ke folder sebelumnya"
                      className="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <nav
                    aria-label="Navigasi folder"
                    className="flex min-w-0 flex-wrap items-center gap-1 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentPath('');
                        setSearchQuery('');
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold transition-colors whitespace-nowrap ${
                        currentPath === ''
                          ? 'text-slate-900'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <HardDrive
                        className="h-4 w-4 shrink-0 text-blue-600"
                        aria-hidden="true"
                      />
                      <span>{activeBucket}</span>
                    </button>

                    {breadcrumbSegments.map((seg, idx) => {
                      const isLast = idx === breadcrumbSegments.length - 1;
                      return (
                        <div
                          key={seg.path}
                          className="flex items-center gap-1 min-w-0"
                        >
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentPath(seg.path);
                              setSearchQuery('');
                            }}
                            className={`max-w-[200px] truncate rounded-md px-2 py-1 transition-colors ${
                              isLast
                                ? 'font-semibold text-slate-900'
                                : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {seg.label}
                          </button>
                        </div>
                      );
                    })}
                  </nav>

                  {activeBucketSummary && (
                    <span className="hidden text-xs text-slate-400 tabular-nums sm:inline-block sm:pl-2">
                      · {activeBucketSummary.itemCount} file ·{' '}
                      {formatBytes(activeBucketSummary.totalBytes)}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Database className="h-4 w-4 text-blue-600" />
                  <span>Panel Penyimpanan Akademik</span>
                </div>
              )}
            </div>

            {/* Kanan: Pencarian + Tombol Folder Baru + Unggah File + Hapus Bucket */}
            {activeBucket && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Input Pencarian */}
                <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama..."
                    aria-label="Cari nama dokumen"
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Tombol Folder Baru */}
                <button
                  type="button"
                  onClick={() => setIsCreateFolderOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="h-4 w-4 text-slate-500" />
                  <span>Folder baru</span>
                </button>

                {/* Tombol Unggah File */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-4 w-4" />
                  <span>Unggah file</span>
                </button>

                {/* Tombol Hapus Bucket */}
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({ kind: 'bucket', name: activeBucket })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Hapus bucket</span>
                </button>

                {/* Input file tersembunyi untuk Unggah File */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,image/jpeg"
                  onChange={handleFileInputChange}
                  className="hidden"
                />
              </div>
            )}
          </div>
        </header>

        {/* Konten Utama */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {/* Banner Error Supabase (jika terjadi masalah RLS / URL / jaringan) */}
          {storageError && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <p className="text-xs leading-relaxed sm:text-sm">
                  {storageError}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSetupGuideOpen(true)}
                  className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  Lihat Panduan SQL
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(true)}
                  className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Ubah Koneksi
                </button>
              </div>
            </div>
          )}

          {/* Kondisi 1: Project URL Supabase belum dikonfigurasi */}
          {!isConfigured ? (
            <div className="mx-auto mt-6 max-w-xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Hubungkan Project Supabase Storage
                  </h2>
                  <p className="text-xs text-slate-500">
                    Masukkan Project URL Supabase aktif untuk mulai mengelola bucket
                    dokumen akademik.
                  </p>
                </div>
              </div>

              <form onSubmit={handleInlineConnect} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="inline-supabase-url"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Project URL (VITE_SUPABASE_URL)
                  </label>
                  <input
                    id="inline-supabase-url"
                    type="url"
                    required
                    value={inlineUrlInput}
                    onChange={(e) => setInlineUrlInput(e.target.value)}
                    placeholder="https://project-ref-anda.supabase.co"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inline-supabase-key"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Publishable / Anon Key (VITE_SUPABASE_ANON_KEY)
                  </label>
                  <input
                    id="inline-supabase-key"
                    type="text"
                    required
                    value={inlineKeyInput}
                    onChange={(e) => setInlineKeyInput(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Key bawaan sudah terisi otomatis dengan{' '}
                    <span className="font-mono text-slate-700">
                      {DEFAULT_SUPABASE_PUBLISHABLE_KEY}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsSetupGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Panduan Setup Storage Policy</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isConnectingInline}
                    className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                  >
                    {isConnectingInline
                      ? 'Menghubungkan...'
                      : 'Hubungkan ke Supabase'}
                  </button>
                </div>
              </form>
            </div>
          ) : !activeBucket ? (
            /* Kondisi 2: Terhubung ke Supabase, tetapi belum ada bucket */
            <div className="mx-auto mt-10 max-w-lg rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <HardDrive className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                {isLoadingBuckets
                  ? 'Memuat daftar bucket...'
                  : 'Belum Ada Bucket Terpilih'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Buat bucket publik baru seperti{' '}
                <span className="font-mono text-slate-700">bucket-akademik</span>{' '}
                atau{' '}
                <span className="font-mono text-slate-700">bucket-dosen</span>{' '}
                untuk mulai menyimpan dokumen institusi.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateBucketOpen(true)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Buat bucket pertama
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-4 w-4" />
                  <span>Konfigurasi</span>
                </button>
              </div>
            </div>
          ) : (
            /* Kondisi 3: Bucket Aktif Terpilih -> Dropzone + Progres Unggah + Daftar Folder/File */
            <div className="space-y-5">
              {/* Area Dropzone Drag & Drop */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isDraggingOver
                    ? 'border-blue-500 bg-blue-50/70'
                    : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/70'
                }`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                    isDraggingOver
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <UploadCloud className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Seret file ke sini untuk mengunggah ke{' '}
                  <span className="font-mono text-blue-700">
                    {currentLocationLabel}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Format didukung: <span className="font-medium text-slate-700">PDF, DOCX, XLSX, JPG</span>{' '}
                  · Klik area ini atau gunakan tombol Unggah file
                </p>
              </div>

              {/* Indikator Progres / Status Unggah */}
              {uploadTasks.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Status Unggah Dokumen
                    </span>
                    <button
                      type="button"
                      onClick={() => setUploadTasks([])}
                      className="text-xs font-medium text-slate-500 hover:text-slate-800"
                    >
                      Bersihkan
                    </button>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {uploadTasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-4 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-slate-800">
                              {task.fileName}
                            </span>
                            <span className="shrink-0 text-slate-500 tabular-nums">
                              {formatBytes(task.size)}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full transition-all duration-200 ${
                                task.status === 'error'
                                  ? 'bg-red-500'
                                  : task.status === 'done'
                                    ? 'bg-emerald-500'
                                    : 'bg-blue-600'
                              }`}
                              style={{ width: `${task.progress}%` }}
                            />
                          </div>
                          {task.errorMessage && (
                            <p className="mt-1 text-[11px] text-red-600">
                              {task.errorMessage}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 font-medium ${
                            task.status === 'done'
                              ? 'text-emerald-700'
                              : task.status === 'error'
                                ? 'text-red-700'
                                : 'text-blue-700'
                          }`}
                        >
                          {task.status === 'done'
                            ? 'Selesai'
                            : task.status === 'error'
                              ? 'Gagal'
                              : 'Mengunggah...'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Informasi Mode Pencarian */}
              {searchQuery.trim() && (
                <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900">
                  <span>
                    Menampilkan hasil pencarian untuk{' '}
                    <span className="font-semibold">"{searchQuery.trim()}"</span>{' '}
                    di bucket{' '}
                    <span className="font-mono font-semibold">{activeBucket}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Tampilkan folder aktif
                  </button>
                </div>
              )}

              {/* Daftar Folder & File */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {isLoadingEntries || isSearching ? (
                  <div className="divide-y divide-slate-100">
                    {[1, 2, 3, 4].map((row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between px-4 py-3.5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 animate-pulse rounded-md bg-slate-100" />
                          <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                        </div>
                        <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                      </div>
                    ))}
                  </div>
                ) : displayedEntries.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      {searchQuery.trim()
                        ? `Tidak ditemukan file dengan kata kunci "${searchQuery.trim()}"`
                        : 'Folder ini masih kosong'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {searchQuery.trim()
                        ? 'Coba kata kunci nama file lain atau bersihkan pencarian.'
                        : 'Buat folder akademik baru atau unggah file PDF, DOCX, XLSX, atau JPG ke lokasi ini.'}
                    </p>
                    {!searchQuery.trim() && (
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setIsCreateFolderOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FolderPlus className="h-3.5 w-3.5" />
                          <span>Folder baru</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Unggah file</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                          <th className="py-2.5 pr-3 pl-4">Nama</th>
                          <th className="hidden py-2.5 px-3 sm:table-cell">Tipe</th>
                          <th className="py-2.5 px-3 text-right">Ukuran</th>
                          <th className="py-2.5 pr-4 pl-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {displayedEntries.map((entry) => (
                          <tr
                            key={entry.fullPath}
                            className="group transition-colors hover:bg-slate-50/90"
                          >
                            {/* Kolom Nama & Ikon */}
                            <td className="py-2.5 pr-3 pl-4">
                              {entry.isFolder ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCurrentPath(entry.fullPath);
                                    setSearchQuery('');
                                  }}
                                  className="flex w-full items-center gap-3 text-left"
                                >
                                  <FileTypeIcon
                                    isFolder={true}
                                    fileType={entry.fileType}
                                  />
                                  <span className="truncate font-semibold text-slate-900 group-hover:text-blue-700">
                                    {entry.name}
                                  </span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-3">
                                  <FileTypeIcon
                                    isFolder={false}
                                    fileType={entry.fileType}
                                  />
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewEntry(entry)}
                                      className="block max-w-[260px] truncate text-left font-medium text-slate-900 hover:text-blue-700 sm:max-w-[380px]"
                                    >
                                      {entry.name}
                                    </button>
                                    {searchQuery.trim() && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCurrentPath(entry.parentPath);
                                          setSearchQuery('');
                                        }}
                                        className="mt-0.5 block truncate font-mono text-[11px] text-slate-500 hover:text-blue-600 hover:underline"
                                      >
                                        Lokasi: {activeBucket}/
                                        {entry.parentPath || ''}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>

                            {/* Kolom Tipe */}
                            <td className="hidden py-2.5 px-3 text-xs font-medium text-slate-600 sm:table-cell">
                              {entry.fileType}
                            </td>

                            {/* Kolom Ukuran */}
                            <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {entry.isFolder ? '—' : formatBytes(entry.size)}
                            </td>

                            {/* Kolom Aksi */}
                            <td className="py-2.5 pr-4 pl-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                {!entry.isFolder && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewEntry(entry)}
                                      title="Lihat dokumen"
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span className="hidden md:inline">
                                        Lihat
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDownloadFile(entry)}
                                      title="Unduh dokumen"
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      <span className="hidden md:inline">
                                        Unduh
                                      </span>
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: entry.isFolder ? 'folder' : 'file',
                                      entry,
                                    })
                                  }
                                  title={
                                    entry.isFolder
                                      ? 'Hapus folder dan seluruh isinya'
                                      : 'Hapus file'
                                  }
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span className="hidden md:inline">Hapus</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal Buat Bucket */}
      <CreateBucketModal
        isOpen={isCreateBucketOpen}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsCreateBucketOpen(false)}
        onCreate={handleCreateBucket}
      />

      {/* Modal Folder Baru */}
      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        bucketName={activeBucket || ''}
        currentPath={currentPath}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsCreateFolderOpen(false)}
        onCreate={handleCreateFolder}
      />

      {/* Modal Konfirmasi Hapus */}
      <ConfirmDeleteModal
        isOpen={deleteTarget !== null}
        title={
          deleteTarget?.kind === 'bucket'
            ? `Hapus bucket "${deleteTarget.name}"?`
            : deleteTarget?.kind === 'folder'
              ? `Hapus folder "${deleteTarget.entry.name}"?`
              : `Hapus dokumen "${deleteTarget?.entry.name ?? ''}"?`
        }
        description={
          deleteTarget?.kind === 'bucket'
            ? 'Semua folder dan dokumen akademik di dalam bucket ini akan dihapus permanen dari Supabase Storage.'
            : deleteTarget?.kind === 'folder'
              ? 'Seluruh sub-folder dan dokumen di dalam folder ini akan dihapus permanen.'
              : 'Dokumen yang dihapus tidak dapat dipulihkan kembali dari Supabase Storage.'
        }
        confirmLabel={
          deleteTarget?.kind === 'bucket'
            ? 'Ya, Hapus Bucket'
            : deleteTarget?.kind === 'folder'
              ? 'Ya, Hapus Folder'
              : 'Ya, Hapus File'
        }
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* Modal Pratinjau File */}
      <FilePreviewModal
        entry={previewEntry}
        bucketName={activeBucket}
        supabaseClient={supabaseClient}
        onClose={() => setPreviewEntry(null)}
        onDownload={(entry) => void handleDownloadFile(entry)}
      />

      {/* Modal Pengaturan Koneksi Supabase */}
      <SupabaseConfigModal
        isOpen={isConfigModalOpen}
        config={config}
        onClose={() => setIsConfigModalOpen(false)}
        onSaveConfig={handleSaveConfig}
      />

      {/* Modal Panduan Setup Supabase Storage */}
      <SetupGuideModal
        isOpen={isSetupGuideOpen}
        onClose={() => setIsSetupGuideOpen(false)}
      />

      {/* Toast Notifikasi */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
                toast.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : toast.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <p className="flex-1 leading-relaxed">{toast.text}</p>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                }
                className="rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
