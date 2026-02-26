"use client";

import { MessageKind, WsPayload } from "../lib/types";
import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";

const toneMap: Record<MessageKind, string> = {
  user: "bg-gradient-to-br from-slate-100/90 via-slate-100/60 to-slate-100/30 text-slate-900 border border-slate-200/70 backdrop-blur-md",
  answer:
    "bg-gradient-to-br from-white/55 via-white/20 to-white/5 text-slate-900 border border-white/55 backdrop-blur-md",
  log: "bg-gradient-to-br from-white/45 via-white/15 to-white/5 text-slate-800 border border-white/45 backdrop-blur-md",
  tool: "bg-gradient-to-br from-fuchsia-50/70 via-white/20 to-white/5 text-fuchsia-900 border border-fuchsia-100/70 backdrop-blur-md",
  error:
    "bg-gradient-to-br from-rose-50/70 via-white/25 to-white/5 text-rose-900 border border-rose-200/70 backdrop-blur-md",
  session_id: "hidden", // session_id mesajları gizli
};

interface ImageMatch {
  url: string;
  alt?: string;
}

function extractImages(text: string): ImageMatch[] {
  const images: ImageMatch[] = [];
  const seenUrls = new Set<string>();

  // URL temizleme fonksiyonu
  const cleanUrl = (url: string) => {
    // Sondaki ), ], >, noktalama işaretlerini kaldır
    return url
      .replace(/[\)\]\>]+$/, "")
      .replace(/[.,;:!?]+$/, "")
      .trim();
  };

  // Azure Blob Storage URL'leri - DALL-E
  // Format: https://oaidalleapiprodscus.blob.core.windows.net/private/...?st=...&sig=...
  // Not: Sondaki ) veya diğer karakterleri de yakalayabilir, cleanUrl ile temizleyeceğiz
  const azureBlobRegex =
    /(https?:\/\/[a-z0-9]+\.blob\.core\.windows\.net\/[^\s\n]+)/gi;

  // Markdown formatı: ![alt](url)
  const mdRegex = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/gi;

  // Önce Azure Blob URL'lerini kontrol et
  let match;
  while ((match = azureBlobRegex.exec(text)) !== null) {
    const url = cleanUrl(match[1]);

    // Azure URL'si ise ve SAS token (sig= veya ?) içermiyorsa atla
    // Çünkü imzalanmamış private URL'ler erişilemez (403/404 verir)
    if (
      url.includes("blob.core.windows.net") &&
      !url.includes("?") &&
      !url.includes("sig=")
    ) {
      continue;
    }

    if (url && !seenUrls.has(url)) {
      seenUrls.add(url);
      images.push({ url });
    }
  }

  // Sonra markdown formatını kontrol et (Azure olmayan)
  while ((match = mdRegex.exec(text)) !== null) {
    const url = cleanUrl(match[2]);
    if (url && !seenUrls.has(url) && !url.includes("blob.core.windows.net")) {
      seenUrls.add(url);
      images.push({ url, alt: match[1] || undefined });
    }
  }

  // Genel resim URL'leri
  // ...

  return images;
}

function removeImages(text: string): string {
  // Azure Blob URL'lerini kaldır
  let result = text.replace(
    /(https?:\/\/[a-z0-9]+\.blob\.core\.windows\.net\/[^\s\n]+)/gi,
    ""
  );
  // Markdown image formatını kaldır
  result = result.replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/gi, "");
  // Boş markdown'ları temizle
  result = result.replace(/!\[[^\]]*\]\(\)/g, "");
  // Fazla boşlukları temizle - tüm boş satırları tek satıra indir
  result = result.replace(/\n\s*\n+/g, "\n").trim();
  return result;
}

// Lightbox Modal Component
function ImageModal({
  image,
  onClose,
}: {
  image: ImageMatch;
  onClose: () => void;
}) {
  const handleDownload = async () => {
    try {
      const response = await fetch(
        `/api/image-proxy?url=${encodeURIComponent(image.url)}`
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dalle-image-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Download error:", error);
      // Fallback: yeni sekmede aç
      window.open(image.url, "_blank");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="relative max-h-[90vh] max-w-[90vw]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Kapatma butonu */}
        <button
          onClick={onClose}
          className="absolute -top-12 right-0 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
        >
          <svg
            className="h-6 w-6"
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

        {/* Resim */}
        <Image
          src={image.url}
          alt={image.alt || "Generated image"}
          width={1024}
          height={1024}
          className="max-h-[80vh] w-auto rounded-2xl object-contain shadow-2xl"
          unoptimized
        />

        {/* İndirme butonu */}
        <div className="mt-4 flex justify-center gap-3">
          <button
            onClick={handleDownload}
            className="flex items-center gap-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:shadow-xl hover:scale-105"
          >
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
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            İndir
          </button>
          <a
            href={image.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
          >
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
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
            Yeni Sekmede Aç
          </a>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ChatMessage({ message }: { message: WsPayload }) {
  const bubbleTone =
    toneMap[message.type] ?? "bg-white/60 text-slate-900 border-white/70";
  const isUser = message.type === "user";

  const images = extractImages(message.content);
  const textContent = removeImages(message.content);

  const [loadingImages, setLoadingImages] = useState<Set<string>>(
    new Set(images.map((i) => i.url))
  );
  const [errorImages, setErrorImages] = useState<Set<string>>(new Set());
  const [selectedImage, setSelectedImage] = useState<ImageMatch | null>(null);

  const handleImageLoad = (url: string) => {
    setLoadingImages((prev) => {
      const next = new Set(prev);
      next.delete(url);
      return next;
    });
  };

  const handleImageError = (url: string) => {
    setLoadingImages((prev) => {
      const next = new Set(prev);
      next.delete(url);
      return next;
    });
    setErrorImages((prev) => new Set(prev).add(url));
  };

  return (
    <>
      <div
        className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}
      >
        <div
          className={`flex max-w-[78%] flex-col gap-3 ${
            isUser ? "items-end text-right" : "items-start"
          }`}
        >
          {/* Metin içeriği - Markdown ile render */}
          {textContent && (
            <div
              className={`rounded-[32px] px-5 py-3 text-base leading-relaxed ${bubbleTone} prose prose-slate prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-strong:text-inherit prose-headings:text-inherit prose-headings:font-semibold`}
            >
              <ReactMarkdown>{textContent}</ReactMarkdown>
            </div>
          )}

          {/* Resimler */}
          {images.length > 0 && (
            <div className="flex flex-col gap-2">
              {images.map((img, index) => (
                <div
                  key={index}
                  className="group relative overflow-hidden rounded-2xl border border-white/40 shadow-lg cursor-pointer transition hover:shadow-xl"
                  onClick={() => setSelectedImage(img)}
                >
                  {loadingImages.has(img.url) && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/80 backdrop-blur-sm">
                      <div className="flex flex-col items-center gap-2">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
                        <span className="text-xs text-slate-500">
                          Görsel yükleniyor...
                        </span>
                      </div>
                    </div>
                  )}
                  {errorImages.has(img.url) ? (
                    <div className="flex h-48 w-full items-center justify-center bg-slate-100 text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-sm">Görsel yüklenemedi</span>
                        <a
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-purple-500 underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          URL&apos;yi aç
                        </a>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Image
                        src={img.url}
                        alt={img.alt || `Generated image ${index + 1}`}
                        width={512}
                        height={512}
                        className="max-h-[300px] w-auto max-w-full rounded-2xl object-contain transition group-hover:scale-[1.02]"
                        onLoad={() => handleImageLoad(img.url)}
                        onError={() => handleImageError(img.url)}
                        unoptimized
                      />
                      {/* Hover overlay */}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/20 group-hover:opacity-100">
                        <div className="rounded-full bg-white/90 p-3 shadow-lg">
                          <svg
                            className="h-6 w-6 text-slate-700"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"
                            />
                          </svg>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {selectedImage && (
          <ImageModal
            image={selectedImage}
            onClose={() => setSelectedImage(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
