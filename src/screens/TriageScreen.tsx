import { useEffect, useState } from "react";
import { FlatList, GestureHandlerRootView, Text } from "react-native-gesture-handler";
import { useNoiseless, useUnorganizedNotes, type NoteContext } from "../store/NoiselessStore";
import { SafeAreaView } from "react-native-safe-area-context";
import { TriageItem } from "../components/TriageItem";
import { PullToRefresh } from "../components/PullToRefresh";
import { palette } from "../theme/palette";
import { StyleSheet } from "react-native";
import { apiClient } from "../lib/api-client";
import type { InterestApi } from "../lib/api-contract";

export default function TriageScreen() {
  const { dispatch } = useNoiseless();
  const notes = useUnorganizedNotes();
  const [interests, setInterests] = useState<InterestApi[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadInterests = async () => {
    try {
      const nextInterests = await apiClient.listInterests();
      setInterests(nextInterests);
    } catch {
      setInterests([]);
    }
  };

  useEffect(() => {
    void loadInterests();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadInterests();
    setIsRefreshing(false);
  };

  const handleOrganize = (
    id: string,
    destination: "todo" | "note",
    context: NoteContext,
    interest?: string,
  ) => {
    dispatch({
      type: "ORGANIZE_NOTE",
      payload: { noteId: id, destination, context, interest },
    });
  };

  const handleDelete = (id: string) => {
    dispatch({ type: "ORGANIZE_NOTE", payload: { noteId: id, destination: "delete" } });
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Text style={styles.title}>Triagem</Text>

        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TriageItem 
              note={item} 
              onOrganize={handleOrganize} 
              onDelete={handleDelete}
              interests={interests}
            />
          )}
          // Isso permite que o Reanimated controle a animação da lista
          removeClippedSubviews={false}
          refreshControl={
            <PullToRefresh
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              progressBackgroundColor={palette.primary}
            />
          }
        />
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  subtitle: {
    color: palette.textMuted,
    marginTop: 8,
    marginBottom: 14,
    fontSize: 14,
  },
  listContent: {
    gap: 10,
    paddingBottom: 28,
  },
  noteText: {
    color: palette.text,
    fontSize: 16,
    lineHeight: 24,
  },
  actions: {
    marginTop: 12,
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  actionButton: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  todo: {
    backgroundColor: "rgba(31, 160, 255, 0.28)",
  },
  note: {
    backgroundColor: "rgba(63, 174, 130, 0.28)",
  },
  delete: {
    backgroundColor: "rgba(213, 96, 106, 0.3)",
  },
  actionText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 0.2,
  },
  empty: {
    color: palette.textMuted,
  },
}); 