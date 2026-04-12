import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Reanimated, {
  Easing,
  Extrapolation,
  FadeIn,
  interpolate,
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { runOnJS } from "react-native-worklets";
import { Trash2 } from "lucide-react-native";
import GlassPanel from "./GlassPanel";
import type { InterestApi } from "../lib/api-contract";
import type { NoteContext } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

const THRESHOLD = 96;
const FLY_DISTANCE = 500;

type TriageItemProps = {
  note: { id: string; text: string };
  onOrganize: (id: string, destination: "todo" | "note", context: NoteContext, interest?: string) => void;
  onDelete: (id: string) => void;
  interests: InterestApi[];
  disabled?: boolean;
};

export function TriageItem({ note, onOrganize, onDelete, interests, disabled = false }: TriageItemProps) {
  const [context, setContext] = useState<NoteContext>("personal");
  const [selectedInterest, setSelectedInterest] = useState<string | undefined>();
  const [isPickerVisible, setIsPickerVisible] = useState(false);

  const translateX = useSharedValue(0);

  const requireInterest = () => {
    if (context === "study" && !selectedInterest) {
      setIsPickerVisible(true);
      return false;
    }
    return true;
  };

  const organizeAsNote = () => {
    if (!requireInterest()) return;
    onOrganize(note.id, "note", context, selectedInterest);
  };

  const organizeAsTodo = () => {
    if (!requireInterest()) return;
    onOrganize(note.id, "todo", context, selectedInterest);
  };

  const panGesture = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-10, 10])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      translateX.value = e.translationX;
    })
    .onEnd(() => {
      if (translateX.value > THRESHOLD) {
        translateX.value = withTiming(
          FLY_DISTANCE,
          { duration: 260, easing: Easing.in(Easing.quad) },
          () => runOnJS(organizeAsNote)(),
        );
      } else if (translateX.value < -THRESHOLD) {
        translateX.value = withTiming(
          -FLY_DISTANCE,
          { duration: 260, easing: Easing.in(Easing.quad) },
          () => runOnJS(organizeAsTodo)(),
        );
      } else {
        translateX.value = withSpring(0, { damping: 22, stiffness: 300 });
      }
    });

  // Card: translates + subtle rotation
  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      {
        rotate: `${interpolate(
          translateX.value,
          [-200, 0, 200],
          [-5, 0, 5],
          Extrapolation.CLAMP,
        )}deg`,
      },
    ],
  }));

  // Left reveal (NOTA — right swipe)
  const noteProgress = useAnimatedStyle(() => {
    const p = interpolate(translateX.value, [0, THRESHOLD], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: interpolate(p, [0, 1], [0.75, 1]) }],
    };
  });

  // Right reveal (TAREFA — left swipe)
  const todoProgress = useAnimatedStyle(() => {
    const p = interpolate(-translateX.value, [0, THRESHOLD], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: interpolate(p, [0, 1], [0.75, 1]) }],
    };
  });

  // Background tint that bleeds in behind the card
  const revealBg = useAnimatedStyle(() => {
    const rightP = interpolate(translateX.value, [0, THRESHOLD * 1.5], [0, 1], Extrapolation.CLAMP);
    const leftP = interpolate(-translateX.value, [0, THRESHOLD * 1.5], [0, 1], Extrapolation.CLAMP);
    const color =
      translateX.value >= 0
        ? interpolateColor(rightP, [0, 1], ["transparent", "rgba(63,174,130,0.18)"])
        : interpolateColor(leftP, [0, 1], ["transparent", "rgba(31,160,255,0.14)"]);
    return { backgroundColor: color };
  });

  return (
    <Reanimated.View layout={LinearTransition.springify()} entering={FadeIn} style={styles.row}>
      {/* Reveal background — behind card */}
      <Reanimated.View style={[StyleSheet.absoluteFill, styles.revealBg, revealBg]}>
        {/* Left side: NOTA label */}
        <Reanimated.View style={[styles.revealLeft, noteProgress]}>
          <Text style={styles.revealIcon}>✦</Text>
          <Text style={[styles.revealLabel, { color: palette.success }]}>NOTA</Text>
        </Reanimated.View>

        {/* Right side: TAREFA label */}
        <Reanimated.View style={[styles.revealRight, todoProgress]}>
          <Text style={[styles.revealLabel, { color: palette.primary }]}>TAREFA</Text>
          <Text style={styles.revealIcon}>→</Text>
        </Reanimated.View>
      </Reanimated.View>

      {/* Swipeable card */}
      <GestureDetector gesture={panGesture}>
        <Reanimated.View style={[cardStyle, { opacity: disabled ? 0.4 : 1 }]}>
          <GlassPanel>
            <Text style={styles.noteText}>{note.text}</Text>

            <View style={styles.footer}>
              {/* Context chips */}
              <View style={styles.contextRow}>
                {(["work", "personal", "study"] as NoteContext[]).map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => {
                      setContext(c);
                      if (c === "study") setIsPickerVisible(true);
                    }}
                    style={[styles.ctxChip, context === c && styles.ctxChipActive]}
                  >
                    <Text style={[styles.ctxChipText, context === c && styles.ctxActiveText]}>
                      {c.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Delete button */}
              <Pressable onPress={() => onDelete(note.id)} disabled={disabled} hitSlop={8}>
                <Trash2 size={16} color={palette.danger} strokeWidth={1.8} />
              </Pressable>
            </View>

            {context === "study" && (
              <Pressable style={styles.studyPicker} onPress={() => setIsPickerVisible(true)}>
                <Text style={styles.studyPickerLabel}>
                  {selectedInterest
                    ? `Interesse: ${interests.find((i) => i.id === selectedInterest)?.title ?? "Selecionado"}`
                    : "Selecionar interesse →"}
                </Text>
              </Pressable>
            )}
          </GlassPanel>
        </Reanimated.View>
      </GestureDetector>

      {/* Swipe hint (only when not disabled) */}
      {!disabled && (
        <View style={styles.hintsRow} pointerEvents="none">
          <Text style={styles.hintText}>← tarefa</Text>
          <Text style={styles.hintText}>nota →</Text>
        </View>
      )}

      {/* Interest picker modal */}
      <Modal
        visible={isPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPickerVisible(false)}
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
                    setSelectedInterest(interest.id);
                    setIsPickerVisible(false);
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
  row: {
    marginBottom: 12,
  },
  revealBg: {
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  revealLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  revealRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: "auto",
  },
  revealIcon: {
    color: palette.textMuted,
    fontSize: 13,
  },
  revealLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  noteText: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  contextRow: {
    flexDirection: "row",
    gap: 6,
  },
  ctxChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  ctxChipActive: {
    backgroundColor: palette.text,
    borderColor: palette.text,
  },
  ctxChipText: {
    fontSize: 9,
    color: palette.textMuted,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  ctxActiveText: {
    color: palette.bg,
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
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  hintsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    marginTop: 5,
  },
  hintText: {
    color: "rgba(161,178,211,0.3)",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.5,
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
