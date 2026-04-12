import { useEffect, useMemo, useState } from "react";
import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Reanimated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import CosmicBackground from "../components/CosmicBackground";
import { useInboxCount, useNoiseless } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

export default function CaptureScreen() {
  const { dispatch } = useNoiseless();
  const inboxCount = useInboxCount();

  const [value, setValue] = useState("");
  const [sentText, setSentText] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const canSubmit = useMemo(() => value.trim().length > 0, [value]);
  const isAlertVisible = inboxCount >= 20;
  const hasText = value.length > 0;

  // — Shared values (all run on UI thread) —
  const focusProgress = useSharedValue(0);
  const alertProgress = useSharedValue(isAlertVisible ? 1 : 0);
  const headerProgress = useSharedValue(1);
  const sendProgress = useSharedValue(0);

  useEffect(() => {
    alertProgress.value = withSpring(isAlertVisible ? 1 : 0, { damping: 22, stiffness: 280 });
  }, [isAlertVisible, alertProgress]);

  useEffect(() => {
    focusProgress.value = withTiming(isFocused ? 1 : 0, { duration: 220 });
  }, [isFocused, focusProgress]);

  useEffect(() => {
    headerProgress.value = withSpring(hasText ? 0 : 1, { damping: 22, stiffness: 200 });
  }, [hasText, headerProgress]);

  // — Animated styles —
  const alertStyle = useAnimatedStyle(() => ({
    opacity: alertProgress.value,
    transform: [{ translateY: interpolate(alertProgress.value, [0, 1], [-60, 0]) }],
  }));

  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerProgress.value,
    transform: [{ translateY: interpolate(headerProgress.value, [0, 1], [-14, 0]) }],
  }));

  // interpolateColor runs on UI thread — no JS-thread jank on focus
  const inputInnerStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      focusProgress.value,
      [0, 1],
      ["rgba(30,31,32,0)", "rgba(30,31,32,1)"],
    ),
    borderColor: interpolateColor(
      focusProgress.value,
      [0, 1],
      ["rgba(255,255,255,0.02)", "rgba(255,255,255,0.10)"],
    ),
  }));

  const inputWrapperStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sendProgress.value, [0, 0.6, 1], [1, 1, 0]),
    transform: [
      { translateY: interpolate(sendProgress.value, [0, 1], [0, 12]) },
      { scale: interpolate(sendProgress.value, [0, 1], [1, 0.96]) },
    ],
  }));

  const sentOverlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sendProgress.value, [0, 0.15, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(sendProgress.value, [0, 1], [0, -90]) }],
  }));

  const handleCapture = () => {
    const text = value.trim();
    if (!text) return;

    setSentText(text);
    setValue("");
    dispatch({ type: "ADD_NOTE", payload: { text } });

    sendProgress.value = 0;
    sendProgress.value = withSequence(
      withTiming(1, { duration: 520, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }),
      withDelay(60, withTiming(0, { duration: 200, easing: Easing.out(Easing.quad) })),
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <CosmicBackground />

      {isAlertVisible && (
        <Reanimated.View style={[styles.alertBanner, alertStyle]}>
          <Text style={styles.alertIcon}>⚠</Text>
          <Text style={styles.alertText}>
            Seu Inbox está colapsando! {inboxCount} ideias precisam de órbita.
          </Text>
        </Reanimated.View>
      )}

      <KeyboardAvoidingView
        style={styles.container}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <View style={styles.inner}>
          {/* Sent-text fly-up overlay */}
          {sentText ? (
            <Reanimated.Text style={[styles.sentOverlay, sentOverlayStyle]} numberOfLines={2}>
              {sentText}
            </Reanimated.Text>
          ) : null}

          {/* Header */}
          <Reanimated.View style={[styles.headerContainer, headerStyle]}>
            <MaskedView maskElement={<Text style={styles.title}>Esvazie sua mente</Text>}>
              <LinearGradient
                colors={["#FFFFFF", "rgba(255,255,255,0.3)"]}
                start={{ x: 0, y: 0.2 }}
                end={{ x: 0, y: 1 }}
              >
                <Text style={[styles.title, { opacity: 0 }]}>Esvazie sua mente</Text>
              </LinearGradient>
            </MaskedView>
            <Text style={styles.subtitle}>
              Capture seus pensamentos antes que eles flutuem para longe.
            </Text>
          </Reanimated.View>

          {/* Input card */}
          <Reanimated.View style={[styles.inputWrapper, inputWrapperStyle]}>
            <Reanimated.View style={[styles.inputInner, inputInnerStyle]}>
              <TextInput
                style={styles.input}
                placeholder="No que está pensando?"
                placeholderTextColor="#7E8BA3"
                value={value}
                onChangeText={setValue}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                multiline
                textAlignVertical="top"
                autoCapitalize="sentences"
                scrollEnabled={false}
              />

              <View style={styles.glowContainer}>
                <View style={styles.glowBlur} />
                <View style={styles.glowLine} />
              </View>

              <View style={styles.panelFooter}>
                <View />
                {canSubmit && (
                  <Pressable onPress={handleCapture}>
                    <Text style={styles.captureActionText}>CAPTURAR</Text>
                  </Pressable>
                )}
              </View>
            </Reanimated.View>
          </Reanimated.View>
        </View>
      </KeyboardAvoidingView>

      <Text style={styles.bottomHint}>NOISELESS</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  inner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  alertBanner: {
    position: "absolute",
    top: Platform.OS === "android" ? 24 : 44,
    left: 16,
    right: 16,
    zIndex: 50,
    backgroundColor: "#FFC107",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  alertIcon: {
    color: "#000",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 12,
    fontWeight: "800",
  },
  alertText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "500",
  },
  headerContainer: {
    marginBottom: 32,
    alignItems: "baseline",
  },
  title: {
    fontSize: 36,
    fontWeight: "500",
    letterSpacing: -1,
    textAlign: "left",
  },
  subtitle: {
    color: "rgba(255,255,255,0.6)",
    marginTop: 8,
    fontSize: 14,
    textAlign: "left",
  },
  inputWrapper: {
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 50,
    elevation: 10,
  },
  inputInner: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  input: {
    minHeight: 120,
    color: "#E3E3E3",
    fontSize: 18,
    lineHeight: 28,
    padding: 24,
  },
  glowContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  glowLine: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(59,130,246,0.5)",
    height: 2,
    marginTop: 2,
  },
  glowBlur: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(59,130,246,0.2)",
    height: 4,
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  panelFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  captureActionText: {
    color: "rgba(96,165,250,0.8)",
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
  },
  sentOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "38%",
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "500",
    letterSpacing: -0.8,
    zIndex: 10,
    paddingHorizontal: 8,
  },
  bottomHint: {
    position: "absolute",
    bottom: 40,
    alignSelf: "center",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 10,
    letterSpacing: 3,
    color: "rgba(255,255,255,0.3)",
  },
});
