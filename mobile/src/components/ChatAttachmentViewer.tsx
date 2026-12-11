import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { MessageAttachmentDto } from '@/types';
import messageService from '@/services/messageService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ChatAttachmentViewerProps {
  attachments: MessageAttachmentDto[];
  isMe: boolean;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeFileName(name: string, fallbackExt: string): string {
  const cleaned = (name || `file_${Date.now()}${fallbackExt}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_');
  return cleaned.length > 0 ? cleaned : `file_${Date.now()}${fallbackExt}`;
}

export default function ChatAttachmentViewer({
  attachments,
  isMe,
}: ChatAttachmentViewerProps) {
  const images = attachments.filter((a) => a.type === 'IMAGE');
  const pdfs = attachments.filter((a) => a.type === 'PDF');

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [downloadingIds, setDownloadingIds] = useState<Record<number, boolean>>({});
  const [urlOverrides, setUrlOverrides] = useState<
    Record<number, { viewUrl: string; downloadUrl: string }>
  >({});
  const lightboxListRef = useRef<FlatList<MessageAttachmentDto>>(null);

  if (attachments.length === 0) return null;

  const getViewUrl = (att: MessageAttachmentDto) =>
    urlOverrides[att.id]?.viewUrl || att.viewUrl;

  const getDownloadUrl = (att: MessageAttachmentDto) =>
    urlOverrides[att.id]?.downloadUrl || att.downloadUrl;

  const handleRefreshUrl = async (attId: number) => {
    try {
      const refreshed = await messageService.refreshAttachmentUrls(attId);
      setUrlOverrides((prev) => ({
        ...prev,
        [attId]: {
          viewUrl: refreshed.viewUrl,
          downloadUrl: refreshed.downloadUrl,
        },
      }));
      return refreshed;
    } catch {
      return null;
    }
  };

  const handleDownloadAndShare = async (att: MessageAttachmentDto) => {
    if (downloadingIds[att.id]) return;

    setDownloadingIds((prev) => ({ ...prev, [att.id]: true }));
    try {
      const ext = att.type === 'PDF' ? '.pdf' : '.jpg';
      const safeName = `${att.id}_${sanitizeFileName(att.fileName, ext)}`;
      const targetFile = new File(Paths.cache, safeName);

      let downloaded: File;
      try {
        downloaded = await File.downloadFileAsync(getDownloadUrl(att), targetFile, {
          idempotent: true,
        });
      } catch {
        const refreshed = await handleRefreshUrl(att.id);
        if (!refreshed?.downloadUrl) {
          throw new Error('Không thể làm mới liên kết tải tệp.');
        }
        downloaded = await File.downloadFileAsync(refreshed.downloadUrl, targetFile, {
          idempotent: true,
        });
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: att.contentType || (att.type === 'PDF' ? 'application/pdf' : 'image/jpeg'),
          dialogTitle: att.fileName,
          UTI: att.type === 'PDF' ? 'com.adobe.pdf' : undefined,
        });
      } else {
        Toast.show({
          type: 'info',
          text1: 'Đã tải tệp về bộ nhớ đệm',
          text2: att.fileName,
        });
      }
    } catch (err) {
      console.error('Failed to download attachment:', err);
      Toast.show({
        type: 'error',
        text1: 'Tải tệp thất bại',
        text2: 'Vui lòng thử lại sau.',
      });
    } finally {
      setDownloadingIds((prev) => ({ ...prev, [att.id]: false }));
    }
  };

  const handlePreviewPdf = async (pdf: MessageAttachmentDto) => {
    try {
      // Làm mới Presigned URL trước khi mở trình duyệt để tránh lỗi S3 403 khi URL hết hạn sau 60 phút
      const refreshed = await handleRefreshUrl(pdf.id);
      const url = refreshed?.viewUrl || getViewUrl(pdf);
      await WebBrowser.openBrowserAsync(url);
    } catch (err) {
      console.error('Failed to preview PDF:', err);
      Toast.show({
        type: 'error',
        text1: 'Không thể mở xem trước PDF',
        text2: 'Hãy thử tải tệp về để xem.',
      });
    }
  };

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
  };

  const handleLightboxScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (idx >= 0 && idx < images.length) {
      setLightboxIndex(idx);
    }
  };

  const navigateLightbox = (delta: number) => {
    if (lightboxIndex === null) return;
    const nextIdx = lightboxIndex + delta;
    if (nextIdx < 0 || nextIdx >= images.length) return;
    setLightboxIndex(nextIdx);
    lightboxListRef.current?.scrollToIndex({ index: nextIdx, animated: true });
  };

  const activeLightboxImage =
    lightboxIndex !== null && images[lightboxIndex] ? images[lightboxIndex] : null;

  return (
    <View className="mb-1.5">
      {/* IMAGES */}
      {images.length === 1 && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => openLightbox(0)}
          className="overflow-hidden rounded-xl mb-1.5"
        >
          <Image
            source={{ uri: getViewUrl(images[0]) }}
            style={{ width: 224, height: 180, borderRadius: 12 }}
            contentFit="cover"
            transition={200}
            onError={() => {
              if (!urlOverrides[images[0].id]) {
                handleRefreshUrl(images[0].id);
              }
            }}
          />
        </TouchableOpacity>
      )}

      {images.length > 1 && (
        <View
          style={{ width: 224 }}
          className="flex-row flex-wrap gap-1 mb-1.5"
        >
          {images.map((img, idx) => (
            <TouchableOpacity
              key={img.id ?? idx}
              activeOpacity={0.88}
              onPress={() => openLightbox(idx)}
              className="overflow-hidden rounded-lg"
            >
              <Image
                source={{ uri: getViewUrl(img) }}
                style={{ width: 110, height: 110, borderRadius: 8 }}
                contentFit="cover"
                transition={200}
                onError={() => {
                  if (!urlOverrides[img.id]) {
                    handleRefreshUrl(img.id);
                  }
                }}
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* PDF CARDS (Zalo-style) */}
      {pdfs.length > 0 && (
        <View className="gap-1.5" style={{ minWidth: 224 }}>
          {pdfs.map((pdf) => {
            const isDownloading = !!downloadingIds[pdf.id];
            return (
              <TouchableOpacity
                key={pdf.id}
                activeOpacity={0.85}
                onPress={() => handlePreviewPdf(pdf)}
                className={`flex-row items-center bg-white rounded-xl px-2.5 py-2 border ${
                  isMe ? 'border-blue-300/60' : 'border-gray-200'
                }`}
              >
                {/* Red PDF badge */}
                <View className="w-10 h-10 rounded-lg bg-red-50 border border-red-100 items-center justify-center mr-2.5">
                  <Ionicons name="document-text" size={20} color="#dc2626" />
                  <Text className="text-[8px] font-extrabold text-red-600 -mt-0.5">
                    PDF
                  </Text>
                </View>

                {/* File info */}
                <View className="flex-1 mr-2">
                  <Text
                    className="text-[13px] font-bold text-gray-800"
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {pdf.fileName}
                  </Text>
                  <Text className="text-[11px] text-gray-500 mt-0.5">
                    {formatFileSize(pdf.fileSize)} • Nhấn để xem
                  </Text>
                </View>

                {/* Download button */}
                <TouchableOpacity
                  onPress={() => handleDownloadAndShare(pdf)}
                  disabled={isDownloading}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center"
                >
                  {isDownloading ? (
                    <ActivityIndicator size="small" color="#0055c9" />
                  ) : (
                    <Ionicons name="arrow-down-outline" size={18} color="#0055c9" />
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* FULLSCREEN IMAGE LIGHTBOX MODAL */}
      <Modal
        visible={lightboxIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxIndex(null)}
      >
        <View className="flex-1 bg-black/95">
          {/* Top Bar */}
          <View className="flex-row items-center justify-between px-4 pt-12 pb-3">
            <Text className="text-white text-sm font-semibold">
              {lightboxIndex !== null ? `${lightboxIndex + 1} / ${images.length}` : ''}
            </Text>

            <TouchableOpacity
              onPress={() => setLightboxIndex(null)}
              className="w-10 h-10 rounded-full bg-white/15 items-center justify-center"
            >
              <Ionicons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Image Pager */}
          <View className="flex-1 justify-center">
            {lightboxIndex !== null && (
              <FlatList
                ref={lightboxListRef}
                data={images}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={lightboxIndex}
                getItemLayout={(_, index) => ({
                  length: SCREEN_WIDTH,
                  offset: SCREEN_WIDTH * index,
                  index,
                })}
                keyExtractor={(item, index) => item.id?.toString() || index.toString()}
                onMomentumScrollEnd={handleLightboxScrollEnd}
                renderItem={({ item }) => (
                  <View
                    style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.72 }}
                    className="items-center justify-center px-2"
                  >
                    <Image
                      source={{ uri: getViewUrl(item) }}
                      style={{ width: SCREEN_WIDTH - 16, height: SCREEN_HEIGHT * 0.7 }}
                      contentFit="contain"
                      transition={150}
                      onError={() => handleRefreshUrl(item.id)}
                    />
                  </View>
                )}
              />
            )}

            {/* Prev / Next Arrows */}
            {images.length > 1 && lightboxIndex !== null && lightboxIndex > 0 && (
              <TouchableOpacity
                onPress={() => navigateLightbox(-1)}
                className="absolute left-3 w-10 h-10 rounded-full bg-black/50 items-center justify-center"
              >
                <Ionicons name="chevron-back" size={24} color="#ffffff" />
              </TouchableOpacity>
            )}
            {images.length > 1 &&
              lightboxIndex !== null &&
              lightboxIndex < images.length - 1 && (
                <TouchableOpacity
                  onPress={() => navigateLightbox(1)}
                  className="absolute right-3 w-10 h-10 rounded-full bg-black/50 items-center justify-center"
                >
                  <Ionicons name="chevron-forward" size={24} color="#ffffff" />
                </TouchableOpacity>
              )}
          </View>

          {/* Bottom Bar: Download Image */}
          <View className="px-6 pb-10 pt-3 items-center">
            {activeLightboxImage && (
              <TouchableOpacity
                onPress={() => handleDownloadAndShare(activeLightboxImage)}
                disabled={!!downloadingIds[activeLightboxImage.id]}
                className="flex-row items-center bg-iuh-600 px-5 py-3 rounded-full"
              >
                {downloadingIds[activeLightboxImage.id] ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="download-outline" size={20} color="#ffffff" />
                )}
                <Text className="text-white font-semibold text-sm ml-2">
                  {downloadingIds[activeLightboxImage.id]
                    ? 'Đang tải...'
                    : 'Tải ảnh về'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
