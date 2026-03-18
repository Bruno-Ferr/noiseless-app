import { useEffect, useMemo, useRef, useState } from "react";
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CosmicBackground from "../components/CosmicBackground";
// Assumindo que você ainda quer usar o GlassPanel como base, mas ajustado
import GlassPanel from "../components/GlassPanel"; 
import { useInboxCount, useNoiseless } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

export default function CaptureScreen() {
  const { dispatch, state } = useNoiseless();
  const inboxCount = useInboxCount();
  
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [sentText, setSentText] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  // Animações
  const sendAnim = useRef(new Animated.Value(0)).current;
  const alertAnim = useRef(new Animated.Value(inboxCount >= 20 ? 1 : 0)).current;
  const headerAnim = useRef(new Animated.Value(1)).current; // 1 = Visível, 0 = Invisível
  const focusAnim = useRef(new Animated.Value(0)).current;  // 0 = Blur, 1 = Foco

  const canSubmit = useMemo(() => value.trim().length > 0, [value]);
  const isAlertVisible = inboxCount >= 20;

  // Animação do Alerta Topo
  useEffect(() => {
    Animated.timing(alertAnim, {
      toValue: isAlertVisible ? 1 : 0,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [alertAnim, isAlertVisible]);

  // Animação do Foco no Input (Background color não suporta native driver)
  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 300,
      useNativeDriver: false, 
    }).start();
  }, [isFocused, focusAnim]);

  // Fade do Header quando digita ou envia
  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: value.length > 0 || sending ? 0 : 1,
      duration: 400,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [value, sending, headerAnim]);

  // Animação de Envio
  useEffect(() => {
    if (!sending) return;

    sendAnim.setValue(0);

    Animated.sequence([
      Animated.timing(sendAnim, {
        toValue: 1,
        duration: 600,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: true,
      }),
      Animated.delay(120),
      Animated.timing(sendAnim, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setSending(false);
      }
    });
  }, [sendAnim, sending]);

  const handleCapture = () => {
    const text = value.trim();
    if (!text) return;

    setSentText(text);
    setSending(true);
    dispatch({ type: "ADD_NOTE", payload: { text } });
    setValue("");
  };

  // Interpoladores do Envio
  const sentOpacity = sendAnim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [1, 1, 0],
  });
  const sentTranslateY = sendAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -100],
  });
  const sentScale = sendAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.9],
  });
  
  // Interpoladores do Container (Card afunda ao enviar)
  const containerOpacity = sendAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const containerTranslateY = sendAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 10],
  });
  const containerScale = sendAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.95],
  });

  // Interpolação de Cores
  const backgroundColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(30, 31, 32, 0)", "rgba(30, 31, 32, 1)"],
  });
  const borderColor = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(255, 255, 255, 0.02)", "rgba(255, 255, 255, 0.1)"],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <CosmicBackground />

      {/* Alerta Global no Topo */}
      {isAlertVisible ? (
        <Animated.View
          style={[
            styles.alertBanner,
            {
              opacity: alertAnim,
              transform: [
                {
                  translateY: alertAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-60, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.alertIcon}>⚠</Text>
          <Text style={styles.alertText}>
            Seu Inbox está colapsando! {inboxCount} ideias precisam de órbita.
          </Text>
        </Animated.View>
      ) : null}

      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Texto Flutuante de Envio */}
        {sending ? (
          <Animated.Text
            style={[
              styles.sentOverlay,
              {
                opacity: sentOpacity,
                transform: [{ translateY: sentTranslateY }, { scale: sentScale }],
              },
            ]}
          >
            {sentText}
          </Animated.Text>
        ) : null}

        <View style={styles.centerWrapper}>
          {/* Header Animado */}
          <Animated.View
            style={[
              styles.headerContainer,
              {
                opacity: headerAnim,
                transform: [
                  {
                    translateY: headerAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-20, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <MaskedView
              maskElement={<Text style={styles.title}>Esvazie sua mente</Text>}
            >
              <LinearGradient
                colors={['#FFFFFF', 'rgba(255, 255, 255, 0.3)']} // Branco sólido no topo, 30% de opacidade na base
                start={{ x: 0, y: 0.2 }}
                end={{ x: 0, y: 1 }}
              >
                {/* Texto invisível aqui apenas para dar o tamanho correto para o gradiente */}
                <Text style={[styles.title, { opacity: 0 }]}>Esvazie sua mente</Text>
              </LinearGradient>
            </MaskedView>
            <Text style={styles.subtitle}>
              Capture seus pensamentos antes que eles flutuem para longe.
            </Text>
          </Animated.View>

          {/* Container Principal do Input */}
          <Animated.View
            style={[
              styles.inputWrapper,
              {
                opacity: containerOpacity,
                transform: [
                  { translateY: containerTranslateY },
                  { scale: containerScale },
                ],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.inputInner,
                {
                  backgroundColor,
                  borderColor,
                },
              ]}
            >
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
              />

              {/* Linha de Brilho (Glow) */}
              <View style={styles.glowContainer}>
                <View style={styles.glowBlur} />
                <View style={styles.glowLine} />
              </View>

              <View style={styles.panelFooter}>
                <View />
                {canSubmit && (
                  <Pressable
                    onPress={handleCapture}
                    disabled={!canSubmit || state.isSyncing || sending}
                  >
                    <Animated.Text style={styles.captureActionText}>
                      {state.isSyncing ? <Text>SINCRONIZANDO...</Text> : <Text>CAPTURAR</Text>}
                    </Animated.Text>
                  </Pressable>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>

      {/* Hint de rodapé */}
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
  centerWrapper: {
    width: "100%",
    maxWidth: 600, // Limite para tablets
    alignSelf: "center",
  },
  alertBanner: {
    position: "absolute",
    top: Platform.OS === "android" ? 24 : 44, // Ajuste fino para status bar
    left: 16,
    right: 16,
    zIndex: 50,
    backgroundColor: "#FFC107", // Cor do "accent" de alerta no desktop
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
    backgroundColor: "rgba(59, 130, 246, 0.5)", // blue-500 com opacidade
    height: 2,
    marginTop: 2,
  },
  glowBlur: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(59, 130, 246, 0.2)",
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
    color: "rgba(96, 165, 250, 0.8)", // blue-400
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
  },
  sentOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    top: "40%",
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -1,
    zIndex: 10,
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