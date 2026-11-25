import { FormEvent, useEffect, useRef, useState } from "react";
import { aiService, AiMessage } from "../services/aiService";

export default function AiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || conversationId) return;

    const initialize = async () => {
      setLoading(true);
      setError("");
      try {
        const conversations = await aiService.list();
        const conversation = conversations[0] ?? (await aiService.create());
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
    if (!runId || !["QUEUED", "RUNNING"].includes(runStatus ?? "")) return;

    const timer = window.setInterval(async () => {
      try {
        const run = await aiService.run(runId);
        setRunStatus(run.status);
        if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(run.status)) {
          window.clearInterval(timer);
          if (conversationId) {
            setMessages((await aiService.detail(conversationId)).messages);
          }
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
    if (
      !content ||
      !conversationId ||
      ["QUEUED", "RUNNING"].includes(runStatus ?? "")
    )
      return;

    setInput("");
    setError("");
    setMessages((current) => [
      ...current,
      {
        id: -Date.now(),
        role: "USER",
        content,
        status: "COMPLETED",
        createdAt: new Date().toISOString(),
      },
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
      setConversationId(conversation.id);
      setMessages([]);
      setRunId(null);
      setRunStatus(null);
      setError("");
    } catch {
      setError("Không thể tạo hội thoại mới.");
    } finally {
      setLoading(false);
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

  return (
    <div className="fixed bottom-5 right-5 z-50 sm:bottom-7 sm:right-7">
      {open && (
        <section
          aria-label="Cửa sổ Trợ lý AI"
          className="absolute bottom-[72px] right-0 flex h-[min(600px,calc(100vh-120px))] w-[calc(100vw-40px)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_24px_70px_rgba(2,36,72,0.28)]"
        >
          <header className="flex items-center justify-between bg-gradient-to-r from-[#003f9e] to-[#3564e8] px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                <RobotIcon className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Trợ lý AI Điểm danh</h2>
                <p className="flex items-center gap-1.5 text-[11px] text-blue-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Đang hoạt động
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              <HeaderButton label="Tạo hội thoại mới" onClick={newConversation}>
                <PlusIcon />
              </HeaderButton>
              <HeaderButton label="Đóng cửa sổ" onClick={() => setOpen(false)}>
                <CloseIcon />
              </HeaderButton>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto bg-slate-50 p-4">
            {loading && (
              <p className="py-10 text-center text-sm text-slate-500">
                Đang tải hội thoại…
              </p>
            )}
            {!loading && messages.length === 0 && (
              <div className="py-8 text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-[#0055c9]">
                  <RobotIcon className="h-7 w-7" />
                </span>
                <p className="font-semibold text-slate-800">
                  Xin chào! Tôi có thể giúp gì cho bạn?
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Hãy hỏi về QR, PIN, GPS hoặc quy trình điểm danh.
                </p>
              </div>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={`mb-3 flex ${message.role === "USER" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.role === "USER" ? "rounded-br-md bg-[#0055c9] text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {["QUEUED", "RUNNING"].includes(runStatus ?? "") && (
              <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />
                AI đang trả lời…
                <button
                  type="button"
                  onClick={cancel}
                  className="font-semibold text-red-600 hover:underline"
                >
                  Hủy
                </button>
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="mb-3 rounded-xl bg-red-50 p-3 text-xs text-red-700"
              >
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={send}
            className="border-t border-slate-100 bg-white p-3"
          >
            <p className="mb-2 text-[10px] text-slate-400">
              Nội dung AI chỉ mang tính hỗ trợ, hãy kiểm tra trước khi sử dụng.
            </p>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={2000}
                rows={1}
                disabled={loading}
                placeholder="Nhập câu hỏi…"
                className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={
                  loading ||
                  !input.trim() ||
                  ["QUEUED", "RUNNING"].includes(runStatus ?? "")
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0055c9] text-white hover:bg-[#003f9e] disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Gửi câu hỏi"
              >
                <SendIcon />
              </button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        aria-label={open ? "Đóng Trợ lý AI" : "Mở Trợ lý AI"}
        onClick={() => setOpen((current) => !current)}
        className="relative flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#3564e8] to-[#003f9e] text-white shadow-[0_10px_30px_rgba(0,63,158,0.4)] transition duration-200 hover:-translate-y-1 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 sm:h-16 sm:w-16"
      >
        {open ? <CloseIcon /> : <RobotIcon className="h-8 w-8" />}
        {!open && (
          <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />
        )}
      </button>
    </div>
  );
}

function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-lg p-2 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      {children}
    </button>
  );
}

function RobotIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 4V2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect
        x="4"
        y="5"
        width="16"
        height="14"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="9" cy="11" r="1.2" fill="currentColor" />
      <circle cx="15" cy="11" r="1.2" fill="currentColor" />
      <path
        d="M9 15c1.8 1.2 4.2 1.2 6 0"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m6 6 12 12M18 6 6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m4 4 17 8-17 8 3-8-3-8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M7 12h14" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
