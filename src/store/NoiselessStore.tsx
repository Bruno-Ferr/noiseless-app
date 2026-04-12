import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import type { ThoughtApi, TodoApi } from "../lib/api-contract";
import { apiClient } from "../lib/api-client";
import { drainCaptureQueue, enqueueCapture } from "../services/offline-queue";

function isNetworkError(error: unknown): boolean {
  return (
    error instanceof TypeError &&
    (error.message.includes("Network request failed") ||
      error.message.includes("Failed to fetch"))
  );
}

export type NoteStatus = "unorganized" | "todo" | "note" | "archived" | "library" | "maintenance";
export type NoteContext = "work" | "personal" | "study" | "project";

export interface Note {
  id: string;
  text: string;
  timestamp: number;
  status: NoteStatus;
  tags: string[];
  context?: NoteContext;
  interest?: string;
}

export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  tags: string[];
  context?: NoteContext;
  interest?: string;
  dueDate?: number;
  noteId?: string;
  createdAt: number;
}

interface State {
  notes: Note[];
  todos: TodoItem[];
  currentContext: string;
  interests: string[];
  inboxThreshold: number;
  isSyncing: boolean;
  errorMessage?: string;
}

type Action =
  | { type: "ADD_NOTE"; payload: { text: string } }
  | {
      type: "ORGANIZE_NOTE";
      payload: {
        noteId: string;
        destination: "todo" | "note" | "delete";
        context?: NoteContext;
        interest?: string;
      };
    }
  | {
      type: "BULK_ORGANIZE";
      payload: {
        noteIds: string[];
        destination: "todo" | "note" | "delete";
        context?: NoteContext;
        interest?: string;
      };
    }
  | { type: "TOGGLE_TODO"; payload: { id: string } }
  | { type: "DELETE_TODO"; payload: { id: string } }
  | { type: "SET_CONTEXT"; payload: string }
  | { type: "HYDRATE_REMOTE"; payload: { notes: Note[]; todos: TodoItem[] } }
  | { type: "SYNC_START" }
  | { type: "SYNC_ERROR"; payload: string }
  | { type: "SYNC_END" };

const initialState: State = {
  notes: [],
  todos: [],
  currentContext: "Todos",
  interests: ["Trabalho", "Pessoal", "Estudo", "Projetos"],
  inboxThreshold: 20,
  isSyncing: false,
};

const tagToContext = (tags: string[]): NoteContext | undefined => {
  if (tags.includes("@Trabalho")) return "work";
  if (tags.includes("@Pessoal")) return "personal";
  if (tags.includes("@Estudo")) return "study";
  if (tags.includes("@Projetos")) return "project";
  return undefined;
};

const contextToTag = (context: NoteContext) => {
  switch (context) {
    case "work":
      return "@Trabalho";
    case "personal":
      return "@Pessoal";
    case "study":
      return "@Estudo";
    case "project":
      return "@Projetos";
  }
};

const toNote = (thought: ThoughtApi): Note => ({
  id: thought.id,
  text: thought.content,
  timestamp: new Date(thought.createdAt).getTime(),
  status: thought.status,
  tags: thought.tags,
  context: thought.context,
  interest: thought.interestId ?? undefined,
});

const toTodoItem = (todo: TodoApi): TodoItem => ({
  id: todo.id,
  text: todo.taskText,
  completed: todo.isCompleted,
  tags: todo.tags,
  context: todo.context,
  interest: todo.interestId ?? undefined,
  dueDate: todo.dueDate ? new Date(todo.dueDate).getTime() : undefined,
  noteId: todo.noteId ?? undefined,
  createdAt: new Date(todo.createdAt).getTime(),
});

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "HYDRATE_REMOTE":
      return {
        ...state,
        notes: action.payload.notes,
        todos: action.payload.todos,
      };
    case "SET_CONTEXT":
      return {
        ...state,
        currentContext: action.payload,
      };
    case "SYNC_START":
      return {
        ...state,
        isSyncing: true,
        errorMessage: undefined,
      };
    case "SYNC_ERROR":
      return {
        ...state,
        errorMessage: action.payload,
      };
    case "SYNC_END":
      return {
        ...state,
        isSyncing: false,
      };
    case "ADD_NOTE":
      return {
        ...state,
        notes: [
          {
            id: `pending-${Date.now()}`,
            text: action.payload.text,
            timestamp: Date.now(),
            status: "unorganized" as const,
            tags: [],
          },
          ...state.notes,
        ],
      };
    case "ORGANIZE_NOTE":
    case "BULK_ORGANIZE":
    case "TOGGLE_TODO":
    case "DELETE_TODO":
      return state;
    default:
      return state;
  }
}

interface NoiselessContextValue {
  state: State;
  dispatch: React.Dispatch<Action>;
  refresh: () => Promise<void>;
}

const NoiselessContext = createContext<NoiselessContextValue | null>(null);

export function NoiselessProvider({ children }: { children: ReactNode }) {
  const [state, baseDispatch] = useReducer(reducer, initialState);

  const syncRemoteData = useCallback(async () => {
    baseDispatch({ type: "SYNC_START" });

    try {
      // Flush any captures that were saved while offline, preserving undelivered ones.
      const queued = await drainCaptureQueue();
      const undelivered: typeof queued = [];
      for (const item of queued) {
        try {
          await apiClient.captureThought(item.text);
        } catch (e) {
          undelivered.push(item);
          if (isNetworkError(e)) break; // no point continuing if we're offline
        }
      }
      for (const item of undelivered) {
        await enqueueCapture(item.text);
      }

      const [thoughts, todos] = await Promise.all([apiClient.listThoughts(), apiClient.listTodos()]);

      baseDispatch({
        type: "HYDRATE_REMOTE",
        payload: {
          notes: thoughts.map(toNote),
          todos: todos.map(toTodoItem),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao sincronizar dados.";
      baseDispatch({ type: "SYNC_ERROR", payload: message });
    } finally {
      baseDispatch({ type: "SYNC_END" });
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await syncRemoteData();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Erro ao iniciar sessão.";
        baseDispatch({ type: "SYNC_ERROR", payload: message });
      }
    })();
  }, [syncRemoteData]);

  const dispatch = useCallback<React.Dispatch<Action>>(
    (action) => {
      void (async () => {
        try {
          switch (action.type) {
            case "ADD_NOTE": {
              baseDispatch(action); // optimistic insert
              try {
                await apiClient.captureThought(action.payload.text);
                await syncRemoteData();
              } catch (e) {
                // Silently queue when offline — the note is already visible locally.
                // syncRemoteData will flush the queue when connectivity returns.
                await enqueueCapture(action.payload.text);
              }
              break;
            }
            case "ORGANIZE_NOTE": {
              if (action.payload.destination === "delete") {
                await apiClient.organizeThought(action.payload.noteId, { destination: "delete" });
              } else {
                const tags = action.payload.context ? [contextToTag(action.payload.context)] : [];
                await apiClient.organizeThought(action.payload.noteId, {
                  destination: action.payload.destination,
                  context: action.payload.context,
                  interestId: action.payload.interest,
                  tags,
                });
              }
              await syncRemoteData();
              break;
            }
            case "BULK_ORGANIZE": {
              const { noteIds, destination, context, interest } = action.payload;
              const tags = context ? [contextToTag(context)] : [];
              await Promise.all(
                noteIds.map((id) =>
                  destination === "delete"
                    ? apiClient.organizeThought(id, { destination: "delete" })
                    : apiClient.organizeThought(id, { destination, context, interestId: interest, tags }),
                ),
              );
              await syncRemoteData();
              break;
            }
            case "TOGGLE_TODO": {
              const todo = state.todos.find((item) => item.id === action.payload.id);
              if (!todo) return;

              await apiClient.patchTodo(action.payload.id, { isCompleted: !todo.completed });
              await syncRemoteData();
              break;
            }
            case "DELETE_TODO": {
              await apiClient.deleteTodo(action.payload.id);
              await syncRemoteData();
              break;
            }
            case "SET_CONTEXT": {
              baseDispatch(action);
              break;
            }
            default:
              break;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "Erro em operação de dados.";
          baseDispatch({ type: "SYNC_ERROR", payload: message });
        }
      })();
    },
    [state.todos, syncRemoteData],
  );

  const value = useMemo(
    () => ({
      state,
      dispatch,
      refresh: syncRemoteData,
    }),
    [state, dispatch, syncRemoteData],
  );

  return <NoiselessContext.Provider value={value}>{children}</NoiselessContext.Provider>;
}

export function useNoiseless() {
  const ctx = useContext(NoiselessContext);
  if (!ctx) {
    throw new Error("useNoiseless deve ser usado dentro de NoiselessProvider");
  }

  return ctx;
}

export function useInboxCount() {
  const { state } = useNoiseless();
  return state.notes.filter((n) => n.status === "unorganized").length;
}

export function useUnorganizedNotes() {
  const { state } = useNoiseless();
  return state.notes.filter((n) => n.status === "unorganized");
}

export function useOpenTodos() {
  const { state } = useNoiseless();
  return state.todos.filter((todo) => !todo.completed);
}
