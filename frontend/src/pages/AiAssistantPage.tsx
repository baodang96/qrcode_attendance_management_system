import { FormEvent, useEffect, useRef, useState } from "react";
import { aiService, AiConversation, AiMessage } from "../services/aiService";

const isProcessing = (status: string | null) =>
  ["QUEUED", "RUNNING"].includes(status ?? "");

export default function AiAssistantPage() {
  const [items, setItems] = useState<AiConversation[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [filter, setFilter] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [text, setText] = useState("");
  const [runId, setRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string | null>(null);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const current = items.find((item) => item.id === active);
  const filteredItems = items.filter((item) => item.status === filter);

  const loadList = async () => {
    const list = await aiService.list();
    setItems(list);
    return list;
  };

  const loadDetail = async (id: number) => {
    const detail = await aiService.detail(id);
    setMessages(detail.messages);
  };

  useEffect(() => {
    loadList()
      .then((list) => {
        const first = list.find((item) => item.status === "ACTIVE");
        if (first) setActive(first.id);
      })
      .catch(() => setError("Không thể tải danh sách hội thoại."));
  }, []);

  useEffect(() => {
    if (!active) {
      setMessages([]);
      return;
    }
    setRunId(null);
    setRunStatus(null);
    setError("");
    loadDetail(active).catch(() => setError("Không thể tải lịch sử hội thoại."));
  }, [active]);

  useEffect(() => {
    const first = items.find((item) => item.status === filter);
    if (!current || current.status !== filter) setActive(first?.id ?? null);
  }, [filter]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, runStatus]);

  useEffect(() => {
    if (!runId || !isProcessing(runStatus)) return;
    const timer = window.setInterval(async () => {
      try {
        const run = await aiService.run(runId);
        setRunStatus(run.status);
        if (["SUCCEEDED", "FAILED", "CANCELLED"].includes(run.status)) {
          window.clearInterval(timer);
          if (active) await loadDetail(active);
          await loadList();
          if (run.status === "FAILED") {
            setError(run.errorMessage || "AI xử lý thất bại.");
          }
        }
      } catch {
        window.clearInterval(timer);
        setError("Mất kết nối khi kiểm tra kết quả. Bạn có thể tải lại trang.");
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [runId, runStatus, active]);

  const create = async () => {
    try {
      const conversation = await aiService.create();
      setItems((value) => [conversation, ...value]);
      setFilter("ACTIVE");
      setActive(conversation.id);
      setMessages([]);
      setError("");
    } catch {
      setError("Không thể tạo hội thoại mới.");
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || isProcessing(runStatus) || current?.status === "ARCHIVED") return;
    setError("");
    let id = active;
    if (!id) {
      const conversation = await aiService.create();
      id = conversation.id;
      setActive(id);
      setItems((value) => [conversation, ...value]);
    }
    const content = text.trim();
    setText("");
    setMessages((value) => [
      ...value,
      { id: -Date.now(), role: "USER", content, status: "COMPLETED", createdAt: new Date().toISOString() },
    ]);
    try {
      const accepted = await aiService.send(id, content);
      setRunId(accepted.runId);
      setRunStatus(accepted.status);
    } catch {
      setText(content);
      setError("Không thể gửi câu hỏi. Hãy thử lại.");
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

  const rename = async (conversation: AiConversation) => {
    const title = window.prompt("Nhập tên mới cho hội thoại", conversation.title);
    if (!title?.trim()) return;
    try {
      const updated = await aiService.update(conversation.id, { title: title.trim() });
      setItems((value) => value.map((item) => (item.id === updated.id ? updated : item)));
    } catch {
      setError("Không thể đổi tên hội thoại.");
    }
  };

  const changeStatus = async (
    conversation: AiConversation,
    status: "ACTIVE" | "ARCHIVED",
  ) => {
    if (conversation.id === active && isProcessing(runStatus)) {
      setError("Hãy chờ AI trả lời hoặc hủy lượt xử lý trước khi lưu trữ.");
      return;
    }
    try {
      const updated = await aiService.update(conversation.id, { status });
      const nextItems = items.map((item) => (item.id === updated.id ? updated : item));
      setItems(nextItems);
      if (conversation.id === active) {
        setActive(nextItems.find((item) => item.status === filter)?.id ?? null);
      }
    } catch {
      setError(status === "ARCHIVED" ? "Không thể lưu trữ hội thoại." : "Không thể khôi phục hội thoại.");
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("Xóa vĩnh viễn hội thoại này?")) return;
    try {
      await aiService.remove(id);
      const next = items.filter((item) => item.id !== id);
      setItems(next);
      if (active === id) setActive(next.find((item) => item.status === filter)?.id ?? null);
    } catch {
      setError("Không thể xóa hội thoại.");
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-72px)] max-w-7xl gap-4 p-4">
      <aside className="hidden w-80 flex-col rounded-2xl bg-white p-3 shadow-sm md:flex">
        <button type="button" onClick={create} className="mb-3 rounded-xl bg-[#0055c9] px-4 py-3 font-semibold text-white focus-visible:outline focus-visible:outline-2">+ Hội thoại mới</button>
        <div className="mb-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button type="button" onClick={() => setFilter("ACTIVE")} className={`rounded-lg px-2 py-2 ${filter === "ACTIVE" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>Đang hoạt động</button>
          <button type="button" onClick={() => setFilter("ARCHIVED")} className={`rounded-lg px-2 py-2 ${filter === "ARCHIVED" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}>Đã lưu trữ</button>
        </div>
        <div className="overflow-y-auto">
          {filteredItems.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Không có hội thoại.</p>}
          {filteredItems.map((conversation) => (
            <div key={conversation.id} className={`mb-1 rounded-xl p-2 ${active === conversation.id ? "bg-blue-50" : "hover:bg-slate-50"}`}>
              <button type="button" onClick={() => setActive(conversation.id)} className="block w-full truncate px-1 py-1 text-left text-sm font-medium text-slate-700">{conversation.title}</button>
              <div className="mt-1 flex gap-3 px-1 text-[11px]">
                <button type="button" onClick={() => rename(conversation)} className="text-blue-700 hover:underline">Đổi tên</button>
                <button type="button" onClick={() => changeStatus(conversation, conversation.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE")} className="text-amber-700 hover:underline">{conversation.status === "ACTIVE" ? "Lưu trữ" : "Khôi phục"}</button>
                <button type="button" onClick={() => remove(conversation.id)} className="text-red-600 hover:underline">Xóa</button>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
        <header className="flex items-start justify-between border-b px-5 py-4">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold text-slate-800">{current?.title ?? "Trợ lý AI Điểm danh"}</h1>
            <p className="text-xs text-slate-500">Nội dung AI chỉ mang tính hỗ trợ; hãy kiểm tra nguồn trước khi sử dụng.</p>
          </div>
          {current?.status === "ARCHIVED" && <span className="ml-3 shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">Đã lưu trữ</span>}
        </header>

        <div className="flex-1 overflow-y-auto bg-slate-50 p-4 md:p-6">
          {!messages.length && (
            <div className="mx-auto mt-20 max-w-md text-center text-slate-500">
              <p className="font-semibold text-slate-700">Bạn cần hỗ trợ điều gì?</p>
              <p className="mt-2 text-sm">Hãy hỏi về cách điểm danh QR, PIN, GPS hoặc dữ liệu chuyên cần.</p>
            </div>
          )}
          {messages.map((message) => (
            <div key={message.id} className={`mb-4 flex ${message.role === "USER" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${message.role === "USER" ? "bg-[#0055c9] text-white" : "border bg-white text-slate-800"}`}>
                {message.content}
                <div className={`mt-1 text-[10px] ${message.role === "USER" ? "text-blue-100" : "text-slate-400"}`}>{new Date(message.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            </div>
          ))}
          {isProcessing(runStatus) && (
            <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />AI đang trả lời…
              <button type="button" onClick={async () => { if (runId) setRunStatus((await aiService.cancel(runId)).status); }} className="ml-2 text-red-600 underline">Hủy</button>
            </div>
          )}
          {error && (
            <div role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
              <p>{error}</p>
              {runStatus === "FAILED" && <button type="button" onClick={retry} className="mt-2 font-bold underline">Thử lại</button>}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={send} className="flex gap-2 border-t p-3 md:p-4">
          <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} rows={2} disabled={current?.status === "ARCHIVED"} placeholder={current?.status === "ARCHIVED" ? "Khôi phục hội thoại để tiếp tục chat" : "Nhập câu hỏi…"} className="min-h-[48px] flex-1 resize-none rounded-xl border px-4 py-3 focus:border-blue-500 focus:outline-none disabled:bg-slate-100" onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
          <button type="submit" disabled={!text.trim() || isProcessing(runStatus) || current?.status === "ARCHIVED"} className="rounded-xl bg-[#0055c9] px-5 font-semibold text-white disabled:opacity-50">Gửi</button>
        </form>
      </section>
    </div>
  );
}
