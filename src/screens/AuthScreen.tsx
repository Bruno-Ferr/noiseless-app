import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CosmicBackground from "../components/CosmicBackground";
import GlassPanel from "../components/GlassPanel";
import { apiClient, type SessionData } from "../lib/api-client";
import { palette } from "../theme/palette";

type Mode = "login" | "register";

interface AuthScreenProps {
  onAuthenticated: (session: SessionData) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const actionLabel = useMemo(() => (mode === "login" ? "Entrar" : "Criar conta"), [mode]);

  const toggleMode = () => {
    setErrorMessage(null);
    setMode((current) => (current === "login" ? "register" : "login"));
  };

  const submit = async () => {
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage("Informe seu e-mail.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      const session =
        mode === "login"
          ? await apiClient.login(normalizedEmail, password)
          : await apiClient.register({
              email: normalizedEmail,
              password,
              name: name.trim() || undefined,
            });

      onAuthenticated(session);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao autenticar.";
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CosmicBackground />
      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <GlassPanel style={styles.panel}>
          <Text style={styles.title}>Noiseless</Text>
          <Text style={styles.subtitle}>
            {mode === "login"
              ? "Faça login para acessar suas capturas e tarefas salvas."
              : "Crie sua conta para sincronizar seus dados entre dispositivos."}
          </Text>

          {mode === "register" ? (
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Nome (opcional)"
              placeholderTextColor={palette.textMuted}
            />
          ) : null}

          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="email@dominio.com"
            placeholderTextColor={palette.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Senha"
            placeholderTextColor={palette.textMuted}
            secureTextEntry
          />

          {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

          <Pressable style={styles.primaryButton} onPress={submit} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>{actionLabel}</Text>
            )}
          </Pressable>

          <Pressable style={styles.linkButton} onPress={toggleMode} disabled={submitting}>
            <Text style={styles.linkText}>
              {mode === "login"
                ? "Ainda não tem conta? Criar agora"
                : "Já tem conta? Entrar"}
            </Text>
          </Pressable>
        </GlassPanel>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  panel: {
    gap: 12,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: "rgba(255,255,255,0.03)",
    color: palette.text,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    color: palette.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  primaryButton: {
    marginTop: 6,
    backgroundColor: palette.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  linkButton: {
    alignItems: "center",
    paddingVertical: 8,
  },
  linkText: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
});
