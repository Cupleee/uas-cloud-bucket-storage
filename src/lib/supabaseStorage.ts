import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BucketSummary,
  StorageEntry,
  SupabaseConfig,
  SupportedDocType,
} from '../types/storage';

/**
 * Fallback Publishable / Anon Key default untuk koneksi Supabase Storage.
 * Dapat ditimpa melalui variabel lingkungan VITE_SUPABASE_ANON_KEY
 * atau melalui panel Pengaturan Koneksi Supabase di antarmuka aplikasi.
 */
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_eSHAFAnLYi0OT4g2ixDI0w_tanJSvaS';

const STORAGE_CONFIG_KEY = 'bucket_storage_supabase_config_v1';

/** Ekstensi dokumen akademik yang diizinkan saat unggah file */
export const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.doc',
  '.xlsx',
  '.xls',
  '.csv',
  '.jpg',
  '.jpeg',
] as const;

export const ALLOWED_MIME_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

/** Nama file penanda tersembunyi agar folder kosong tetap tampil di Supabase Storage */
export const FOLDER_KEEP_FILENAME = '.keep';

/**
 * Membaca konfigurasi Supabase awal dari localStorage, env Vite (.env),
 * dan fallback publishable key default.
 */
export function loadInitialSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;

  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: (parsed.url ?? envUrl).trim(),
        anonKey: (parsed.anonKey || envKey).trim(),
      };
    }
  } catch {
    // Abaikan error parsing localStorage dan gunakan nilai env/default
  }

  return {
    url: envUrl,
    anonKey: envKey,
  };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(
    STORAGE_CONFIG_KEY,
    JSON.stringify({
      url: config.url.trim(),
      anonKey: config.anonKey.trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    })
  );
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(config: SupabaseConfig): boolean {
  return isValidSupabaseUrl(config.url) && config.anonKey.trim().length > 0;
}

/**
 * Membuat instance SupabaseClient dengan konfigurasi aktif.
 * Tidak menyimpan sesi auth pengguna karena aplikasi menggunakan akses bucket publik.
 */
export function createSupabaseStorageClient(
  config: SupabaseConfig
): SupabaseClient | null {
  if (!isSupabaseConfigured(config)) {
    return null;
  }
  return createClient(config.url.trim(), config.anonKey.trim(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Format ukuran byte menjadi teks yang rapi (B, KB, MB, GB)
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, idx);
  return `${idx === 0 ? value : value.toFixed(1).replace('.', ',')} ${units[idx]}`;
}

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1) return '';
  return fileName.slice(lastDot).toLowerCase();
}

export function isSupportedAcademicFile(fileName: string): boolean {
  const ext = getFileExtension(fileName);
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

export function detectDocumentType(fileName: string): SupportedDocType {
  const ext = getFileExtension(fileName);
  if (ext === '.pdf') return 'PDF';
  if (ext === '.docx') return 'DOCX';
  if (ext === '.doc') return 'DOC';
  if (ext === '.xlsx') return 'XLSX';
  if (ext === '.xls') return 'XLS';
  if (ext === '.csv') return 'CSV';
  if (ext === '.jpg' || ext === '.jpeg') return 'JPG';
  return 'LAINNYA';
}

/**
 * Validasi penamaan bucket sesuai aturan Supabase Storage:
 * huruf kecil, angka, tanda hubung (-), dan garis bawah (_), panjang 3-63 karakter.
 */
export function validateBucketName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 3 || trimmed.length > 63) {
    return 'Nama bucket harus terdiri dari 3 hingga 63 karakter.';
  }
  if (!/^[a-z0-9][a-z0-9-_]*[a-z0-9]$/.test(trimmed)) {
    return 'Gunakan hanya huruf kecil (a-z), angka (0-9), tanda hubung (-), atau garis bawah (_).';
  }
  return null;
}

/**
 * Validasi nama folder agar aman untuk path prefix Supabase Storage.
 */
export function validateFolderName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'Nama folder tidak boleh kosong.';
  }
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    return 'Nama folder tidak boleh mengandung karakter "/", "\\", atau "..".';
  }
  if (trimmed === '.' || trimmed === FOLDER_KEEP_FILENAME) {
    return 'Nama folder tidak valid.';
  }
  return null;
}

interface RawListObject {
  name: string;
  id: string | null;
  updated_at?: string;
  created_at?: string;
  metadata?: Record<string, unknown> | null;
}

/**
 * Mengambil seluruh objek file di dalam bucket secara rekursif
 * untuk menghitung total item dan total ukuran penyimpanan.
 */
async function collectAllBucketFiles(
  client: SupabaseClient,
  bucketName: string,
  prefix = ''
): Promise<{ path: string; size: number; item: RawListObject }[]> {
  const results: { path: string; size: number; item: RawListObject }[] = [];
  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const cleanPrefix = prefix.replace(/\/+$/, '');
    const { data, error } = await client.storage
      .from(bucketName)
      .list(cleanPrefix, {
        limit: pageSize,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      });

    if (error) {
      throw error;
    }

    const rows = (data ?? []) as RawListObject[];
    if (rows.length === 0) break;

    for (const row of rows) {
      if (!row.name) continue;
      const fullPath = cleanPrefix ? `${cleanPrefix}/${row.name}` : row.name;

      // Di Supabase Storage, entry dengan id === null adalah folder virtual
      if (row.id === null) {
        const nested = await collectAllBucketFiles(client, bucketName, fullPath);
        results.push(...nested);
      } else {
        const rawSize = row.metadata?.size;
        const size = typeof rawSize === 'number' ? rawSize : Number(rawSize) || 0;
        results.push({ path: fullPath, size, item: row });
      }
    }

    if (rows.length < pageSize) break;
    offset += pageSize;
  }

  return results;
}

/**
 * Mengambil semua bucket dari Supabase Storage beserta jumlah dokumen dan total byte.
 */
export async function listBucketsWithStats(
  client: SupabaseClient
): Promise<BucketSummary[]> {
  const { data: buckets, error } = await client.storage.listBuckets();
  if (error) {
    throw error;
  }

  const bucketList = buckets ?? [];

  const summaries = await Promise.all(
    bucketList.map(async (bucket) => {
      try {
        const files = await collectAllBucketFiles(client, bucket.name);
        const visibleFiles = files.filter(
          (f) => !f.path.endsWith(`/${FOLDER_KEEP_FILENAME}`) && f.path !== FOLDER_KEEP_FILENAME
        );
        const totalBytes = visibleFiles.reduce((acc, f) => acc + f.size, 0);

        return {
          id: bucket.id,
          name: bucket.name,
          public: Boolean(bucket.public),
          createdAt: bucket.created_at ?? '',
          itemCount: visibleFiles.length,
          totalBytes,
        } satisfies BucketSummary;
      } catch {
        return {
          id: bucket.id,
          name: bucket.name,
          public: Boolean(bucket.public),
          createdAt: bucket.created_at ?? '',
          itemCount: 0,
          totalBytes: 0,
        } satisfies BucketSummary;
      }
    })
  );

  return summaries.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/**
 * Membuat bucket publik baru di Supabase Storage.
 */
export async function createPublicBucket(
  client: SupabaseClient,
  bucketName: string
): Promise<void> {
  const { error } = await client.storage.createBucket(bucketName.trim(), {
    public: true,
  });
  if (error) {
    throw error;
  }
}

/**
 * Menghapus bucket beserta seluruh objek di dalamnya.
 */
export async function deleteBucketAndContents(
  client: SupabaseClient,
  bucketName: string
): Promise<void> {
  // Kosongkan isi bucket terlebih dahulu agar penghapusan bucket berhasil
  const { error: emptyError } = await client.storage.emptyBucket(bucketName);

  // Fallback jika emptyBucket tidak menghapus seluruh file karena policy/batch
  if (emptyError) {
    const allFiles = await collectAllBucketFiles(client, bucketName);
    if (allFiles.length > 0) {
      const paths = allFiles.map((f) => f.path);
      const { error: removeError } = await client.storage
        .from(bucketName)
        .remove(paths);
      if (removeError) {
        throw removeError;
      }
    }
  }

  const { error: deleteError } = await client.storage.deleteBucket(bucketName);
  if (deleteError) {
    throw deleteError;
  }
}

/**
 * Mengambil daftar folder dan file pada path aktif di dalam bucket.
 * File penanda .keep disembunyikan dari daftar file agar antarmuka tetap bersih.
 */
export async function listFolderEntries(
  client: SupabaseClient,
  bucketName: string,
  folderPath: string
): Promise<StorageEntry[]> {
  const cleanPrefix = folderPath.replace(/\/+$/, '');
  const { data, error } = await client.storage
    .from(bucketName)
    .list(cleanPrefix, {
      limit: 1000,
      sortBy: { column: 'name', order: 'asc' },
    });

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as RawListObject[];
  const entries: StorageEntry[] = [];

  for (const row of rows) {
    if (!row.name || row.name === FOLDER_KEEP_FILENAME) continue;

    const isFolder = row.id === null;
    const fullPath = cleanPrefix ? `${cleanPrefix}/${row.name}` : row.name;

    if (isFolder) {
      entries.push({
        name: row.name,
        fullPath: `${fullPath}/`,
        parentPath: cleanPrefix ? `${cleanPrefix}/` : '',
        isFolder: true,
        size: 0,
        mimeType: 'inode/directory',
        fileType: 'Folder',
        updatedAt: row.updated_at || row.created_at || '',
        publicUrl: '',
      });
    } else {
      const rawSize = row.metadata?.size;
      const size = typeof rawSize === 'number' ? rawSize : Number(rawSize) || 0;
      const mimeType =
        (typeof row.metadata?.mimetype === 'string' && row.metadata.mimetype) ||
        ALLOWED_MIME_TYPES[getFileExtension(row.name)] ||
        'application/octet-stream';
      const { data: urlData } = client.storage
        .from(bucketName)
        .getPublicUrl(fullPath);

      entries.push({
        name: row.name,
        fullPath,
        parentPath: cleanPrefix ? `${cleanPrefix}/` : '',
        isFolder: false,
        size,
        mimeType,
        fileType: detectDocumentType(row.name),
        updatedAt: row.updated_at || row.created_at || '',
        publicUrl: urlData.publicUrl,
      });
    }
  }

  // Urutkan folder terlebih dahulu, lalu file secara alfabetis
  return entries.sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    return a.name.localeCompare(b.name, 'id');
  });
}

/**
 * Mencari file di seluruh folder dalam bucket aktif berdasarkan kata kunci nama file.
 */
export async function searchFilesInBucket(
  client: SupabaseClient,
  bucketName: string,
  keyword: string
): Promise<StorageEntry[]> {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) return [];

  const allFiles = await collectAllBucketFiles(client, bucketName);
  const matches: StorageEntry[] = [];

  for (const file of allFiles) {
    const fileName = file.path.split('/').pop() || file.path;
    if (fileName === FOLDER_KEEP_FILENAME) continue;

    if (
      fileName.toLowerCase().includes(normalized) ||
      file.path.toLowerCase().includes(normalized)
    ) {
      const lastSlash = file.path.lastIndexOf('/');
      const parentPath = lastSlash >= 0 ? file.path.slice(0, lastSlash + 1) : '';
      const mimeType =
        (typeof file.item.metadata?.mimetype === 'string' &&
          file.item.metadata.mimetype) ||
        ALLOWED_MIME_TYPES[getFileExtension(fileName)] ||
        'application/octet-stream';
      const { data: urlData } = client.storage
        .from(bucketName)
        .getPublicUrl(file.path);

      matches.push({
        name: fileName,
        fullPath: file.path,
        parentPath,
        isFolder: false,
        size: file.size,
        mimeType,
        fileType: detectDocumentType(fileName),
        updatedAt: file.item.updated_at || file.item.created_at || '',
        publicUrl: urlData.publicUrl,
      });
    }
  }

  return matches.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/**
 * Membuat folder baru di Supabase Storage dengan mengunggah file penanda .keep
 * sehingga folder kosong langsung terlihat pada listing.
 */
export async function createFolderKeepFile(
  client: SupabaseClient,
  bucketName: string,
  currentPath: string,
  folderName: string
): Promise<void> {
  const cleanCurrent = currentPath.replace(/^\/+|\/+$/g, '');
  const cleanFolder = folderName.trim().replace(/^\/+|\/+$/g, '');
  const targetPath = cleanCurrent
    ? `${cleanCurrent}/${cleanFolder}/${FOLDER_KEEP_FILENAME}`
    : `${cleanFolder}/${FOLDER_KEEP_FILENAME}`;

  const keepBlob = new Blob(['folder-keep'], { type: 'text/plain' });

  const { error } = await client.storage
    .from(bucketName)
    .upload(targetPath, keepBlob, {
      contentType: 'text/plain',
      upsert: true,
    });

  if (error) {
    throw error;
  }
}

/**
 * Mengunggah satu dokumen akademik (PDF, DOCX, XLSX, JPG) ke lokasi aktif.
 */
export async function uploadFileToFolder(
  client: SupabaseClient,
  bucketName: string,
  currentPath: string,
  file: File
): Promise<void> {
  if (!isSupportedAcademicFile(file.name)) {
    throw new Error(
      `Format "${file.name}" tidak didukung. Gunakan file PDF, DOCX, XLSX, atau JPG.`
    );
  }

  const cleanCurrent = currentPath.replace(/^\/+|\/+$/g, '');
  const targetPath = cleanCurrent ? `${cleanCurrent}/${file.name}` : file.name;
  const ext = getFileExtension(file.name);
  const contentType =
    file.type || ALLOWED_MIME_TYPES[ext] || 'application/octet-stream';

  const { error } = await client.storage
    .from(bucketName)
    .upload(targetPath, file, {
      contentType,
      upsert: true,
    });

  if (error) {
    throw error;
  }
}

/**
 * Menghapus satu file dari bucket Supabase Storage.
 */
export async function deleteFileObject(
  client: SupabaseClient,
  bucketName: string,
  fullPath: string
): Promise<void> {
  const { error } = await client.storage.from(bucketName).remove([fullPath]);
  if (error) {
    throw error;
  }
}

/**
 * Menghapus folder beserta seluruh file (termasuk .keep) di dalamnya secara rekursif.
 */
export async function deleteFolderRecursive(
  client: SupabaseClient,
  bucketName: string,
  folderPath: string
): Promise<void> {
  const cleanPrefix = folderPath.replace(/\/+$/, '');
  const nestedFiles = await collectAllBucketFiles(client, bucketName, cleanPrefix);
  const pathsToDelete = nestedFiles.map((f) => f.path);

  if (pathsToDelete.length === 0) return;

  // Hapus per batch maksimal 100 path agar aman terhadap batas payload API
  for (let i = 0; i < pathsToDelete.length; i += 100) {
    const batch = pathsToDelete.slice(i, i + 100);
    const { error } = await client.storage.from(bucketName).remove(batch);
    if (error) {
      throw error;
    }
  }
}

/**
 * Mengunduh file dari Supabase Storage sebagai Blob dan memicu unduhan di browser.
 */
export async function downloadStorageFile(
  client: SupabaseClient,
  bucketName: string,
  fullPath: string,
  fileName: string
): Promise<void> {
  const { data, error } = await client.storage
    .from(bucketName)
    .download(fullPath);

  if (error) {
    throw error;
  }

  const blobUrl = URL.createObjectURL(data);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(blobUrl);
}

/**
 * Menerjemahkan pesan error teknis Supabase menjadi penjelasan Bahasa Indonesia yang jelas.
 */
export function translateSupabaseError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);

  const lower = raw.toLowerCase();

  if (lower.includes('row-level security') || lower.includes('rls')) {
    return 'Akses ditolak oleh Storage Policy (RLS) Supabase. Pastikan policy SELECT/INSERT/UPDATE/DELETE untuk storage.buckets dan storage.objects telah diaktifkan.';
  }
  if (lower.includes('already exists') || lower.includes('duplicate')) {
    return 'Nama bucket atau file sudah ada di Supabase Storage.';
  }
  if (lower.includes('invalid compact jws') || lower.includes('invalid api key') || lower.includes('jwt')) {
    return 'Publishable / Anon Key Supabase tidak valid untuk Project URL ini.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Gagal terhubung ke server Supabase. Periksa Project URL dan koneksi internet Anda.';
  }
  if (lower.includes('bucket not found')) {
    return 'Bucket tidak ditemukan di Supabase Storage.';
  }

  return raw || 'Terjadi kesalahan saat berkomunikasi dengan Supabase Storage.';
}
