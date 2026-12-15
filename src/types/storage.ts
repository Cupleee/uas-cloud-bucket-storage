export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface BucketSummary {
  id: string;
  name: string;
  public: boolean;
  createdAt: string;
  itemCount: number;
  totalBytes: number;
}

export type SupportedDocType =
  | 'PDF'
  | 'DOCX'
  | 'DOC'
  | 'XLSX'
  | 'XLS'
  | 'CSV'
  | 'JPG'
  | 'LAINNYA';

export interface StorageEntry {
  name: string;
  fullPath: string;
  parentPath: string;
  isFolder: boolean;
  size: number;
  mimeType: string;
  fileType: 'Folder' | SupportedDocType;
  updatedAt: string;
  publicUrl: string;
}

export interface UploadTask {
  id: string;
  fileName: string;
  size: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  errorMessage?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
