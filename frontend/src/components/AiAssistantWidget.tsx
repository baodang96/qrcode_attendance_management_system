import { FormEvent, useEffect, useRef, useState } from "react";
import { aiService, AiConversation, AiMessage } from "../services/aiService";
import { useAuth } from "../contexts/AuthContext";

const isProcessing = (status: string | null) =>
  ["QUEUED", "RUNNING"].includes(status ?? "");

export default function AiAssistantWidget() {
  const { user } = useAuth();

  if (!user || user.role === "ADMIN") {
    return null;
  }

  return <AiAssistantWidgetContent />;
}

function AiAssistantWidgetContent() {
  const [open, setOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const refreshConversations = async () => {
    const list = await aiService.list();
    setConversations(list);
    return list;
  };

  const openConversation = async (id: number) => {
    setLoading(true);
    setError("");
    try {
      const detail = await aiService.detail(id);
      setConversationId(id);
      setMessages(detail.messages);
      setRunId(null);
      setRunStatus(null);
      setHistoryOpen(false);
    } catch {
      setError("Không thể tải lịch sử hội thoại.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || conversationId) return;
    const initialize = async () => {
      setLoading(true);
      setError("");
      try {
        const list = await refreshConversations();
        const conversation =
          list.find((item) => item.status === "ACTIVE") ??
          (await aiService.create());
        if (!list.some((item) => item.id === conversation.id)) {
          setConversations((current) => [conversation, ...current]);
        }
        const detail = await aiService.detail(conversation.id);
        setConversationId(conversation.id);
        setMessages(detail.messages);
      } catch {
        setError("Không thể mở Trợ lý AI. Vui lòng thử lại.");
      } finally {
        setLoading(false);
      }
    };
    initialize();
  }, [open, conversationId]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, messages, runStatus]);

  useEffect(() => {
    if (!runId || !isProcessing(runStatus)) return;
    const timer = window.setInterval(async () => {
      try {
        const run = await aiService.run(runId);
        setRunStatus(run.status);
        if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(run.status)) {
          window.clearInterval(timer);
          if (conversationId) {
            setMessages((await aiService.detail(conversationId)).messages);
          }
          await refreshConversations();
          if (run.status === "FAILED") {
            setError(run.errorMessage ?? "AI không thể xử lý câu hỏi.");
          }
        }
      } catch {
        setError("Mất kết nối khi chờ phản hồi từ AI.");
        window.clearInterval(timer);
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [runId, runStatus, conversationId]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || !conversationId || isProcessing(runStatus)) return;
    setInput("");
    setError("");
    setMessages((current) => [
      ...current,
      { id: -Date.now(), role: "USER", content, status: "COMPLETED", createdAt: new Date().toISOString() },
    ]);
    try {
      const accepted = await aiService.send(conversationId, content);
      setRunId(accepted.runId);
      setRunStatus(accepted.status);
    } catch {
      setInput(content);
      setError("Không thể gửi câu hỏi. Vui lòng thử lại.");
    }
  };

  const newConversation = async () => {
    setLoading(true);
    try {
      const conversation = await aiService.create();
      setConversations((current) => [conversation, ...current]);
      setConversationId(conversation.id);
      setMessages([]);
      setRunId(null);
      setRunStatus(null);
      setError("");
      setHistoryOpen(false);
    } catch {
      setError("Không thể tạo hội thoại mới.");
    } finally {
      setLoading(false);
    }
  };

  const renameCurrent = async () => {
    if (!conversationId) return;
    const current = conversations.find((item) => item.id === conversationId);
    const title = window.prompt("Nhập tên mới cho hội thoại", current?.title ?? "");
    if (!title?.trim()) return;
    try {
      const updated = await aiService.update(conversationId, { title: title.trim() });
      setConversations((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    } catch {
      setError("Không thể đổi tên hội thoại.");
    }
  };

  const archiveCurrent = async () => {
    if (!conversationId || isProcessing(runStatus)) return;
    try {
      await aiService.update(conversationId, { status: "ARCHIVED" });
      const list = await refreshConversations();
      const next = list.find((item) => item.status === "ACTIVE");
      if (next) await openConversation(next.id);
      else await newConversation();
    } catch {
      setError("Không thể lưu trữ hội thoại.");
    }
  };

  const retry = async () => {
    if (!runId || runStatus !== "FAILED") return;
    setError("");
    try {
      setRunStatus((await aiService.retry(runId)).status);
    } catch {
      setError("Không thể thử lại lượt xử lý.");
    }
  };

  const cancel = async () => {
    if (!runId) return;
    try {
      setRunStatus((await aiService.cancel(runId)).status);
    } catch {
      setError("Không thể hủy lượt xử lý.");
    }
  };

  const currentConversation = conversations.find((item) => item.id === conversationId);
  const activeConversations = conversations.filter((item) => item.status === "ACTIVE");

  return (
    <div className="fixed bottom-5 right-5 z-50 sm:bottom-7 sm:right-7">
      {open && (
        <section aria-label="Cửa sổ Trợ lý AI" className="absolute bottom-[72px] right-0 flex h-[min(620px,calc(100vh-120px))] w-[calc(100vw-40px)] max-w-[410px] flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_24px_70px_rgba(2,36,72,0.28)]">
          <header className="flex items-center justify-between bg-gradient-to-r from-[#003f9e] to-[#3564e8] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15"><RobotIcon className="h-6 w-6" /></span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold">Trợ lý AI Điểm danh</h2>
                <p className="truncate text-[11px] text-blue-100">{currentConversation?.title ?? "Đang hoạt động"}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <HeaderButton label="Lịch sử hội thoại" onClick={() => setHistoryOpen((value) => !value)}><HistoryIcon /></HeaderButton>
              <HeaderButton label="Tạo hội thoại mới" onClick={newConversation}><PlusIcon /></HeaderButton>
              <HeaderButton label="Đóng cửa sổ" onClick={() => setOpen(false)}><CloseIcon /></HeaderButton>
            </div>
          </header>

          {historyOpen && (
            <div className="max-h-64 overflow-y-auto border-b bg-white p-3 shadow-inner">
              <div className="mb-2 flex items-center justify-between">
                <strong className="text-xs text-slate-700">Hội thoại đang hoạt động</strong>
                <div className="flex gap-2 text-[11px]">
                  <button type="button" onClick={renameCurrent} className="text-blue-700 hover:underline">Đổi tên</button>
                  <button type="button" onClick={archiveCurrent} disabled={isProcessing(runStatus)} className="text-amber-700 hover:underline disabled:opacity-40">Lưu trữ</button>
                </div>
              </div>
              {activeConversations.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">Chưa có hội thoại.</p>
              ) : activeConversations.map((item) => (
                <button type="button" key={item.id} onClick={() => openConversation(item.id)} className={`mb-1 block w-full truncate rounded-lg px-3 py-2 text-left text-xs ${item.id === conversationId ? "bg-blue-50 font-semibold text-blue-800" : "text-slate-600 hover:bg-slate-50"}`}>{item.title}</button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto bg-slate-50 p-4">
            {loading && <p className="py-10 text-center text-sm text-slate-500">Đang tải hội thoại…</p>}
            {!loading && messages.length === 0 && (
              <div className="py-8 text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-[#0055c9]"><RobotIcon className="h-7 w-7" /></span>
                <p className="font-semibold text-slate-800">Xin chào! Tôi có thể giúp gì cho bạn?</p>
              </div>
            )}
            {messages.map((message) => (
              <div key={message.id} className={`mb-3 flex ${message.role === "USER" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.role === "USER" ? "rounded-br-md bg-[#0055c9] text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}>{message.role === "ASSISTANT" ? message.content.replace(/\*\*/g, "") : message.content}</div>
              </div>
            ))}
            {isProcessing(runStatus) && (
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />AI đang trả lời…<button type="button" onClick={cancel} className="font-semibold text-red-600 hover:underline">Hủy</button></div>
            )}
            {error && (
              <div role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                <p>{error}</p>
                {runStatus === "FAILED" && <button type="button" onClick={retry} className="mt-2 font-bold text-red-800 underline">Thử lại</button>}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={send} className="border-t border-slate-100 bg-white p-3">
            <p className="mb-2 text-[10px] text-slate-400">Nội dung AI chỉ mang tính hỗ trợ, hãy kiểm tra trước khi sử dụng.</p>
            <div className="flex items-end gap-2">
              <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} maxLength={2000} rows={1} disabled={loading} placeholder="Nhập câu hỏi…" className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-100" />
              <button type="submit" disabled={loading || !input.trim() || isProcessing(runStatus)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0055c9] text-white hover:bg-[#003f9e] disabled:cursor-not-allowed disabled:opacity-50" aria-label="Gửi câu hỏi"><SendIcon /></button>
            </div>
          </form>
        </section>
      )}

      <button type="button" aria-label={open ? "Đóng Trợ lý AI" : "Mở Trợ lý AI"} onClick={() => setOpen((current) => !current)} className="relative flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#3564e8] to-[#003f9e] text-white shadow-[0_10px_30px_rgba(0,63,158,0.4)] transition duration-200 hover:-translate-y-1 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 sm:h-16 sm:w-16">
        {open ? <CloseIcon /> : <RobotIcon className="h-8 w-8" />}
        {!open && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />}
      </button>
    </div>
  );
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded-lg p-2 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{children}</button>;
}

function RobotIcon({ className }: { className: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4V2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><rect x="4" y="5" width="16" height="14" rx="5" stroke="currentColor" strokeWidth="1.8"/><circle cx="9" cy="11" r="1.2" fill="currentColor"/><circle cx="15" cy="11" r="1.2" fill="currentColor"/><path d="M9 15c1.8 1.2 4.2 1.2 6 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>;
}
function CloseIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>; }
function PlusIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>; }
function HistoryIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>; }
function SendIcon() { return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m4 4 17 8-17 8 3-8-3-8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M7 12h14" stroke="currentColor" strokeWidth="1.8"/></svg>; }
