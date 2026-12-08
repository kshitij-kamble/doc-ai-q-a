import {
  API_PREFIX,
  type Chat,
  type Document,
  type LoginRequest,
  type SignupRequest,
  type User,
} from '@doc-ai/shared';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_PREFIX}${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new ApiError(res.status, message ?? res.statusText);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const api = {
  /** The signed-in user, or `null` when there is no session. */
  async me(): Promise<User | null> {
    try {
      return (await call<{ user: User }>('GET', '/auth/me')).user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      throw err;
    }
  },
  signup: (body: SignupRequest) => call<{ user: User }>('POST', '/auth/signup', body),
  login: (body: LoginRequest) => call<{ user: User }>('POST', '/auth/login', body),
  logout: () => call<void>('POST', '/auth/logout'),
  documents: () => call<{ documents: Document[] }>('GET', '/documents'),
  createDocument: (title: string) => call<{ document: Document }>('POST', '/documents', { title }),
  chats: () => call<{ chats: Chat[] }>('GET', '/chats'),
  createChat: (title: string) => call<{ chat: Chat }>('POST', '/chats', { title }),
};
