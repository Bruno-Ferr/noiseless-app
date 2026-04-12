import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { InterestApi } from "../lib/api-contract";
import type { NoteContext } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

type Props = {
  count: number;
  selectedContext: NoteContext;
  selectedInterest: string | undefined;
  interests: InterestApi[];
  isBulking: boolean;
  onContextChange: (ctx: NoteContext) => void;
  onInterestChange: (id: string) => void;
  onBulkOrganize: (dest: "todo" | "note" | "delete") => void;
};

const CONTEXTS: { key: NoteContext; label: string }[] = [
  { key: "work", label: "WORK" },
  { key: "personal", label: "PERSONAL" },
  { key: "study", label: "STUDY" },
  { key: "project", label: "PROJECT" },
];

export function BulkTriageBar({
  count,
  selectedContext,
  selectedInterest,
  interests,
  isBulking,
  onContextChange,
  onInterestChange,
  onBulkOrganize,
}: Props) {
  const [interestPickerVisible, setInterestPickerVisible] = useState(false);

  const requireInterest = () => {
    if (selectedContext === "study" && !selectedInterest) {
      setInterestPickerVisible(true);
      return false;
    }
    return true;
  };

  const handleNotes = () => {
    if (!requireInterest()) return;
    onBulkOrganize("note");
  };

  const handleTasks = () => {
    if (!requireInterest()) return;
    onBulkOrganize("todo");
  };

  const handleDelete = () => {
    Alert.alert(
      "Deletar tudo",
      `Isso vai deletar ${count} ${count === 1 ? "nota" : "notas"} permanentemente. Tem certeza?`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Deletar", style: "destructive", onPress: () => onBulkOrganize("delete") },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* Header row */}
      <View style={styles.headerRow}>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{count}</Text>
        </View>
        <Text style={styles.headerLabel}>
          {count === 1 ? "nota para triar" : "notas para triar"}
        </Text>
        {isBulking && <ActivityIndicator size="small" color={palette.primary} style={styles.spinner} />}
      </View>

      {/* Context selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ctxScroll}>
        {CONTEXTS.map(({ key, label }) => (
          <Pressable
            key={key}
            onPress={() => {
              onContextChange(key);
              if (key === "study") setInterestPickerVisible(true);
            }}
            style={[styles.ctxChip, selectedContext === key && styles.ctxChipActive]}
          >
            <Text style={[styles.ctxChipText, selectedContext === key && styles.ctxChipTextActive]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Study interest row */}
      {selectedContext === "study" && (
        <Pressable style={styles.interestRow} onPress={() => setInterestPickerVisible(true)}>
          <Text style={styles.interestLabel}>
            {selectedInterest
              ? interests.find((i) => i.id === selectedInterest)?.title ?? "Selecionado"
              : "Toque para escolher interesse →"}
          </Text>
        </Pressable>
      )}

      {/* Action buttons */}
      <View style={styles.actionsRow}>
        <Pressable
          style={[styles.actionBtn, styles.noteBtn, isBulking && styles.btnDisabled]}
          onPress={handleNotes}
          disabled={isBulking}
        >
          <Text style={styles.actionBtnText}>↑ TUDO NOTAS</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, styles.todoBtn, isBulking && styles.btnDisabled]}
          onPress={handleTasks}
          disabled={isBulking}
        >
          <Text style={styles.actionBtnText}>→ TUDO TAREFAS</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.deleteBtn, isBulking && styles.btnDisabled]}
        onPress={handleDelete}
        disabled={isBulking}
      >
        <Text style={styles.deleteBtnText}>← DELETAR TUDO</Text>
      </Pressable>

      <View style={styles.divider} />

      {/* Interest picker modal */}
      <Modal
        visible={interestPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInterestPickerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Selecione um interesse</Text>
            <ScrollView style={styles.modalList}>
              {interests.map((interest) => (
                <Pressable
                  key={interest.id}
                  style={[
                    styles.interestOption,
                    selectedInterest === interest.id && styles.interestOptionActive,
                  ]}
                  onPress={() => {
                    onInterestChange(interest.id);
                    setInterestPickerVisible(false);
                  }}
                >
                  <Text style={styles.interestTitle}>{interest.title}</Text>
                  <Text style={styles.interestCategory}>{interest.category}</Text>
                </Pressable>
              ))}
              {interests.length === 0 && (
                <Text style={styles.emptyLabel}>Nenhum interesse disponível.</Text>
              )}
            </ScrollView>
            <Pressable style={styles.closeButton} onPress={() => setInterestPickerVisible(false)}>
              <Text style={styles.closeLabel}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(161,178,211,0.14)",
    backgroundColor: palette.cardStrong,
    padding: 14,
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  countBadge: {
    backgroundColor: palette.primary,
    borderRadius: 999,
    minWidth: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 7,
  },
  countText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  headerLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  spinner: {
    marginLeft: 4,
  },
  ctxScroll: {
    flexGrow: 0,
  },
  ctxChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginRight: 6,
  },
  ctxChipActive: {
    backgroundColor: palette.text,
    borderColor: palette.text,
  },
  ctxChipText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: palette.textMuted,
  },
  ctxChipTextActive: {
    color: palette.bg,
  },
  interestRow: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  interestLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  noteBtn: {
    backgroundColor: "rgba(63, 174, 130, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(63, 174, 130, 0.5)",
  },
  todoBtn: {
    backgroundColor: "rgba(31, 160, 255, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(31, 160, 255, 0.5)",
  },
  actionBtnText: {
    color: palette.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  deleteBtn: {
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(213,96,106,0.3)",
    backgroundColor: "rgba(213,96,106,0.1)",
  },
  deleteBtnText: {
    color: palette.danger,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(161,178,211,0.1)",
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxHeight: "70%",
    borderRadius: 14,
    padding: 14,
    backgroundColor: "#182333",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  modalTitle: {
    color: palette.text,
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 10,
  },
  modalList: {
    maxHeight: 300,
  },
  interestOption: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 10,
    marginBottom: 8,
  },
  interestOptionActive: {
    borderColor: "rgba(31,160,255,0.8)",
    backgroundColor: "rgba(31,160,255,0.12)",
  },
  interestTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "600",
  },
  interestCategory: {
    marginTop: 2,
    color: palette.textMuted,
    fontSize: 12,
  },
  closeButton: {
    marginTop: 10,
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  closeLabel: {
    color: palette.text,
    fontWeight: "700",
  },
  emptyLabel: {
    color: palette.textMuted,
    paddingVertical: 8,
  },
});
