import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Briefcase, Pencil, Target, Trash2, User } from "lucide-react-native";
import Reanimated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { runOnJS } from "react-native-worklets";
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
    if (end >= start) return currentMinutes >= start && currentMinutes <= end;
    return currentMinutes >= start || currentMinutes <= end;
  });
};

// ─── SwipeToDelete ───────────────────────────────────────────────────────────

const SWIPE_THRESHOLD = 80;
const SWIPE_FLY = 420;

const SwipeToDelete = ({ onDelete, children }: { onDelete: () => void; children: React.ReactNode }) => {
  const translateX = useSharedValue(0);

  const gesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      translateX.value = Math.min(0, e.translationX);
    })
    .onEnd(() => {
      if (translateX.value < -SWIPE_THRESHOLD) {
        translateX.value = withTiming(
          -SWIPE_FLY,
          { duration: 220, easing: Easing.in(Easing.quad) },
          () => runOnJS(onDelete)(),
        );
      } else {
        translateX.value = withSpring(0, { damping: 22, stiffness: 300 });
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const revealStyle = useAnimatedStyle(() => {
    const p = interpolate(-translateX.value, [0, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: interpolate(p, [0, 1], [0.6, 1], Extrapolation.CLAMP) }],
    };
  });

  const bgStyle = useAnimatedStyle(() => {
    const p = interpolate(-translateX.value, [0, SWIPE_THRESHOLD * 1.5], [0, 1], Extrapolation.CLAMP);
    return {
      backgroundColor: interpolateColor(p, [0, 1], ["transparent", "rgba(213,96,106,0.15)"]),
    };
  });

  return (
    <View style={styles.swipeWrapper}>
      <Reanimated.View style={[StyleSheet.absoluteFill, styles.deleteReveal, bgStyle]}>
        <Reanimated.View style={revealStyle}>
          <Trash2 size={15} color={palette.danger} strokeWidth={1.8} />
        </Reanimated.View>
      </Reanimated.View>
      <GestureDetector gesture={gesture}>
        <Reanimated.View style={cardStyle}>
          {children}
        </Reanimated.View>
      </GestureDetector>
    </View>
  );
};

// ─── TodoRow ─────────────────────────────────────────────────────────────────

const TodoRow = ({ todo }: { todo: TodoItem }) => {
  const { dispatch, refresh } = useNoiseless();
  const [modalVisible, setModalVisible] = useState(false);
  const [editText, setEditText] = useState(todo.text);
  const [saving, setSaving] = useState(false);

  const scale = useSharedValue(1);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handleCheck = () => {
    scale.value = withSequence(
      withSpring(0.65, { duration: 80 }),
      withSpring(1.2, { duration: 130 }),
      withSpring(1, { duration: 100 }),
    );
    dispatch({ type: "TOGGLE_TODO", payload: { id: todo.id } });
  };

  const handleSave = async () => {
    const trimmed = editText.trim();
    if (!trimmed || trimmed === todo.text) { setModalVisible(false); return; }
    setSaving(true);
    try {
      await apiClient.patchTodo(todo.id, { taskText: trimmed });
      await refresh();
    } finally {
      setSaving(false);
      setModalVisible(false);
    }
  };

  const handleDelete = () => {
    setModalVisible(false);
    dispatch({ type: "DELETE_TODO", payload: { id: todo.id } });
  };

  const handleComplete = () => {
    setModalVisible(false);
    handleCheck();
  };

  return (
    <>
      <SwipeToDelete onDelete={handleDelete}>
      <Pressable style={styles.row} onPress={() => setModalVisible(true)}>
        <Pressable onPress={handleCheck} hitSlop={10}>
          <Reanimated.View style={[styles.checkCircle, checkStyle]} />
        </Pressable>
        <Text style={styles.rowText} numberOfLines={2}>{todo.text}</Text>
        <Pencil size={12} color="rgba(161,178,211,0.35)" />
      </Pressable>
      </SwipeToDelete>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalType}>TAREFA</Text>

            <TextInput
              style={styles.modalInput}
              value={editText}
              onChangeText={setEditText}
              multiline
              autoFocus
              placeholderTextColor={palette.textMuted}
            />

            <View style={styles.modalPrimaryRow}>
              <Pressable
                style={[styles.modalBtn, styles.completeBtn]}
                onPress={handleComplete}
              >
                <Text style={styles.modalBtnText}>CONCLUIR</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.saveBtn, saving && styles.btnDisabled]}
                onPress={() => void handleSave()}
                disabled={saving}
              >
                {saving
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={styles.modalBtnText}>SALVAR</Text>
                }
              </Pressable>
            </View>

            <Pressable style={[styles.modalBtn, styles.deleteBtn]} onPress={handleDelete}>
              <Text style={[styles.modalBtnText, { color: palette.danger }]}>DELETAR TAREFA</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
};

// ─── NoteRow ──────────────────────────────────────────────────────────────────

const NoteRow = ({ note }: { note: Note }) => {
  const { dispatch } = useNoiseless();
  const [modalVisible, setModalVisible] = useState(false);

  const handleDelete = () => {
    setModalVisible(false);
    dispatch({ type: "ORGANIZE_NOTE", payload: { noteId: note.id, destination: "delete" } });
  };

  return (
    <>
      <SwipeToDelete onDelete={handleDelete}>
      <Pressable style={styles.row} onPress={() => setModalVisible(true)}>
        <View style={styles.noteDot} />
        <Text style={styles.rowText} numberOfLines={2}>{note.text}</Text>
      </Pressable>
      </SwipeToDelete>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalType}>NOTA</Text>

            <ScrollView style={styles.noteScrollView} showsVerticalScrollIndicator={false}>
              <Text style={styles.noteFullText}>{note.text}</Text>
            </ScrollView>

            <View style={styles.modalPrimaryRow}>
              <Pressable style={[styles.modalBtn, styles.deleteBtn, { flex: 1 }]} onPress={handleDelete}>
                <Text style={[styles.modalBtnText, { color: palette.danger }]}>DELETAR</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, styles.closeBtn, { flex: 1 }]} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalBtnText}>FECHAR</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

// ─── ActivityRow ──────────────────────────────────────────────────────────────

const ActivityRow = ({ entry }: { entry: DashboardEntry }) => {
  if (entry.kind === "todo") return <TodoRow todo={entry.todo} />;
  return <NoteRow note={entry.note} />;
};

// ─── DashboardScreen ──────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const { state } = useNoiseless();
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
      setActiveFoci(loadedFoci.filter((f) => f.status === "active"));
      setWorkSchedules(profile.workSchedules ?? []);
      setProfileLoaded(true);
    } catch {
      setInterests([]);
      setActiveFoci([]);
      setWorkSchedules([]);
      setProfileLoaded(true);
    }
  };

  useEffect(() => { void loadData(); }, []);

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

  const workTodos = useMemo(() => state.todos.filter((t) => t.context === "work" && !t.completed), [state.todos]);
  const personalTodos = useMemo(() => state.todos.filter((t) => t.context === "personal" && !t.completed), [state.todos]);
  const workNotes = useMemo(() => state.notes.filter((n) => n.context === "work" && n.status === "note"), [state.notes]);
  const personalNotes = useMemo(() => state.notes.filter((n) => n.context === "personal" && n.status === "note"), [state.notes]);

  const workEntries = useMemo(() => mapDashboardEntries(workTodos, workNotes), [workTodos, workNotes]);
  const personalEntries = useMemo(() => mapDashboardEntries(personalTodos, personalNotes), [personalTodos, personalNotes]);

  const hobbyInterests = useMemo(() => interests.filter((i) => /hobb/i.test(i.category)), [interests]);
  const studyInterests = useMemo(() => interests.filter((i) => /(estud|study)/i.test(i.category)), [interests]);

  const activeStudyFocusByInterestId = useMemo(() => {
    const map = new Map<string, ActiveFocusApi>();
    for (const focus of activeFoci) {
      const interest = interests.find((item) => item.id === focus.interestId);
      if (interest && /(estud|study)/i.test(interest.category)) {
        map.set(focus.interestId, focus);
      }
    }
    return map;
  }, [activeFoci, interests]);

  const studyInterestGroups = useMemo(() => {
    return studyInterests
      .map((interest) => ({
        interest,
        entries: mapDashboardEntries(
          state.todos.filter((t) => t.interest === interest.id && !t.completed),
          state.notes.filter((n) => n.interest === interest.id && n.status === "note"),
        ),
        activeFocus: activeStudyFocusByInterestId.get(interest.id),
      }))
      .filter((g) => g.entries.length > 0 || Boolean(g.activeFocus));
  }, [state.todos, state.notes, studyInterests, activeStudyFocusByInterestId]);

  const workAccordion = (
    <Accordion
      title="Trabalho"
      icon={<Briefcase size={16} color={palette.textMuted} />}
      badge={workEntries.length > 0 ? String(workEntries.length) : undefined}
      isOpen={shouldOpenWorkAccordion}
    >
      {workEntries.map((entry) => <ActivityRow key={entry.id} entry={entry} />)}
      {workEntries.length === 0 && <Text style={styles.emptyInline}>Sem itens de trabalho.</Text>}
    </Accordion>
  );

  const developmentAccordion = (
    <Accordion
      title="Desenvolvimento"
      icon={<Target size={16} color={palette.textMuted} />}
      isOpen={shouldOpenDevelopmentAccordion}
      badge={studyInterestGroups.length > 0
        ? String(studyInterestGroups.reduce((t, g) => t + g.entries.length, 0))
        : undefined}
    >
      {studyInterestGroups.map((group) => (
        <Accordion
          key={group.interest.id}
          title={group.interest.title}
          icon={<Target size={14} color={palette.textMuted} />}
          isOpen={shouldOpenDevelopmentAccordion}
          badge={String(group.entries.length)}
        >
          {group.activeFocus?.weeklyObjective && (
            <View style={styles.focusObjectiveBox}>
              <Text style={styles.focusObjectiveLabel}>FOCO ATIVO</Text>
              <Text style={styles.focusObjectiveText}>{group.activeFocus.weeklyObjective}</Text>
            </View>
          )}
          {group.entries.map((entry) => <ActivityRow key={entry.id} entry={entry} />)}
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

        <View style={styles.tabContainer}>
          {(["activities", "hobbies"] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setViewMode(mode)}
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
              {personalEntries.map((entry) => <ActivityRow key={entry.id} entry={entry} />)}
              {personalEntries.length === 0 && <Text style={styles.emptyInline}>Sem itens pessoais.</Text>}
            </Accordion>
            {isInWorkTime ? developmentAccordion : workAccordion}
          </>
        ) : (
          <>
            {hobbyInterests.map((interest) => {
              const entries = mapDashboardEntries(
                state.todos.filter((t) => t.interest === interest.id && !t.completed),
                state.notes.filter((n) => n.interest === interest.id && n.status === "note"),
              );
              return (
                <Accordion
                  key={interest.id}
                  title={interest.title}
                  icon={<Target size={16} color={palette.textMuted} />}
                  badge={entries.length > 0 ? String(entries.length) : undefined}
                >
                  {entries.map((entry) => <ActivityRow key={entry.id} entry={entry} />)}
                  {entries.length === 0 && <Text style={styles.emptyInline}>Sem itens neste hobby.</Text>}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg },
  scrollContent: { padding: 20, paddingBottom: 100 },
  headerTitle: { color: palette.text, fontSize: 24, fontWeight: "600" },
  statusIndicator: { color: palette.textMuted, fontSize: 10, letterSpacing: 1, marginVertical: 10 },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    padding: 4,
    marginBottom: 20,
    alignSelf: "flex-start",
  },
  tab: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16 },
  tabActive: { backgroundColor: "rgba(31,160,255,0.2)" },
  tabText: { color: palette.textMuted, fontSize: 10, fontWeight: "700" },
  tabTextActive: { color: palette.primary },

  // Swipe-to-delete
  swipeWrapper: {
    overflow: "hidden",
  },
  deleteReveal: {
    borderRadius: 0,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: 16,
  },

  // Rows
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: "rgba(31,160,255,0.5)",
    flexShrink: 0,
  },
  noteDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.success,
    marginHorizontal: 6,
    flexShrink: 0,
  },
  rowText: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
  },

  // Modal shared
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    borderRadius: 16,
    padding: 18,
    backgroundColor: "#182333",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 12,
  },
  modalType: {
    color: palette.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  modalInput: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    textAlignVertical: "top",
  },
  noteScrollView: { maxHeight: 240 },
  noteFullText: { color: palette.text, fontSize: 15, lineHeight: 23 },

  // Buttons
  modalPrimaryRow: { flexDirection: "row", gap: 8 },
  modalBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: { color: palette.text, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  completeBtn: {
    flex: 1,
    backgroundColor: "rgba(63,174,130,0.2)",
    borderWidth: 1,
    borderColor: "rgba(63,174,130,0.4)",
  },
  saveBtn: {
    flex: 1,
    backgroundColor: "rgba(31,160,255,0.2)",
    borderWidth: 1,
    borderColor: "rgba(31,160,255,0.4)",
  },
  closeBtn: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  deleteBtn: {
    backgroundColor: "rgba(213,96,106,0.1)",
    borderWidth: 1,
    borderColor: "rgba(213,96,106,0.3)",
  },
  btnDisabled: { opacity: 0.45 },

  // Misc
  focusObjectiveBox: {
    borderWidth: 1,
    borderColor: "rgba(31,160,255,0.85)",
    backgroundColor: "rgba(31,160,255,0.1)",
    borderRadius: 10,
    padding: 10,
    marginBottom: 4,
  },
  focusObjectiveLabel: {
    color: "#6cbcff",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  focusObjectiveText: { color: palette.text, fontSize: 13, lineHeight: 18 },
  emptyContainer: { padding: 40, alignItems: "center" },
  emptyText: { color: palette.textMuted, fontSize: 10, letterSpacing: 2 },
  emptyInline: { color: palette.textMuted, fontSize: 12, paddingVertical: 6 },
});
