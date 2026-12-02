import api from "./api";
export type AiConversation = {
  id: number;
  title: string;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
};
export type AiMessage = {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  status: "COMPLETED" | "FAILED";
  createdAt: string;
};
export type AiConversationDetail = AiConversation & { messages: AiMessage[] };
export type AiRun = {
  id: string;
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  answer: AiMessage | null;
  errorCode?: string;
  errorMessage?: string;
};
export const aiService = {
  async list() {
    return (await api.get("/ai/conversations")).data
      .content as AiConversation[];
  },
  async create() {
    return (await api.post("/ai/conversations", {})).data as AiConversation;
  },
  async detail(id: number) {
    return (await api.get(`/ai/conversations/${id}`))
      .data as AiConversationDetail;
  },
  async update(
    id: number,
    changes: Partial<Pick<AiConversation, "title" | "status">>,
  ) {
    return (await api.patch(`/ai/conversations/${id}`, changes))
      .data as AiConversation;
  },
  async remove(id: number) {
    await api.delete(`/ai/conversations/${id}`);
  },
  async send(id: number, content: string) {
    return (
      await api.post(`/ai/conversations/${id}/messages`, {
        content,
        clientMessageId: crypto.randomUUID(),
      })
    ).data as { messageId: number; runId: string; status: string };
  },
  async run(id: string) {
    return (await api.get(`/ai/runs/${id}`)).data as AiRun;
  },
  async retry(id: string) {
    return (await api.post(`/ai/runs/${id}/retry`)).data as AiRun;
  },
  async cancel(id: string) {
    return (await api.post(`/ai/runs/${id}/cancel`)).data as AiRun;
  },
};
