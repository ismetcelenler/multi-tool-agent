"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";

interface PdfUploaderProps {
  disabled?: boolean;
  compact?: boolean;
  sessionId?: string | null;
}

export function PdfUploader({
  disabled = false,
  compact = false,
  sessionId = null,
}: PdfUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasFiles = uploadedFiles.length > 0;

  const getApiUrl = () => {
    if (typeof window === "undefined") return "http://localhost:8000";
    const { protocol, hostname } = window.location;
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
    if (isLocal) return `http://${hostname}:8000`;
    return `${protocol}//${window.location.host}`;
  };

  const uploadFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Sadece PDF dosyaları yüklenebilir!");
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadUrl = sessionId
        ? `${getApiUrl()}/upload-pdf?session_id=${sessionId}`
        : `${getApiUrl()}/upload-pdf`;

      const response = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setUploadedFiles((prev) =>
          prev.includes(result.filename) ? prev : [...prev, result.filename]
        );
        setError(null);
      } else {
        setError(result.message || "Yükleme başarısız!");
      }
    } catch (err) {
      setError("Bağlantı hatası!");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  };

  const handleClick = () => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const clearAllPdfs = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const clearUrl = sessionId
        ? `${getApiUrl()}/clear-pdf?session_id=${sessionId}`
        : `${getApiUrl()}/clear-pdf`;
      await fetch(clearUrl, { method: "DELETE" });
      setUploadedFiles([]);
    } catch (err) {
      console.error("PDF temizleme hatası:", err);
    }
  };

  // Compact mode - ataç butonu
  if (compact) {
    return (
      <div className="relative">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileSelect}
          className="hidden"
        />

        <button
          type="button"
          onClick={handleClick}
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          disabled={disabled || isUploading}
          className={`relative flex items-center justify-center rounded-full p-2 transition-all ${
            hasFiles
              ? "bg-emerald-500/20 text-emerald-600"
              : isUploading
              ? "bg-purple-500/20 text-purple-500"
              : disabled
              ? "text-slate-300 cursor-not-allowed"
              : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          }`}
        >
          {isUploading ? (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
          ) : hasFiles ? (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
          )}

          {/* Yüklü PDF sayısı badge */}
          {hasFiles && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white">
              {uploadedFiles.length}
            </span>
          )}
        </button>

        {/* Tooltip */}
        <AnimatePresence>
          {showTooltip && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap"
            >
              <div className="rounded-lg bg-slate-800 px-3 py-2 text-xs text-white shadow-lg">
                {hasFiles ? (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">
                        {uploadedFiles.length} PDF yüklü
                      </span>
                      <button
                        onClick={clearAllPdfs}
                        className="rounded p-0.5 hover:bg-white/20"
                        title="Tümünü sil"
                      >
                        <svg
                          className="h-3 w-3"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className="max-h-20 overflow-y-auto text-slate-300">
                      {uploadedFiles.map((f, i) => (
                        <div key={i} className="truncate max-w-[180px]">
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  "PDF Ekle"
                )}
              </div>
              <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error tooltip */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap"
            >
              <div className="rounded-lg bg-rose-500 px-3 py-2 text-xs text-white shadow-lg">
                {error}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Full mode
  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        onChange={handleFileSelect}
        className="hidden"
      />

      <AnimatePresence mode="wait">
        {hasFiles ? (
          <motion.div
            key="uploaded"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex items-center gap-3 rounded-2xl border border-emerald-200/60 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10">
              <span className="text-lg font-bold text-emerald-600">
                {uploadedFiles.length}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium text-emerald-800">
                {uploadedFiles.length} PDF yüklendi
              </p>
              <p className="text-xs text-emerald-600/70 truncate">
                {uploadedFiles.join(", ")}
              </p>
            </div>
            <button
              onClick={handleClick}
              className="rounded-lg p-2 text-emerald-600 transition hover:bg-emerald-100"
              title="Daha fazla PDF ekle"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
            </button>
            <button
              onClick={clearAllPdfs}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              title="Tümünü sil"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="uploader"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={handleClick}
            className={`group cursor-pointer rounded-2xl border-2 border-dashed p-4 text-center transition-all ${
              isDragging
                ? "border-purple-400 bg-purple-50/50"
                : disabled
                ? "border-slate-200 bg-slate-50/50 cursor-not-allowed opacity-50"
                : "border-slate-200/70 bg-white/50 hover:border-purple-300 hover:bg-purple-50/30"
            }`}
          >
            {isUploading ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
                <p className="text-sm text-purple-600">Yükleniyor...</p>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 transition group-hover:bg-purple-100">
                  <svg
                    className="h-5 w-5 text-slate-400 transition group-hover:text-purple-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                </div>
                <div className="text-left">
                  <p className="text-sm font-medium text-slate-600">
                    PDF Yükle
                  </p>
                  <p className="text-xs text-slate-400">
                    Birden fazla PDF yükleyebilirsiniz
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
