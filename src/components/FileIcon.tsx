import {
  FileText,
  FileImage,
  FileVideo,
  FileAudio,
  FileArchive,
  FileCode,
  Folder,
  File,
} from "lucide-react";
import { extension } from "@/lib/utils";

const ARCHIVE = ["zip", "tar", "gz", "tgz", "rar", "7z", "bz2", "xz"];
const CODE = [
  "js", "jsx", "ts", "tsx", "py", "go", "rs", "java", "kt", "rb", "c", "cpp",
  "h", "hpp", "html", "css", "scss", "sh", "yml", "yaml", "json", "xml", "toml",
];

interface FileIconProps {
  name: string;
  isFolder?: boolean;
  className?: string;
}

export function FileIcon({ name, isFolder, className }: FileIconProps) {
  if (isFolder)
    return (
      <Folder className={`text-brand-500 dark:text-brand-400 ${className ?? ""}`} />
    );
  const ext = extension(name);
  const cls = `text-slate-500 dark:text-slate-400 ${className ?? ""}`;
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp", "ico"].includes(ext))
    return <FileImage className={cls} />;
  if (["mp4", "webm", "ogg", "mov", "m4v", "avi", "mkv"].includes(ext))
    return <FileVideo className={cls} />;
  if (["mp3", "wav", "flac", "aac", "m4a"].includes(ext))
    return <FileAudio className={cls} />;
  if (ARCHIVE.includes(ext)) return <FileArchive className={cls} />;
  if (CODE.includes(ext)) return <FileCode className={cls} />;
  if (["txt", "md", "csv", "log", "pdf"].includes(ext))
    return <FileText className={cls} />;
  return <File className={cls} />;
}
