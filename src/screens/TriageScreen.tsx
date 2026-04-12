import { useEffect, useState } from "react";
import { FlatList, GestureHandlerRootView, Text } from "react-native-gesture-handler";
import { useNoiseless, useUnorganizedNotes, type NoteContext } from "../store/NoiselessStore";
import { SafeAreaView } from "react-native-safe-area-context";
import { TriageItem } from "../components/TriageItem";
import { BulkTriageBar } from "../components/BulkTriageBar";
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

  // Bulk triage state
  const [bulkContext, setBulkContext] = useState<NoteContext>("personal");
  const [bulkInterest, setBulkInterest] = useState<string | undefined>();
  const [isBulking, setIsBulking] = useState(false);

  // Server notes only — pending optimistic notes don't exist on the server yet
  const serverNoteIds = notes
    .filter((n) => !n.id.startsWith("pending-"))
    .map((n) => n.id);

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

  const handleBulkOrganize = (destination: "todo" | "note" | "delete") => {
    if (serverNoteIds.length === 0) return;
    setIsBulking(true);
    dispatch({
      type: "BULK_ORGANIZE",
      payload: {
        noteIds: serverNoteIds,
        destination,
        context: destination !== "delete" ? bulkContext : undefined,
        interest: destination !== "delete" ? bulkInterest : undefined,
      },
    });
    // isBulking will clear after the list empties (notes goes to 0)
  };

  // Clear bulking flag once all notes are gone
  useEffect(() => {
    if (isBulking && notes.length === 0) {
      setIsBulking(false);
    }
  }, [notes.length, isBulking]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Text style={styles.title}>Triagem</Text>

        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          removeClippedSubviews={false}
          ListHeaderComponent={
            notes.length >= 2 ? (
              <BulkTriageBar
                count={serverNoteIds.length}
                selectedContext={bulkContext}
                selectedInterest={bulkInterest}
                interests={interests}
                isBulking={isBulking}
                onContextChange={(ctx) => {
                  setBulkContext(ctx);
                  if (ctx !== "study") setBulkInterest(undefined);
                }}
                onInterestChange={setBulkInterest}
                onBulkOrganize={handleBulkOrganize}
              />
            ) : null
          }
          renderItem={({ item }) => (
            <TriageItem
              note={item}
              onOrganize={handleOrganize}
              onDelete={handleDelete}
              interests={interests}
              disabled={isBulking}
            />
          )}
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
    marginBottom: 14,
  },
  listContent: {
    gap: 10,
    paddingBottom: 28,
  },
});
