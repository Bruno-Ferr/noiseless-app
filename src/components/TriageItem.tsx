import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Reanimated, {
  FadeIn,
  Layout,
  interpolate,
  Extrapolation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import GlassPanel from "./GlassPanel";
import type { InterestApi } from "../lib/api-contract";
import type { NoteContext } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

type TriageItemProps = {
  note: { id: string; text: string };
  onOrganize: (id: string, destination: "todo" | "note", context: NoteContext, interest?: string) => void;
  onDelete: (id: string) => void;
  interests: InterestApi[];
};

export function TriageItem({ note, onOrganize, onDelete, interests }: TriageItemProps) {
  const [context, setContext] = useState<NoteContext>("personal");
  const [selectedInterest, setSelectedInterest] = useState<string | undefined>();
  const [isPickerVisible, setIsPickerVisible] = useState(false);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const lockedDirection = useSharedValue<0 | 1 | 2 | 3>(0);

  const studyInterests = useMemo(() => interests, [interests]);

  const ensureStudyInterest = () => {
    if (context !== "study") return true;
    if (selectedInterest) return true;

    setIsPickerVisible(true);
    Alert.alert("Selecione um interesse", "Para usar Study, escolha um interesse antes de organizar.");
    return false;
  };

  const organizeAsTodo = () => {
    if (!ensureStudyInterest()) return;
    onOrganize(note.id, "todo", context, selectedInterest);
  };

  const organizeAsNote = () => {
    if (!ensureStudyInterest()) return;
    onOrganize(note.id, "note", context, selectedInterest);
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .activeOffsetY([-12, 12])
    .onBegin(() => {
      lockedDirection.value = 0;
      translateX.value = 0;
      translateY.value = 0;
    })
    .onUpdate((event) => {
      const x = event.translationX;
      const y = event.translationY;
      const absX = Math.abs(x);
      const upDistance = -y;

      if (lockedDirection.value === 0) {
        const intentThreshold = 14;
        const dominanceGap = 10;

        if (x > intentThreshold && absX > Math.abs(y) + dominanceGap) {
          lockedDirection.value = 1;
        } else if (x < -intentThreshold && absX > Math.abs(y) + dominanceGap) {
          lockedDirection.value = 2;
        } else if (upDistance > intentThreshold && upDistance > absX + dominanceGap) {
          lockedDirection.value = 3;
        }
      }

      if (lockedDirection.value === 1) {
        translateX.value = Math.max(0, x);
        translateY.value = 0;
      } else if (lockedDirection.value === 2) {
        translateX.value = Math.min(0, x);
        translateY.value = 0;
      } else if (lockedDirection.value === 3) {
        translateY.value = Math.min(0, y);
        translateX.value = 0;
      } else {
        translateX.value = 0;
        translateY.value = 0;
      }
    })
    .onEnd(() => {
      const rightSwipe = translateX.value > 90;
      const leftSwipe = translateX.value < -90;
      const upSwipe = translateY.value < -80;

      if (upSwipe) {
        runOnJS(organizeAsNote)();
      } else if (rightSwipe) {
        runOnJS(organizeAsTodo)();
      } else if (leftSwipe) {
        runOnJS(onDelete)(note.id);
      }

      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      lockedDirection.value = 0;
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  const todoLabelStyle = useAnimatedStyle(() => {
    const opacity = interpolate(translateX.value, [30, 110], [0, 1], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateX: interpolate(translateX.value, [30, 110], [-8, 0], Extrapolation.CLAMP) }],
    };
  });

  const deleteLabelStyle = useAnimatedStyle(() => {
    const swipeLeft = -translateX.value;
    const opacity = interpolate(swipeLeft, [30, 110], [0, 1], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateX: interpolate(swipeLeft, [30, 110], [8, 0], Extrapolation.CLAMP) }],
    };
  });

  const noteLabelStyle = useAnimatedStyle(() => {
    const swipeUp = -translateY.value;
    const opacity = interpolate(swipeUp, [25, 100], [0, 1], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateY: interpolate(swipeUp, [25, 100], [8, 0], Extrapolation.CLAMP) }],
    };
  });

  return (
    <Reanimated.View 
      layout={Layout.springify()} 
      entering={FadeIn}
      style={{ marginBottom: 12 }}
    >
      <Reanimated.View style={[styles.floatingLabel, styles.todoFloating, todoLabelStyle]} pointerEvents="none">
        <Text style={styles.floatingLabelText}>TAREFA</Text>
      </Reanimated.View>

      <Reanimated.View style={[styles.floatingLabel, styles.deleteFloating, deleteLabelStyle]} pointerEvents="none">
        <Text style={styles.floatingLabelText}>DELETAR</Text>
      </Reanimated.View>

      <Reanimated.View style={[styles.floatingLabel, styles.noteFloating, noteLabelStyle]} pointerEvents="none">
        <Text style={styles.floatingLabelText}>NOTA</Text>
      </Reanimated.View>

      <GestureDetector gesture={panGesture}>
        <Reanimated.View style={animatedStyle}>
          <GlassPanel>
          <Text style={styles.noteText}>{note.text}</Text>

          <View style={styles.contextRow}>
            {["work", "personal", "study"].map((c) => (
              <Pressable
                key={c}
                onPress={() => {
                  const nextContext = c as NoteContext;
                  setContext(nextContext);
                  if (nextContext === "study") {
                    setIsPickerVisible(true);
                  }
                }}
                style={[styles.ctxChip, context === c && styles.ctxChipActive]}
              >
                <Text style={[styles.ctxChipText, context === c && styles.ctxActiveText]}>
                  {c.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          {context === "study" && (
            <Pressable style={styles.studyPicker} onPress={() => setIsPickerVisible(true)}>
              <Text style={styles.studyPickerLabel}>
                {selectedInterest
                  ? `Interesse: ${interests.find((interest) => interest.id === selectedInterest)?.title ?? "Selecionado"}`
                  : "Selecionar interesse"}
              </Text>
            </Pressable>
          )}
        </GlassPanel>
        </Reanimated.View>
      </GestureDetector>

      <Modal visible={isPickerVisible} transparent animationType="fade" onRequestClose={() => setIsPickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Selecione um interesse</Text>

            <ScrollView style={styles.modalList}>
              {studyInterests.map((interest) => (
                <Pressable
                  key={interest.id}
                  style={[
                    styles.interestOption,
                    selectedInterest === interest.id && styles.interestOptionActive,
                  ]}
                  onPress={() => {
                    setSelectedInterest(interest.id);
                    setIsPickerVisible(false);
                  }}
                >
                  <Text style={styles.interestTitle}>{interest.title}</Text>
                  <Text style={styles.interestCategory}>{interest.category}</Text>
                </Pressable>
              ))}
              {studyInterests.length === 0 && (
                <Text style={styles.emptyLabel}>Nenhum interesse disponivel.</Text>
              )}
            </ScrollView>

            <Pressable style={styles.closeButton} onPress={() => setIsPickerVisible(false)}>
              <Text style={styles.closeLabel}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  noteText: { color: palette.text, fontSize: 15, lineHeight: 22 },
  contextRow: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 12 },
  ctxChip: { 
    paddingHorizontal: 8, paddingVertical: 4, 
    borderRadius: 4, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" 
  },
  ctxChipActive: { backgroundColor: palette.text, borderColor: palette.text },
  ctxChipText: { fontSize: 10, color: palette.textMuted, fontWeight: "700", letterSpacing: 0.5 },
  ctxActiveText: { color: palette.bg },
  hintsRow: {
    gap: 2,
  },
  hintText: {
    color: palette.textMuted,
    fontSize: 11,
  },
  studyPicker: {
    marginTop: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  studyPickerLabel: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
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
    borderColor: "rgba(31, 160, 255, 0.8)",
    backgroundColor: "rgba(31, 160, 255, 0.12)",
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
  floatingLabel: {
    position: "absolute",
    zIndex: 10,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  floatingLabelText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  todoFloating: {
    left: 8,
    top: "50%",
    marginTop: -18,
    backgroundColor: "rgba(31, 160, 255, 0.82)",
    borderColor: "rgba(31, 160, 255, 0.95)",
  },
  deleteFloating: {
    right: 8,
    top: "50%",
    marginTop: -18,
    backgroundColor: "rgba(213, 96, 106, 0.82)",
    borderColor: "rgba(213, 96, 106, 0.95)",
  },
  noteFloating: {
    left: "50%",
    top: 6,
    marginLeft: -34,
    backgroundColor: "rgba(63, 174, 130, 0.82)",
    borderColor: "rgba(63, 174, 130, 0.95)",
  },
});