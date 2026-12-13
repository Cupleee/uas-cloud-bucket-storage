import {
  BookOpen,
  Database,
  FolderArchive,
  Plus,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { formatBytes } from '../lib/supabaseStorage';
import type { BucketSummary } from '../types/storage';

interface SidebarProps {
  buckets: BucketSummary[];
  activeBucket: string | null;
  isLoadingBuckets: boolean;
  isConfigured: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onRefreshBuckets: () => void;
  onOpenConfigModal: () => void;
  onOpenSetupGuide: () => void;
}

export function Sidebar({
  buckets,
  activeBucket,
  isLoadingBuckets,
  isConfigured,
  isOpenMobile,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
  onRefreshBuckets,
  onOpenConfigModal,
  onOpenSetupGuide,
}: SidebarProps) {
  const totalBytes = buckets.reduce((acc, b) => acc + b.totalBytes, 0);

  const sidebarContent = (
    <aside className="flex h-full w-[276px] flex-col border-r border-slate-200 bg-white">
      {/* Header Judul Sidebar */}
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Database className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold tracking-tight text-slate-900">
              Bucket Storage
            </h1>
            <p className="truncate text-xs text-slate-500">
              Arsip Dokumen Akademik
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
          aria-label="Tutup sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tombol Utama Buat Bucket */}
      <div className="px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={onOpenCreateBucket}
          disabled={!isConfigured}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Buat bucket</span>
        </button>
      </div>

      {/* Label Daftar Bucket + Tombol Muat Ulang */}
      <div className="flex items-center justify-between px-4 py-2">
        <span className="text-xs font-semibold text-slate-500">
          Daftar Bucket
        </span>
        <button
          type="button"
          onClick={onRefreshBuckets}
          disabled={!isConfigured || isLoadingBuckets}
          title="Muat ulang daftar bucket"
          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoadingBuckets ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Segarkan</span>
        </button>
      </div>

      {/* Daftar Bucket */}
      <nav
        aria-label="Daftar bucket penyimpanan"
        className="flex-1 overflow-y-auto px-3 pb-4"
      >
        {!isConfigured ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
            <p className="text-xs leading-relaxed text-slate-600">
              Hubungkan Project URL Supabase terlebih dahulu untuk memuat daftar bucket.
            </p>
            <button
              type="button"
              onClick={onOpenConfigModal}
              className="mt-2.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Atur koneksi sekarang
            </button>
          </div>
        ) : isLoadingBuckets && buckets.length === 0 ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-10 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
            <p className="text-xs leading-relaxed text-slate-600">
              Belum ada bucket tersimpan di project Supabase ini.
            </p>
            <button
              type="button"
              onClick={onOpenCreateBucket}
              className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Buat bucket pertama
            </button>
          </div>
        ) : (
          <ul className="space-y-1">
            {buckets.map((bucket) => {
              const isActive = bucket.name === activeBucket;
              return (
                <li key={bucket.id || bucket.name}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBucket(bucket.name);
                      onCloseMobile();
                    }}
                    className={`group flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      isActive
                        ? 'border-blue-200 bg-blue-50/80 font-semibold text-blue-950'
                        : 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FolderArchive
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-blue-600'
                            : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{bucket.name}</span>
                    </span>
                    <span
                      className={`shrink-0 text-xs tabular-nums ${
                        isActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {bucket.itemCount} item
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* Ringkasan Kapasitas & Aksi Pengaturan di Bagian Bawah */}
      <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3.5">
        <p className="text-xs font-medium text-slate-700 tabular-nums">
          Total terpakai:{' '}
          <span className="font-semibold text-slate-900">
            {formatBytes(totalBytes)}
          </span>{' '}
          di <span className="font-semibold text-slate-900">{buckets.length}</span>{' '}
          bucket
        </p>

        <div className="mt-3 flex items-center gap-3 border-t border-slate-200/80 pt-2.5">
          <button
            type="button"
            onClick={onOpenConfigModal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Konfigurasi</span>
          </button>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Panduan Setup</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Sidebar Desktop */}
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>

      {/* Drawer Sidebar Mobile */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
