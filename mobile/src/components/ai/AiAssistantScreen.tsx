import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import {
  aiService,
  AiConversation,
  AiConversationStatus,
  AiMessage,
  AiRunStatus,
} from '@/services/aiService';

const isProcessing = (status: AiRunStatus | null) =>
  status === 'QUEUED' || status === 'RUNNING';

function httpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object' || !('response' in error)) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

export default function AiAssistantScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const listRef = useRef<FlatList<AiMessage>>(null);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState('');
  const [runId, setRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<AiRunStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState<AiConversationStatus>('ACTIVE');
  const [renameVisible, setRenameVisible] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameTargetId, setRenameTargetId] = useState<number | null>(null);

  const current = conversations.find((item) => item.id === conversationId);

  const handleRequestError = useCallback(
    async (requestError: unknown, fallback: string) => {
      const status = httpStatus(requestError);
      if (status === 401 || status === 403) {
        await logout();
        Alert.alert(
          'Phiên đăng nhập đã hết hạn',
          'Vui lòng đăng nhập lại để tiếp tục sử dụng Trợ lý AI.'
        );
        router.replace('/login' as any);
        return;
      }
      setError(status ? `${fallback} (HTTP ${status})` : fallback);
    },
    [logout, router]
  );

  const refreshConversations = useCallback(async () => {
    const list = await aiService.list();
    setConversations(list);
    return list;
  }, []);

  const loadConversation = useCallback(async (id: number) => {
    setLoading(true);
    setError('');
    try {
      const detail = await aiService.detail(id);
      setConversationId(id);
      setMessages(detail.messages);
      setRunId(null);
      setRunStatus(null);
      setDrawerVisible(false);
    } catch (requestError) {
      await handleRequestError(requestError, 'Không thể tải lịch sử hội thoại.');
    } finally {
      setLoading(false);
    }
  }, [handleRequestError]);

  const createConversation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const conversation = await aiService.create();
      setConversations((items) => [conversation, ...items]);
      setConversationId(conversation.id);
      setMessages([]);
      setRunId(null);
      setRunStatus(null);
      setDrawerVisible(false);
    } catch (requestError) {
      await handleRequestError(requestError, 'Không thể tạo hội thoại mới.');
    } finally {
      setLoading(false);
    }
  }, [handleRequestError]);

  useEffect(() => {
    const initialize = async () => {
      try {
        const list = await refreshConversations();
        const first = list.find((item) => item.status === 'ACTIVE');
        if (first) await loadConversation(first.id);
        else await createConversation();
      } catch (requestError) {
        setLoading(false);
        await handleRequestError(requestError, 'Không thể mở Trợ lý AI. Vui lòng kiểm tra kết nối.');
      }
    };
    initialize();
  }, [createConversation, handleRequestError, loadConversation, refreshConversations]);

  useEffect(() => {
    if (!runId || !isProcessing(runStatus)) return;
    let cancelled = false;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const run = await aiService.run(runId);
        if (cancelled) return;
        setRunStatus(run.status);
        if (isProcessing(run.status)) return;
        clearInterval(timer);
        if (conversationId) {
          const detail = await aiService.detail(conversationId);
          if (!cancelled) setMessages(detail.messages);
        }
        await refreshConversations();
        if (run.status === 'FAILED') {
          setError(run.errorMessage || 'AI không thể xử lý câu hỏi.');
        }
      } catch (requestError) {
        if (!cancelled) await handleRequestError(requestError, 'Mất kết nối khi chờ phản hồi từ AI.');
        clearInterval(timer);
      } finally {
        polling = false;
      }
    };
    const timer = setInterval(poll, 1200);
    poll();
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [conversationId, handleRequestError, refreshConversations, runId, runStatus]);

  useEffect(() => {
    if (messages.length > 0) {
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    }
  }, [messages, runStatus]);

  const send = async () => {
    const content = input.trim();
    if (!content || !conversationId || sending || isProcessing(runStatus) || current?.status === 'ARCHIVED') return;
    setInput('');
    setError('');
    setSending(true);
    setMessages((items) => [
      ...items,
      {
        id: -Date.now(),
        role: 'USER',
        content,
        status: 'COMPLETED',
        createdAt: new Date().toISOString(),
      },
    ]);
    try {
      const accepted = await aiService.send(conversationId, content);
      setRunId(accepted.runId);
      setRunStatus(accepted.status);
    } catch (requestError) {
      setInput(content);
      await handleRequestError(requestError, 'Không thể gửi câu hỏi. Vui lòng thử lại.');
    } finally {
      setSending(false);
    }
  };

  const retry = async () => {
    if (!runId || runStatus !== 'FAILED') return;
    setError('');
    try {
      setRunStatus((await aiService.retry(runId)).status);
    } catch (requestError) {
      await handleRequestError(requestError, 'Không thể thử lại lượt xử lý.');
    }
  };

  const cancelRun = async () => {
    if (!runId) return;
    try {
      setRunStatus((await aiService.cancel(runId)).status);
    } catch (requestError) {
      await handleRequestError(requestError, 'Không thể hủy lượt xử lý.');
    }
  };

  const saveRename = async () => {
    if (!renameTargetId || !renameValue.trim()) return;
    try {
      const updated = await aiService.update(renameTargetId, { title: renameValue.trim() });
      setConversations((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      setRenameVisible(false);
    } catch (requestError) {
      await handleRequestError(requestError, 'Không thể đổi tên hội thoại.');
    }
  };

  const changeStatus = async (conversation: AiConversation) => {
    if (conversation.id === conversationId && isProcessing(runStatus)) {
      setError('Hãy hủy hoặc chờ AI trả lời trước khi lưu trữ.');
      return;
    }
    const status: AiConversationStatus = conversation.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    try {
      const updated = await aiService.update(conversation.id, { status });
      const list = conversations.map((item) => (item.id === updated.id ? updated : item));
      setConversations(list);
      if (conversation.id === conversationId && status === 'ARCHIVED') {
        const next = list.find((item) => item.status === 'ACTIVE');
        if (next) await loadConversation(next.id);
        else await createConversation();
      }
    } catch (requestError) {
      await handleRequestError(
        requestError,
        status === 'ARCHIVED' ? 'Không thể lưu trữ hội thoại.' : 'Không thể khôi phục hội thoại.'
      );
    }
  };

  const removeConversation = (conversation: AiConversation) => {
    Alert.alert('Xóa hội thoại', 'Bạn có chắc muốn xóa vĩnh viễn hội thoại này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await aiService.remove(conversation.id);
            const list = conversations.filter((item) => item.id !== conversation.id);
            setConversations(list);
            if (conversation.id === conversationId) {
              const next = list.find((item) => item.status === 'ACTIVE');
              if (next) await loadConversation(next.id);
              else await createConversation();
            }
          } catch (requestError) {
            await handleRequestError(requestError, 'Không thể xóa hội thoại.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f0f4fc]" edges={['top', 'bottom']}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View className="flex-row items-center border-b border-blue-100 bg-[#0055c9] px-4 py-3">
          <TouchableOpacity onPress={() => router.back()} className="h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <Ionicons name="arrow-back" size={22} color="#ffffff" />
          </TouchableOpacity>
          <View className="ml-3 flex-1">
            <Text className="text-base font-extrabold text-white">Trợ lý AI Điểm danh</Text>
            <Text className="text-xs text-blue-100" numberOfLines={1}>{current?.title || 'Đang tải hội thoại...'}</Text>
          </View>
          <TouchableOpacity onPress={() => setDrawerVisible(true)} className="h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <Ionicons name="menu" size={22} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={createConversation} className="ml-2 h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <Ionicons name="add" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {current?.status === 'ARCHIVED' && (
          <View className="flex-row items-center justify-center bg-amber-100 px-4 py-2">
            <Ionicons name="archive-outline" size={15} color="#b45309" />
            <Text className="ml-2 text-xs font-bold text-amber-700">Hội thoại đã lưu trữ — chỉ đọc</Text>
          </View>
        )}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ flexGrow: 1, padding: 16, paddingBottom: 8 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-8">
              {loading ? (
                <ActivityIndicator size="large" color="#0055c9" />
              ) : (
                <>
                  <View className="h-16 w-16 items-center justify-center rounded-full bg-blue-100">
                    <Ionicons name="sparkles" size={30} color="#0055c9" />
                  </View>
                  <Text className="mt-4 text-center text-lg font-extrabold text-[#022448]">Tôi có thể giúp gì cho bạn?</Text>
                  <Text className="mt-2 text-center text-sm leading-5 text-slate-500">Hỏi về QR, PIN, GPS, số buổi nghỉ, điểm chuyên cần hoặc trạng thái cấm thi.</Text>
                </>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <View className={`mb-3 ${item.role === 'USER' ? 'items-end' : 'items-start'}`}>
              <View className={`max-w-[86%] rounded-2xl px-4 py-3 ${item.role === 'USER' ? 'rounded-br-md bg-[#0055c9]' : 'rounded-bl-md border border-slate-200 bg-white'}`}>
                <Text className={`text-sm leading-5 ${item.role === 'USER' ? 'text-white' : 'text-slate-800'}`}>{item.content}</Text>
                <Text className={`mt-1 text-[10px] ${item.role === 'USER' ? 'text-blue-100' : 'text-slate-400'}`}>
                  {new Date(item.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            </View>
          )}
          ListFooterComponent={
            <View>
              {isProcessing(runStatus) && (
                <View className="mb-3 flex-row items-center">
                  <ActivityIndicator size="small" color="#0055c9" />
                  <Text className="ml-2 text-xs text-slate-500">AI đang trả lời...</Text>
                  <TouchableOpacity onPress={cancelRun} className="ml-3"><Text className="text-xs font-bold text-red-600">Hủy</Text></TouchableOpacity>
                </View>
              )}
              {!!error && (
                <View className="mb-3 rounded-xl bg-red-50 p-3">
                  <Text className="text-xs leading-5 text-red-700">{error}</Text>
                  {runStatus === 'FAILED' && <TouchableOpacity onPress={retry} className="mt-1"><Text className="text-xs font-extrabold text-red-800 underline">Thử lại</Text></TouchableOpacity>}
                </View>
              )}
            </View>
          }
        />

        <View className="border-t border-slate-200 bg-white px-3 pb-2 pt-2">
          <Text className="mb-2 px-1 text-[10px] text-slate-400">AI chỉ mang tính hỗ trợ; hãy kiểm tra thông tin trước khi sử dụng.</Text>
          <View className="flex-row items-end">
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={current?.status === 'ARCHIVED' ? 'Khôi phục hội thoại để tiếp tục' : 'Nhập câu hỏi...'}
              placeholderTextColor="#94a3b8"
              multiline
              maxLength={2000}
              editable={!loading && current?.status !== 'ARCHIVED'}
              className="mr-2 max-h-28 min-h-12 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800"
            />
            <TouchableOpacity onPress={send} disabled={!input.trim() || sending || isProcessing(runStatus) || current?.status === 'ARCHIVED'} className={`h-12 w-12 items-center justify-center rounded-2xl ${!input.trim() || sending || isProcessing(runStatus) || current?.status === 'ARCHIVED' ? 'bg-blue-200' : 'bg-[#0055c9]'}`}>
              {sending ? <ActivityIndicator size="small" color="#ffffff" /> : <Ionicons name="send" size={20} color="#ffffff" />}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={drawerVisible} animationType="slide" transparent onRequestClose={() => setDrawerVisible(false)}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setDrawerVisible(false)}>
          <Pressable className="max-h-[82%] rounded-t-3xl bg-white px-4 pb-8 pt-4" onPress={(event) => event.stopPropagation()}>
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-extrabold text-[#022448]">Lịch sử hội thoại</Text>
              <TouchableOpacity onPress={() => setDrawerVisible(false)}><Ionicons name="close" size={24} color="#64748b" /></TouchableOpacity>
            </View>
            <View className="mb-3 flex-row rounded-xl bg-slate-100 p-1">
              {(['ACTIVE', 'ARCHIVED'] as AiConversationStatus[]).map((status) => (
                <TouchableOpacity key={status} onPress={() => setDrawerFilter(status)} className={`flex-1 rounded-lg py-2 ${drawerFilter === status ? 'bg-white shadow-sm' : ''}`}>
                  <Text className={`text-center text-xs font-bold ${drawerFilter === status ? 'text-[#0055c9]' : 'text-slate-500'}`}>{status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã lưu trữ'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <FlatList
              data={conversations.filter((item) => item.status === drawerFilter)}
              keyExtractor={(item) => String(item.id)}
              ListEmptyComponent={<Text className="py-10 text-center text-sm text-slate-400">Không có hội thoại.</Text>}
              renderItem={({ item }) => (
                <View className={`mb-2 rounded-2xl border p-3 ${item.id === conversationId ? 'border-blue-300 bg-blue-50' : 'border-slate-100 bg-slate-50'}`}>
                  <TouchableOpacity onPress={() => loadConversation(item.id)}><Text className="text-sm font-bold text-slate-800" numberOfLines={1}>{item.title}</Text><Text className="mt-1 text-[10px] text-slate-400">{new Date(item.updatedAt).toLocaleDateString('vi-VN')}</Text></TouchableOpacity>
                  <View className="mt-3 flex-row border-t border-slate-200 pt-2">
                    <TouchableOpacity onPress={() => { setRenameTargetId(item.id); setRenameValue(item.title); setRenameVisible(true); }} className="mr-5"><Text className="text-xs font-bold text-blue-700">Đổi tên</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => changeStatus(item)} className="mr-5"><Text className="text-xs font-bold text-amber-700">{item.status === 'ACTIVE' ? 'Lưu trữ' : 'Khôi phục'}</Text></TouchableOpacity>
                    <TouchableOpacity onPress={() => removeConversation(item)}><Text className="text-xs font-bold text-red-600">Xóa</Text></TouchableOpacity>
                  </View>
                </View>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={renameVisible} animationType="fade" transparent onRequestClose={() => setRenameVisible(false)}>
        <View className="flex-1 items-center justify-center bg-black/40 px-6">
          <View className="w-full rounded-3xl bg-white p-5">
            <Text className="text-lg font-extrabold text-[#022448]">Đổi tên hội thoại</Text>
            <TextInput value={renameValue} onChangeText={setRenameValue} maxLength={200} autoFocus className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800" />
            <View className="mt-4 flex-row justify-end">
              <TouchableOpacity onPress={() => setRenameVisible(false)} className="px-4 py-3"><Text className="font-bold text-slate-500">Hủy</Text></TouchableOpacity>
              <TouchableOpacity onPress={saveRename} disabled={!renameValue.trim()} className="ml-2 rounded-xl bg-[#0055c9] px-5 py-3 disabled:opacity-40"><Text className="font-bold text-white">Lưu</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
