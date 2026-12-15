import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
} from 'lucide-react';
import type { SupportedDocType } from '../types/storage';

interface FileTypeIconProps {
  isFolder: boolean;
  fileType: 'Folder' | SupportedDocType;
}

export function FileTypeIcon({ isFolder, fileType }: FileTypeIconProps) {
  if (isFolder) {
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-600 border border-amber-200/70">
        <Folder className="h-4 w-4 fill-amber-100" aria-hidden="true" />
      </div>
    );
  }

  switch (fileType) {
    case 'PDF':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-600 border border-red-200/70">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </div>
      );
    case 'DOCX':
    case 'DOC':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600 border border-blue-200/70">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </div>
      );
    case 'XLSX':
    case 'XLS':
    case 'CSV':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 border border-emerald-200/70">
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
        </div>
      );
    case 'JPG':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 border border-indigo-200/70">
          <FileImage className="h-4 w-4" aria-hidden="true" />
        </div>
      );
    default:
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200">
          <File className="h-4 w-4" aria-hidden="true" />
        </div>
      );
  }
}
