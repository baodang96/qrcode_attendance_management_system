import { FormEvent, useEffect, useRef, useState } from "react";
import { aiService, AiConversation, AiMessage } from "../services/aiService";
export default function AiAssistantPage() {
  const [items, setItems] = useState<AiConversation[]>([]),
    [active, setActive] = useState<number | null>(null),
    [messages, setMessages] = useState<AiMessage[]>([]);
  const [text, setText] = useState(""),
    [runId, setRunId] = useState<string | null>(null),
    [runStatus, setRunStatus] = useState<string | null>(null),
    [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const loadList = async () => {
    const list = await aiService.list();
    setItems(list);
    if (active === null && list[0]) setActive(list[0].id);
  };
  const loadDetail = async (id: number) =>
    setMessages((await aiService.detail(id)).messages);
  useEffect(() => {
    loadList().catch(() => setError("Không thể tải danh sách hội thoại."));
  }, []);
  useEffect(() => {
    if (active)
      loadDetail(active).catch(() => setError("Không thể tải lịch sử."));
  }, [active]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, runStatus]);
  useEffect(() => {
    if (!runId || !["QUEUED", "RUNNING"].includes(runStatus || "")) return;
    const timer = setInterval(async () => {
      try {
        const run = await aiService.run(runId);
        setRunStatus(run.status);
        if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(run.status)) {
          clearInterval(timer);
          if (active) await loadDetail(active);
          await loadList();
          if (run.status === "FAILED")
            setError(run.errorMessage || "AI xử lý thất bại.");
        }
      } catch {
        setError("Mất kết nối khi kiểm tra kết quả. Bạn có thể tải lại trang.");
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [runId, runStatus, active]);
  const create = async () => {
    const c = await aiService.create();
    setItems((v) => [c, ...v]);
    setActive(c.id);
    setMessages([]);
    setError("");
  };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || ["QUEUED", "RUNNING"].includes(runStatus || "")) return;
    setError("");
    let id = active;
    if (!id) {
      const c = await aiService.create();
      id = c.id;
      setActive(id);
      setItems((v) => [c, ...v]);
    }
    const content = text.trim();
    setText("");
    setMessages((v) => [
      ...v,
      {
        id: -Date.now(),
        role: "USER",
        content,
        status: "COMPLETED",
        createdAt: new Date().toISOString(),
      },
    ]);
    try {
      const a = await aiService.send(id, content);
      setRunId(a.runId);
      setRunStatus(a.status);
    } catch {
      setError("Không thể gửi câu hỏi. Hãy thử lại.");
    }
  };
  const remove = async (id: number) => {
    if (!confirm("Xóa hội thoại này?")) return;
    await aiService.remove(id);
    const next = items.filter((x) => x.id !== id);
    setItems(next);
    setActive(next[0]?.id ?? null);
    setMessages([]);
  };
  return (
    <div className="mx-auto flex h-[calc(100vh-72px)] max-w-7xl gap-4 p-4">
      <aside className="hidden w-72 flex-col rounded-2xl bg-white p-3 shadow-sm md:flex">
        <button
          onClick={create}
          className="mb-3 rounded-xl bg-[#0055c9] px-4 py-3 font-semibold text-white focus-visible:outline focus-visible:outline-2"
        >
          + Hội thoại mới
        </button>
        <div className="overflow-y-auto">
          {items.map((c) => (
            <div
              key={c.id}
              className={`mb-1 flex rounded-xl ${active === c.id ? "bg-blue-50" : "hover:bg-slate-50"}`}
            >
              <button
                onClick={() => setActive(c.id)}
                className="min-w-0 flex-1 truncate px-3 py-3 text-left text-sm"
              >
                {c.title}
              </button>
              <button
                aria-label="Xóa hội thoại"
                onClick={() => remove(c.id)}
                className="px-3 text-slate-400 hover:text-red-600"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
        <header className="border-b px-5 py-4">
          <h1 className="text-lg font-bold text-slate-800">
            Trợ lý AI Điểm danh
          </h1>
          <p className="text-xs text-slate-500">
            Nội dung AI chỉ mang tính hỗ trợ; hãy kiểm tra nguồn trước khi sử
            dụng.
          </p>
        </header>
        <div className="flex-1 overflow-y-auto bg-slate-50 p-4 md:p-6">
          {!messages.length && (
            <div className="mx-auto mt-20 max-w-md text-center text-slate-500">
              <p className="font-semibold text-slate-700">
                Bạn cần hỗ trợ điều gì?
              </p>
              <p className="mt-2 text-sm">
                Hãy hỏi về cách điểm danh QR, PIN, GPS hoặc quy trình sử dụng hệ
                thống.
              </p>
            </div>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`mb-4 flex ${m.role === "USER" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === "USER" ? "bg-[#0055c9] text-white" : "border bg-white text-slate-800"}`}
              >
                {m.content}
                <div
                  className={`mt-1 text-[10px] ${m.role === "USER" ? "text-blue-100" : "text-slate-400"}`}
                >
                  {new Date(m.createdAt).toLocaleTimeString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          ))}
          {["QUEUED", "RUNNING"].includes(runStatus || "") && (
            <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />
              AI đang trả lời…{" "}
              <button
                onClick={async () => {
                  if (runId)
                    setRunStatus((await aiService.cancel(runId)).status);
                }}
                className="ml-2 text-red-600 underline"
              >
                Hủy
              </button>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t p-3 md:p-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            rows={2}
            placeholder="Nhập câu hỏi…"
            className="min-h-[48px] flex-1 resize-none rounded-xl border px-4 py-3 focus:border-blue-500 focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            disabled={
              !text.trim() || ["QUEUED", "RUNNING"].includes(runStatus || "")
            }
            className="rounded-xl bg-[#0055c9] px-5 font-semibold text-white disabled:opacity-50"
          >
            Gửi
          </button>
        </form>
      </section>
    </div>
  );
}
