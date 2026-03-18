import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Briefcase, Plus, Target, User } from "lucide-react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { useNoiseless, type Note, type TodoItem } from "../store/NoiselessStore";
import Accordion from "../components/Accordion";
import { PullToRefresh } from "../components/PullToRefresh";
import { palette } from "../theme/palette";
import { apiClient } from "../lib/api-client";
import type { ActiveFocusApi, InterestApi, WorkScheduleApi } from "../lib/api-contract";

type DashboardEntry =
  | { kind: "todo"; id: string; createdAt: number; todo: TodoItem }
  | { kind: "note"; id: string; createdAt: number; note: Note };

const mapDashboardEntries = (todos: TodoItem[], notes: Note[]): DashboardEntry[] => {
  const todoEntries: DashboardEntry[] = todos.map((todo) => ({
    kind: "todo",
    id: todo.id,
    createdAt: todo.createdAt,
    todo,
  }));

  const noteEntries: DashboardEntry[] = notes.map((note) => ({
    kind: "note",
    id: note.id,
    createdAt: note.timestamp,
    note,
  }));

  return [...todoEntries, ...noteEntries].sort((a, b) => b.createdAt - a.createdAt);
};

const toMinutes = (value: string): number => {
  const [hour, minute] = value.split(":").map((part) => Number(part));
  return (Number.isFinite(hour) ? hour : 0) * 60 + (Number.isFinite(minute) ? minute : 0);
};

const isNowInWorkSchedule = (schedules: WorkScheduleApi[]): boolean => {
  if (!schedules.length) return false;

  const now = new Date();
  const currentDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return schedules.some((schedule) => {
    if (schedule.dayOfWeek !== currentDay) return false;

    const start = toMinutes(schedule.startTime);
    const end = toMinutes(schedule.endTime);

    if (end >= start) {
      return currentMinutes >= start && currentMinutes <= end;
    }

    return currentMinutes >= start || currentMinutes <= end;
  });
};

export default function DashboardScreen() {
  const { state, dispatch } = useNoiseless();
  const [viewMode, setViewMode] = useState<"activities" | "hobbies">("activities");
  const [interests, setInterests] = useState<InterestApi[]>([]);
  const [activeFoci, setActiveFoci] = useState<ActiveFocusApi[]>([]);
  const [workSchedules, setWorkSchedules] = useState<WorkScheduleApi[]>([]);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [loadedInterests, loadedFoci, profile] = await Promise.all([
        apiClient.listInterests(),
        apiClient.listActiveFoci(),
        apiClient.getProfile(),
      ]);
      setInterests(loadedInterests);
      setActiveFoci(loadedFoci.filter((focus) => focus.status === "active"));
      setWorkSchedules(profile.workSchedules ?? []);
      setProfileLoaded(true);
    } catch {
      setInterests([]);
      setActiveFoci([]);
      setWorkSchedules([]);
      setProfileLoaded(true);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const isInWorkTime = useMemo(() => isNowInWorkSchedule(workSchedules), [workSchedules]);
  const shouldOpenWorkAccordion = profileLoaded && isInWorkTime;
  const shouldOpenDevelopmentAccordion = profileLoaded && !isInWorkTime;
  const currentModeLabel = !profileLoaded
    ? "● CARREGANDO HORARIO"
    : isInWorkTime
      ? "● HORARIO DE TRABALHO"
      : "● HORARIO DE DESENVOLVIMENTO";

  useEffect(() => {
    if (!profileLoaded) return;

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const mode = isInWorkTime ? "TRABALHO" : "DESENVOLVIMENTO";
  }, [isInWorkTime, workSchedules, profileLoaded]);

  const workTodos = useMemo(
    () => state.todos.filter((todo) => todo.context === "work" && !todo.completed),
    [state.todos],
  );
  const personalTodos = useMemo(
    () => state.todos.filter((todo) => todo.context === "personal" && !todo.completed),
    [state.todos],
  );

  const workNotes = useMemo(
    () => state.notes.filter((note) => note.context === "work" && note.status === "note"),
    [state.notes],
  );
  const personalNotes = useMemo(
    () => state.notes.filter((note) => note.context === "personal" && note.status === "note"),
    [state.notes],
  );

  const workEntries = useMemo(() => mapDashboardEntries(workTodos, workNotes), [workTodos, workNotes]);
  const personalEntries = useMemo(
    () => mapDashboardEntries(personalTodos, personalNotes),
    [personalTodos, personalNotes],
  );

  const handleDeleteNote = (noteId: string) => {
    dispatch({
      type: "ORGANIZE_NOTE",
      payload: { noteId, destination: "delete" },
    });
  };

  const hobbyInterests = useMemo(
    () => interests.filter((interest) => /hobb/i.test(interest.category)),
    [interests],
  );

  const studyInterests = useMemo(
    () => interests.filter((interest) => /(estud|study)/i.test(interest.category)),
    [interests],
  );

  const activeStudyFocusByInterestId = useMemo(() => {
    const map = new Map<string, ActiveFocusApi>();

    for (const focus of activeFoci) {
      const interest = interests.find((item) => item.id === focus.interestId);
      if (!interest) continue;
      if (/(estud|study)/i.test(interest.category)) {
        map.set(focus.interestId, focus);
      }
    }

    return map;
  }, [activeFoci, interests]);

  const studyInterestGroups = useMemo(() => {
    const groups = studyInterests.map((interest) => {
        const studyTodos = state.todos.filter(
          (todo) => todo.interest === interest.id && !todo.completed,
        );
        const studyNotes = state.notes.filter(
          (note) => note.interest === interest.id && note.status === "note",
        );
        const entries = mapDashboardEntries(studyTodos, studyNotes);
        const activeFocus = activeStudyFocusByInterestId.get(interest.id);

        return {
          interest,
          entries,
          activeFocus,
        };
      });

    return groups.filter((group) => group.entries.length > 0 || Boolean(group.activeFocus));
  }, [state.todos, state.notes, studyInterests, activeStudyFocusByInterestId]);

  const workAccordion = (
    <Accordion
      title="Trabalho"
      icon={<Briefcase size={16} color={palette.textMuted} />}
      badge={workEntries.length > 0 ? String(workEntries.length) : undefined}
      isOpen={shouldOpenWorkAccordion}
    >
      {workEntries.map((entry) => (
        <ActivityRow
          key={entry.id}
          entry={entry}
          onToggleTodo={(id) => dispatch({ type: "TOGGLE_TODO", payload: { id } })}
          onDeleteNote={handleDeleteNote}
        />
      ))}
      <NewTaskButton onPress={() => {}} label="NOVA TAREFA DE TRABALHO" />
    </Accordion>
  );

  const developmentAccordion = (
    <Accordion
      title="Desenvolvimento"
      icon={<Target size={16} color={palette.textMuted} />}
      isOpen={shouldOpenDevelopmentAccordion}
      badge={
        studyInterestGroups.length > 0
          ? String(studyInterestGroups.reduce((total, group) => total + group.entries.length, 0))
          : undefined
      }
    >
      {studyInterestGroups.map((group) => (
        <Accordion
          key={group.interest.id}
          title={group.interest.title}
          icon={<Target size={14} color={palette.textMuted} />}
          isOpen={shouldOpenDevelopmentAccordion}
          badge={String(group.entries.length)}
        >
          {group.activeFocus?.weeklyObjective ? (
            <View style={styles.focusObjectiveBox}>
              <Text style={styles.focusObjectiveLabel}>FOCO ATIVO</Text>
              <Text style={styles.focusObjectiveText}>{group.activeFocus.weeklyObjective}</Text>
            </View>
          ) : null}

          {group.entries.map((entry) => (
            <ActivityRow
              key={entry.id}
              entry={entry}
              onToggleTodo={(id) => dispatch({ type: "TOGGLE_TODO", payload: { id } })}
              onDeleteNote={handleDeleteNote}
            />
          ))}
        </Accordion>
      ))}

      {studyInterestGroups.length === 0 && (
        <Text style={styles.emptyInline}>Sem interesses de estudo com itens ativos.</Text>
      )}
    </Accordion>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <PullToRefresh
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            progressBackgroundColor={palette.primary}
          />
        }
      >
        <Text style={styles.headerTitle}>Dashboard de Foco</Text>
        <Text style={styles.statusIndicator}>{currentModeLabel}</Text>

        {/* Toggle Switch Estilo Web */}
        <View style={styles.tabContainer}>
          {["activities", "hobbies"].map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode as "activities" | "hobbies")}
              style={[styles.tab, viewMode === mode && styles.tabActive]}
            >
              <Text style={[styles.tabText, viewMode === mode && styles.tabTextActive]}>
                {mode === "activities" ? "ATIVIDADES" : "HOBBIES"}
              </Text>
            </Pressable>
          ))}
        </View>

        {viewMode === "activities" ? (
          <>
            {isInWorkTime ? workAccordion : developmentAccordion}

            <Accordion 
              title="Pessoal" 
              icon={<User size={16} color={palette.textMuted} />}
              badge={personalEntries.length > 0 ? String(personalEntries.length) : undefined}
            >
              {personalEntries.map((entry) => (
                <ActivityRow
                  key={entry.id}
                  entry={entry}
                  onToggleTodo={(id) => dispatch({ type: "TOGGLE_TODO", payload: { id } })}
                  onDeleteNote={handleDeleteNote}
                />
              ))}
              <NewTaskButton onPress={() => {}} label="NOVA TAREFA PESSOAL" />
            </Accordion>

            {isInWorkTime ? developmentAccordion : workAccordion}
          </>
        ) : (
          <>
            {hobbyInterests.map((interest) => {
              const hobbyTodos = state.todos.filter(
                (todo) => todo.interest === interest.id && !todo.completed,
              );
              const hobbyNotes = state.notes.filter(
                (note) => note.interest === interest.id && note.status === "note",
              );
              const hobbyEntries = mapDashboardEntries(hobbyTodos, hobbyNotes);

              return (
                <Accordion
                  key={interest.id}
                  title={interest.title}
                  icon={<Target size={16} color={palette.textMuted} />}
                  badge={hobbyEntries.length > 0 ? String(hobbyEntries.length) : undefined}
                >
                  {hobbyEntries.map((entry) => (
                    <ActivityRow
                      key={entry.id}
                      entry={entry}
                      onToggleTodo={(id) => dispatch({ type: "TOGGLE_TODO", payload: { id } })}
                      onDeleteNote={handleDeleteNote}
                    />
                  ))}
                  {hobbyEntries.length === 0 && (
                    <Text style={styles.emptyInline}>Sem itens neste hobby.</Text>
                  )}
                </Accordion>
              );
            })}

            {hobbyInterests.length === 0 && (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>NENHUM HOBBY CADASTRADO</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const ActivityRow = ({
  entry,
  onToggleTodo,
  onDeleteNote,
}: {
  entry: DashboardEntry;
  onToggleTodo: (id: string) => void;
  onDeleteNote: (id: string) => void;
}) => {
  if (entry.kind === "todo") {
    return (
      <View style={styles.todoRow}>
        <Pressable onPress={() => onToggleTodo(entry.todo.id)} style={styles.checkCircle} />
        <Text style={styles.todoText}>{entry.todo.text}</Text>
      </View>
    );
  }

  const renderDeleteAction = () => (
    <View style={styles.deleteAction}>
      <Text style={styles.deleteActionText}>Apagar</Text>
    </View>
  );

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={50}
      renderRightActions={renderDeleteAction}
      onSwipeableOpen={() => onDeleteNote(entry.note.id)}
    >
      <View style={styles.todoRow}>
        <Text style={styles.notePrefix}>-</Text>
        <Text style={styles.todoText}>{entry.note.text}</Text>
      </View>
    </ReanimatedSwipeable>
  );
};

const NewTaskButton = ({ onPress, label }: { onPress: () => void; label: string }) => (
  <Pressable style={styles.addButton} onPress={onPress}>
    <Plus size={14} color="rgba(31, 160, 255, 0.6)" />
    <Text style={styles.addText}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg },
  scrollContent: { padding: 20 },
  headerTitle: { color: palette.text, fontSize: 24, fontWeight: '600' },
  statusIndicator: { color: palette.textMuted, fontSize: 10, letterSpacing: 1, marginVertical: 10 },
  tabContainer: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, padding: 4, marginBottom: 20, alignSelf: 'flex-start' },
  tab: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16 },
  tabActive: { backgroundColor: 'rgba(31, 160, 255, 0.2)' },
  tabText: { color: palette.textMuted, fontSize: 10, fontWeight: '700' },
  tabTextActive: { color: '#1fa0ff' },
  todoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  checkCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  notePrefix: { color: palette.textMuted, fontSize: 18, width: 18, textAlign: "center" },
  todoText: { color: palette.text, fontSize: 14 },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  addText: { color: 'rgba(31, 160, 255, 0.6)', fontSize: 10, fontWeight: '700' },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { color: palette.textMuted, fontSize: 10, letterSpacing: 2 },
  emptyInline: { color: palette.textMuted, fontSize: 12, paddingVertical: 6 },
  focusObjectiveBox: {
    borderWidth: 1,
    borderColor: "rgba(31, 160, 255, 0.85)",
    backgroundColor: "rgba(31, 160, 255, 0.12)",
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  focusObjectiveLabel: {
    color: "#6cbcff",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  focusObjectiveText: {
    color: palette.text,
    fontSize: 13,
    lineHeight: 18,
  },
  deleteAction: {
    backgroundColor: "rgba(213, 96, 106, 0.8)",
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    borderRadius: 8,
    marginLeft: 10,
    marginVertical: 4,
  },
  deleteActionText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
});