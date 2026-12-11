import { useEffect, useState } from 'react';
import chatService, { MessageAttachmentItem } from '../services/chatService';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ChatMessageAttachmentsProps {
  attachments?: MessageAttachmentItem[];
}

/**
 * Hiển thị danh sách tệp đính kèm (lưới ảnh + Lightbox phóng to/chuyển ảnh & thẻ PDF kiểu Zalo có nút tải về)
 * bên trong bong bóng tin nhắn trên Web.
 */
export default function ChatMessageAttachments({ attachments }: ChatMessageAttachmentsProps) {
  const [urlOverrides, setUrlOverrides] = useState<
    Record<number, { viewUrl: string; downloadUrl: string; refreshedAt: number }>
  >({});
  const [lastRefreshAttempt, setLastRefreshAttempt] = useState<Record<number, number>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  if (!attachments || attachments.length === 0) {
    return null;
  }

  const images = attachments.filter((a) => a.type === 'IMAGE');
  const pdfs = attachments.filter((a) => a.type === 'PDF');

  const getViewUrl = (att: MessageAttachmentItem) => urlOverrides[att.id]?.viewUrl || att.viewUrl;
  const getDownloadUrl = (att: MessageAttachmentItem) => urlOverrides[att.id]?.downloadUrl || att.downloadUrl;

  const handleRefreshUrl = async (att: MessageAttachmentItem, force = false) => {
    const now = Date.now();
    const lastAttempt = lastRefreshAttempt[att.id] || 0;
    // Cho phép thử làm mới lại sau 30 giây nếu không ép buộc (tránh vòng lặp onError nhưng vẫn hỗ trợ tab mở lâu > 60 phút)
    if (!force && now - lastAttempt < 30_000) return null;
    setLastRefreshAttempt((prev) => ({ ...prev, [att.id]: now }));
    try {
      const fresh = await chatService.refreshAttachmentUrls(att.id);
      if (fresh.viewUrl || fresh.downloadUrl) {
        setUrlOverrides((prev) => ({
          ...prev,
          [att.id]: { viewUrl: fresh.viewUrl, downloadUrl: fresh.downloadUrl, refreshedAt: Date.now() },
        }));
        return fresh;
      }
    } catch (err) {
      console.error('Không thể làm mới URL tệp đính kèm:', err);
    }
    return null;
  };

  const handleOpenPdfPreview = async (att: MessageAttachmentItem) => {
    // Luôn xin URL mới khi mở PDF để tránh lỗi 403 Request has expired nếu tab mở lâu hơn 60 phút
    const fresh = await handleRefreshUrl(att, true);
    const url = fresh?.viewUrl || getViewUrl(att);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownloadFile = async (e: React.MouseEvent, att: MessageAttachmentItem) => {
    e.stopPropagation();
    setDownloadingId(att.id);
    try {
      const fresh = await handleRefreshUrl(att, true);
      const url = fresh?.downloadUrl || getDownloadUrl(att);
      if (url) {
        const link = document.createElement('a');
        link.href = url;
        link.download = att.fileName || 'attachment';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } finally {
      setTimeout(() => setDownloadingId(null), 400);
    }
  };

  return (
    <div className="space-y-2 mb-1.5">
      {/* Lưới ảnh (1 ảnh hiển thị lớn; 2-5 ảnh hiển thị lưới 2 cột) */}
      {images.length > 0 && (
        <div
          className={
            images.length === 1
              ? 'overflow-hidden rounded-xl'
              : 'grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl'
          }
        >
          {images.map((img, idx) => {
            const isOddFirst = images.length > 1 && images.length % 2 === 1 && idx === 0;
            const src = getViewUrl(img);
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className={`group relative block overflow-hidden rounded-lg bg-slate-100 focus:outline-none ${
                  isOddFirst ? 'col-span-2' : ''
                }`}
                title="Bấm để xem ảnh lớn"
              >
                <img
                  src={src}
                  alt={img.fileName}
                  loading="lazy"
                  onError={() => handleRefreshUrl(img)}
                  className={`w-full object-cover transition-transform duration-200 group-hover:scale-[1.02] ${
                    images.length === 1 ? 'max-h-72 min-h-[120px]' : isOddFirst ? 'h-40' : 'h-32'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Danh sách thẻ file PDF (kiểu Zalo: icon PDF đỏ, tên file đậm, dung lượng, nút tải về bên phải) */}
      {pdfs.length > 0 && (
        <div className="space-y-1.5">
          {pdfs.map((pdf) => (
            <div
              key={pdf.id}
              onClick={() => handleOpenPdfPreview(pdf)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenPdfPreview(pdf);
                }
              }}
              title="Bấm để xem nhanh PDF"
              className="flex items-center gap-3 rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-slate-800 shadow-sm hover:border-blue-300 hover:bg-slate-50/80 transition-colors cursor-pointer min-w-[240px]"
            >
              {/* Icon PDF đỏ */}
              <div className="w-10 h-11 rounded-lg bg-gradient-to-br from-[#ff5f52] to-[#e11d48] flex items-center justify-center shrink-0 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-white/30 rounded-bl-sm" />
                <span className="text-[11px] font-extrabold tracking-wide text-white">PDF</span>
              </div>

              {/* Tên file & dung lượng */}
              <div className="flex-1 min-w-0 text-left">
                <p className="text-[13px] font-bold text-slate-900 truncate" title={pdf.fileName}>
                  {pdf.fileName}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                  <span>{formatFileSize(pdf.fileSize)}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-[#0055c9] font-medium">Bấm để xem</span>
                </p>
              </div>

              {/* Nút tải về */}
              <button
                type="button"
                onClick={(e) => handleDownloadFile(e, pdf)}
                disabled={downloadingId === pdf.id}
                title="Tải tệp PDF về máy"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 hover:text-[#0055c9] text-slate-600 flex items-center justify-center shrink-0 transition-colors"
              >
                {downloadingId === pdf.id ? (
                  <span className="w-4 h-4 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
                    />
                  </svg>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox xem ảnh toàn màn hình + chuyển qua lại + nút tải ảnh */}
      {lightboxIndex !== null && images[lightboxIndex] && (
        <ImageLightboxModal
          images={images}
          currentIndex={lightboxIndex}
          getViewUrl={getViewUrl}
          onRefreshImage={(img) => handleRefreshUrl(img)}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={setLightboxIndex}
          onDownload={(e, img) => handleDownloadFile(e, img)}
        />
      )}
    </div>
  );
}

interface ImageLightboxModalProps {
  images: MessageAttachmentItem[];
  currentIndex: number;
  getViewUrl: (att: MessageAttachmentItem) => string;
  onRefreshImage: (att: MessageAttachmentItem) => void;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  onDownload: (e: React.MouseEvent, att: MessageAttachmentItem) => void;
}

function ImageLightboxModal({
  images,
  currentIndex,
  getViewUrl,
  onRefreshImage,
  onClose,
  onChangeIndex,
  onDownload,
}: ImageLightboxModalProps) {
  const currentImage = images[currentIndex];
  const hasMultiple = images.length > 1;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasMultiple) {
        onChangeIndex((currentIndex - 1 + images.length) % images.length);
      }
      if (e.key === 'ArrowRight' && hasMultiple) {
        onChangeIndex((currentIndex + 1) % images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, images.length, hasMultiple, onClose, onChangeIndex]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Thanh công cụ trên cùng */}
      <div
        className="w-full max-w-5xl flex items-center justify-between text-white mb-3 px-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 pr-4">
          <p className="text-sm font-semibold truncate">{currentImage.fileName}</p>
          <p className="text-xs text-slate-300">
            {hasMultiple ? `Ảnh ${currentIndex + 1} / ${images.length} • ` : ''}
            {formatFileSize(currentImage.fileSize)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => onDownload(e, currentImage)}
            className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
              />
            </svg>
            <span>Tải ảnh về</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-base font-bold transition-colors"
            title="Đóng (Esc)"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Khung ảnh + nút chuyển trái/phải */}
      <div
        className="relative flex-1 w-full max-w-5xl flex items-center justify-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={() => onChangeIndex((currentIndex - 1 + images.length) % images.length)}
            className="absolute left-2 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
            title="Ảnh trước"
          >
            ‹
          </button>
        )}

        <img
          src={getViewUrl(currentImage)}
          alt={currentImage.fileName}
          onError={() => onRefreshImage(currentImage)}
          className="max-h-[80vh] max-w-full object-contain rounded-lg shadow-2xl select-none"
        />

        {hasMultiple && (
          <button
            type="button"
            onClick={() => onChangeIndex((currentIndex + 1) % images.length)}
            className="absolute right-2 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors"
            title="Ảnh tiếp theo"
          >
            ›
          </button>
        )}
      </div>
    </div>
  );
}
