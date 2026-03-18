export type ContextTag = "work" | "personal" | "study" | "project";

export type ThoughtStatus = "unorganized" | "note" | "library" | "archived";

export interface WorkScheduleApi {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface InterestApi {
  id: string;
  title: string;
  category: string;
  isMaintenance: boolean;
  colorCode?: string | null;
  savedObjective?: string | null;
  createdAt: string;
}

export interface ActiveFocusApi {
  id: string;
  interestId: string;
  weeklyObjective: string;
  startDate: string;
  endDate: string;
  status: "active" | "completed" | "canceled";
}

export interface ThoughtApi {
  id: string;
  content: string;
  status: ThoughtStatus;
  context?: ContextTag;
  interestId?: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TodoApi {
  id: string;
  taskText: string;
  isCompleted: boolean;
  context?: ContextTag;
  tags: string[];
  interestId?: string | null;
  dueDate?: string | null;
  noteId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileApiResponse {
  workSchedules: WorkScheduleApi[];
  interests: InterestApi[];
  activeFoci: ActiveFocusApi[];
}

export interface OrganizeThoughtRequest {
  destination: "todo" | "note" | "delete";
  context?: ContextTag;
  interestId?: string;
  tags?: string[];
}

export interface DeleteResponse {
  deleted: boolean;
}
