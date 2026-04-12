import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  ActiveFocusApi,
  DeleteResponse,
  InterestApi,
  OrganizeThoughtRequest,
  ProfileApiResponse,
  ThoughtApi,
  TodoApi,
  WorkScheduleApi,
} from "./api-contract";
import Constants from 'expo-constants';

const apiUrl = Constants.expoConfig?.extra?.apiUrl;

const DEFAULT_API_URL = apiUrl ?? "http://localhost:3000";
const SESSION_STORAGE_KEY = "noiseless-api-session-v2";
export const API_URL_STORAGE_KEY = "noiseless-api-url-v1";

let _cachedApiUrl: string | null = null;

export interface SessionData {
  accessToken: string;
  user: { id: string; email: string; name?: string | null };
}

export async function getApiBaseUrl(): Promise<string> {
  if (_cachedApiUrl) return _cachedApiUrl;
  const stored = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
  _cachedApiUrl = stored ?? DEFAULT_API_URL;
  return _cachedApiUrl as string;
}

export async function setApiBaseUrl(url: string): Promise<void> {
  _cachedApiUrl = url;
  await AsyncStorage.setItem(API_URL_STORAGE_KEY, url);
}

interface ApiErrorPayload {
  message?: string | string[];
}

const toErrorMessage = (payload: ApiErrorPayload | null, fallback: string) => {
  if (!payload?.message) {
    return fallback;
  }

  if (Array.isArray(payload.message)) {
    return payload.message.join("\n");
  }

  return payload.message;
};

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let payload: ApiErrorPayload | null = null;

    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      payload = null;
    }

    throw new Error(toErrorMessage(payload, `HTTP ${response.status}`));
  }

  return (await response.json()) as T;
}

export async function getStoredSession(): Promise<SessionData | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
}

async function saveSession(session: SessionData): Promise<void> {
  await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
}

async function ensureSession(): Promise<SessionData> {
  const existing = await getStoredSession();
  if (!existing) {
    throw new Error("Sessão não autenticada. Faça login para continuar.");
  }

  return existing;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const session = await ensureSession();
  const base = await getApiBaseUrl();
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${session.accessToken}`);

  const response = await fetch(`${base}${path}`, {
    ...init,
    headers,
  });

  return parseJson<T>(response);
}

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, value);
    }
  }

  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const apiClient = {
  async login(email: string, password: string): Promise<SessionData> {
    const base = await getApiBaseUrl();
    const response = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const session = await parseJson<SessionData>(response);
    await saveSession(session);
    return session;
  },

  async register(payload: { email: string; password: string; name?: string }): Promise<SessionData> {
    const base = await getApiBaseUrl();
    const response = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const session = await parseJson<SessionData>(response);
    await saveSession(session);
    return session;
  },

  async getCurrentSession(): Promise<SessionData | null> {
    return getStoredSession();
  },

  async logout(): Promise<void> {
    await clearSession();
  },

  async getProfile(): Promise<ProfileApiResponse> {
    return apiFetch<ProfileApiResponse>("/profile");
  },

  async updateWorkSchedules(workSchedules: WorkScheduleApi[]): Promise<WorkScheduleApi[]> {
    return apiFetch<WorkScheduleApi[]>("/profile/work-schedules", {
      method: "PUT",
      body: JSON.stringify({ workSchedules }),
    });
  },

  async createInterest(payload: {
    title: string;
    category: string;
    colorCode?: string;
  }): Promise<InterestApi> {
    return apiFetch<InterestApi>("/interests", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listInterests(): Promise<InterestApi[]> {
    return apiFetch<InterestApi[]>("/interests");
  },

  async patchInterest(id: string, payload: Partial<InterestApi>): Promise<InterestApi | null> {
    return apiFetch<InterestApi | null>(`/interests/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async deleteInterest(id: string): Promise<DeleteResponse> {
    return apiFetch<DeleteResponse>(`/interests/${id}`, {
      method: "DELETE",
    });
  },

  async createFocus(payload: {
    interestId: string;
    weeklyObjective: string;
  }): Promise<ActiveFocusApi> {
    return apiFetch<ActiveFocusApi>("/foci", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listActiveFoci(): Promise<ActiveFocusApi[]> {
    return apiFetch<ActiveFocusApi[]>("/foci/active");
  },

  async patchFocus(
    id: string,
    payload: { weeklyObjective?: string; status?: "active" | "completed" | "canceled" },
  ): Promise<ActiveFocusApi | null> {
    return apiFetch<ActiveFocusApi | null>(`/foci/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async completeFocus(id: string): Promise<ActiveFocusApi | null> {
    return apiFetch<ActiveFocusApi | null>(`/foci/${id}/complete`, {
      method: "PATCH",
    });
  },

  async captureThought(content: string, activeFocusId?: string): Promise<ThoughtApi> {
    return apiFetch<ThoughtApi>("/thoughts/capture", {
      method: "POST",
      body: JSON.stringify({ content, activeFocusId }),
    });
  },

  async listThoughts(filters?: {
    status?: string;
    context?: string;
    interestId?: string;
  }): Promise<ThoughtApi[]> {
    return apiFetch<ThoughtApi[]>(`/thoughts${query(filters ?? {})}`);
  },

  async getInbox(): Promise<ThoughtApi[]> {
    return apiFetch<ThoughtApi[]>("/thoughts/inbox");
  },

  async organizeThought(
    id: string,
    payload: OrganizeThoughtRequest,
  ): Promise<{ thought?: ThoughtApi; todo?: TodoApi; deleted?: boolean } | null> {
    return apiFetch<{ thought?: ThoughtApi; todo?: TodoApi; deleted?: boolean } | null>(
      `/thoughts/${id}/organize`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },

  async patchThought(
    id: string,
    payload: Partial<Pick<ThoughtApi, "status" | "context" | "tags" | "interestId">>,
  ): Promise<ThoughtApi | null> {
    return apiFetch<ThoughtApi | null>(`/thoughts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async deleteThought(id: string): Promise<DeleteResponse> {
    return apiFetch<DeleteResponse>(`/thoughts/${id}`, {
      method: "DELETE",
    });
  },

  async createTodo(payload: {
    taskText: string;
    context?: "work" | "personal" | "study" | "project";
    tags?: string[];
    interestId?: string;
    dueDate?: string;
    noteId?: string;
  }): Promise<TodoApi> {
    return apiFetch<TodoApi>("/todos", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listTodos(filters?: {
    context?: "work" | "personal" | "study" | "project";
    interestId?: string;
    completed?: "true" | "false";
  }): Promise<TodoApi[]> {
    return apiFetch<TodoApi[]>(`/todos${query(filters ?? {})}`);
  },

  async patchTodo(
    id: string,
    payload: Partial<Pick<TodoApi, "taskText" | "isCompleted" | "context" | "tags" | "interestId" | "dueDate">>,
  ): Promise<TodoApi | null> {
    return apiFetch<TodoApi | null>(`/todos/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async deleteTodo(id: string): Promise<DeleteResponse> {
    return apiFetch<DeleteResponse>(`/todos/${id}`, {
      method: "DELETE",
    });
  },
};
