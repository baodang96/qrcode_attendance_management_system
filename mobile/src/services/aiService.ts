import api from './api';

export type AiConversationStatus = 'ACTIVE' | 'ARCHIVED';
export type AiRunStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';

export interface AiConversation {
  id: number;
  title: string;
  status: AiConversationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  id: number;
  role: 'USER' | 'ASSISTANT';
  content: string;
  status: 'COMPLETED' | 'FAILED';
  createdAt: string;
}

export interface AiConversationDetail extends AiConversation {
  messages: AiMessage[];
}

export interface AiRun {
  id: string;
  status: AiRunStatus;
  answer: AiMessage | null;
  errorCode?: string;
  errorMessage?: string;
  attemptCount: number;
  createdAt: string;
  finishedAt?: string;
}

function createUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    const value = character === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export const aiService = {
  async list(): Promise<AiConversation[]> {
    const response = await api.get('/ai/conversations');
    return response.data?.content ?? [];
  },

  async create(): Promise<AiConversation> {
    const response = await api.post('/ai/conversations', {});
    return response.data;
  },

  async detail(id: number): Promise<AiConversationDetail> {
    const response = await api.get(`/ai/conversations/${id}`);
    return response.data;
  },

  async update(
    id: number,
    changes: Partial<Pick<AiConversation, 'title' | 'status'>>
  ): Promise<AiConversation> {
    const response = await api.patch(`/ai/conversations/${id}`, changes);
    return response.data;
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/ai/conversations/${id}`);
  },

  async send(
    id: number,
    content: string
  ): Promise<{ messageId: number; runId: string; status: AiRunStatus }> {
    const response = await api.post(`/ai/conversations/${id}/messages`, {
      content,
      clientMessageId: createUuid(),
    });
    return response.data;
  },

  async run(id: string): Promise<AiRun> {
    const response = await api.get(`/ai/runs/${id}`);
    return response.data;
  },

  async retry(id: string): Promise<AiRun> {
    const response = await api.post(`/ai/runs/${id}/retry`);
    return response.data;
  },

  async cancel(id: string): Promise<AiRun> {
    const response = await api.post(`/ai/runs/${id}/cancel`);
    return response.data;
  },
};

