import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Focus, Plus, Trash2 } from "lucide-react-native";
import GlassPanel from "../components/GlassPanel";
import { PullToRefresh } from "../components/PullToRefresh";
import { apiClient, getApiBaseUrl, setApiBaseUrl } from "../lib/api-client";
import type { ActiveFocusApi, InterestApi } from "../lib/api-contract";
import { useNoiseless } from "../store/NoiselessStore";
import { palette } from "../theme/palette";

interface ProfileManagementScreenProps {
  onLogout?: () => void;
}

export default function ProfileManagementScreen({ onLogout }: ProfileManagementScreenProps) {
  const { state, refresh } = useNoiseless();

  const [apiUrl, setApiUrlLocal] = useState("");
  const [savingServer, setSavingServer] = useState(false);
  const [serverSaved, setServerSaved] = useState(false);

  const [showAddInterest, setShowAddInterest] = useState(false);
  const [newInterestTitle, setNewInterestTitle] = useState("");
  const [newInterestCategory, setNewInterestCategory] = useState("");

  const [interests, setInterests] = useState<InterestApi[]>([]);
  const [activeFoci, setActiveFoci] = useState<ActiveFocusApi[]>([]);
  const [loadingInterests, setLoadingInterests] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedInterest, setSelectedInterest] = useState<InterestApi | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [weeklyObjective, setWeeklyObjective] = useState("");

  const activeFocusByInterestId = useMemo(() => {
    const map = new Map<string, ActiveFocusApi>();
    for (const focus of activeFoci) {
      if (focus.status === "active") {
        map.set(focus.interestId, focus);
      }
    }
    return map;
  }, [activeFoci]);

  const activeInterestIds = useMemo(() => {
    return new Set(activeFoci.filter((f) => f.status === "active").map((f) => f.interestId));
  }, [activeFoci]);

  const activeCount = useMemo(() => {
    return activeFoci.filter((f) => f.status === "active").length;
  }, [activeFoci]);

  const maintenanceInterests = useMemo(() => {
    return interests.filter((i) => i.isMaintenance);
  }, [interests]);

  const loadInterestData = async () => {
    setLoadingInterests(true);
    try {
      const [nextInterests, nextFoci] = await Promise.all([
        apiClient.listInterests(),
        apiClient.listActiveFoci(),
      ]);
      setInterests(nextInterests);
      setActiveFoci(nextFoci);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao carregar interesses.";
      Alert.alert("Erro", message);
    } finally {
      setLoadingInterests(false);
    }
  };

  useEffect(() => {
    void getApiBaseUrl().then(setApiUrlLocal);
    void loadInterestData();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadInterestData();
    setIsRefreshing(false);
  };

  const handleSaveServer = async () => {
    const trimmed = apiUrl.trim();
    if (!trimmed) return;

    setSavingServer(true);
    try {
      await setApiBaseUrl(trimmed);
      setServerSaved(true);
      await Promise.all([refresh(), loadInterestData()]);
      setTimeout(() => setServerSaved(false), 2000);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel salvar o servidor.";
      Alert.alert("Erro", message);
    } finally {
      setSavingServer(false);
    }
  };

  const handleAddInterest = async () => {
    if (!newInterestTitle.trim() || !newInterestCategory.trim()) {
      Alert.alert("Erro", "Preencha o titulo e a categoria.");
      return;
    }

    try {
      await apiClient.createInterest({
        title: newInterestTitle.trim(),
        category: newInterestCategory.trim(),
      });
      await loadInterestData();
      setNewInterestTitle("");
      setNewInterestCategory("");
      setShowAddInterest(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel adicionar o interesse.";
      Alert.alert("Erro", message);
    }
  };

  const openInterestModal = (interest: InterestApi) => {
    setSelectedInterest(interest);
    const focus = activeFocusByInterestId.get(interest.id);
    setWeeklyObjective(focus?.weeklyObjective ?? interest.savedObjective ?? "");
    setModalVisible(true);
  };

  const handleSaveObjectiveOnly = async () => {
    if (!selectedInterest) return;

    try {
      await apiClient.patchInterest(selectedInterest.id, { savedObjective: weeklyObjective });

      const existingFocus = activeFocusByInterestId.get(selectedInterest.id);
      if (existingFocus) {
        await apiClient.patchFocus(existingFocus.id, { weeklyObjective });
      }

      await loadInterestData();
      setModalVisible(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel salvar o objetivo.";
      Alert.alert("Erro", message);
    }
  };

  const handleActivateFocus = async () => {
    if (!selectedInterest) return;

    const objective = weeklyObjective.trim();
    if (!objective) {
      Alert.alert("Aviso", "Defina um objetivo semanal primeiro.");
      return;
    }

    const existingFocus = activeFocusByInterestId.get(selectedInterest.id);
    if (!existingFocus && activeCount >= 2) {
      Alert.alert("Limite", "Voce ja possui 2 focos ativos.");
      return;
    }

    try {
      if (existingFocus) {
        await apiClient.patchFocus(existingFocus.id, {
          status: "active",
          weeklyObjective: objective,
        });
      } else {
        await apiClient.createFocus({
          interestId: selectedInterest.id,
          weeklyObjective: objective,
        });
      }

      await apiClient.patchInterest(selectedInterest.id, {
        isMaintenance: false,
        savedObjective: objective,
      });

      await loadInterestData();
      setModalVisible(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel ativar o foco.";
      Alert.alert("Erro", message);
    }
  };

  const handleCompleteFocus = async () => {
    if (!selectedInterest) return;

    try {
      const existingFocus = activeFocusByInterestId.get(selectedInterest.id);
      if (existingFocus) {
        await apiClient.completeFocus(existingFocus.id);
      }

      await apiClient.patchInterest(selectedInterest.id, { isMaintenance: true });
      await loadInterestData();
      setModalVisible(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel concluir o foco.";
      Alert.alert("Erro", message);
    }
  };

  const handleCancelFocus = async () => {
    if (!selectedInterest) return;

    try {
      const existingFocus = activeFocusByInterestId.get(selectedInterest.id);
      if (existingFocus) {
        await apiClient.patchFocus(existingFocus.id, { status: "canceled" });
      }

      await apiClient.patchInterest(selectedInterest.id, { isMaintenance: true });
      await loadInterestData();
      setModalVisible(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel cancelar o foco.";
      Alert.alert("Erro", message);
    }
  };

  const handleDeleteInterest = () => {
    if (!selectedInterest) return;

    Alert.alert("Confirmar exclusao", `Deseja excluir "${selectedInterest.title}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            const existingFocus = activeFocusByInterestId.get(selectedInterest.id);
            if (existingFocus) {
              await apiClient.completeFocus(existingFocus.id);
            }
            await apiClient.deleteInterest(selectedInterest.id);
            await loadInterestData();
            setModalVisible(false);
          } catch (error) {
            const message = error instanceof Error ? error.message : "Nao foi possivel excluir o interesse.";
            Alert.alert("Erro", message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <PullToRefresh
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            progressBackgroundColor={palette.primary}
          />
        }
      >
        <Text style={styles.title}>Gestao de Perfil</Text>
        <Text style={styles.subtitle}>Centro de comando para foco, rotina e interesses.</Text>

        <GlassPanel style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={[styles.statusDot, state.errorMessage ? styles.dotRed : styles.dotGreen]} />
            <Text style={styles.sectionTitle}>SERVIDOR</Text>
          </View>
          <TextInput
            style={styles.input}
            value={apiUrl}
            onChangeText={setApiUrlLocal}
            placeholder="http://192.168.x.x:3000"
            placeholderTextColor={palette.textMuted}
            keyboardType="url"
            autoCapitalize="none"
          />
          <Pressable onPress={handleSaveServer} style={styles.primaryButton}>
            {savingServer ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>{serverSaved ? "Salvo!" : "Salvar Conexao"}</Text>
            )}
          </Pressable>

          {onLogout ? (
            <Pressable onPress={onLogout} style={styles.logoutButton}>
              <Text style={styles.logoutButtonText}>Sair da conta</Text>
            </Pressable>
          ) : null}
        </GlassPanel>

        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <Focus size={16} color={palette.primary} />
              <Text style={styles.sectionTitle}>BIBLIOTECA DE INTERESSES</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeCount}/2 ATIVOS</Text>
            </View>
          </View>

          <Pressable style={styles.addButton} onPress={() => setShowAddInterest(!showAddInterest)}>
            <Plus size={14} color={palette.primary} />
            <Text style={styles.addButtonText}>ADICIONAR</Text>
          </Pressable>

          {showAddInterest && (
            <GlassPanel style={styles.addPanel}>
              <TextInput
                style={styles.input}
                placeholder="Nome do interesse"
                placeholderTextColor={palette.textMuted}
                value={newInterestTitle}
                onChangeText={setNewInterestTitle}
              />
              <TextInput
                style={styles.input}
                placeholder="Categoria (ex: Estudo)"
                placeholderTextColor={palette.textMuted}
                value={newInterestCategory}
                onChangeText={setNewInterestCategory}
              />
              <View style={styles.rowEnd}>
                <Pressable onPress={() => setShowAddInterest(false)} style={styles.cancelButton}>
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </Pressable>
                <Pressable onPress={handleAddInterest} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Salvar</Text>
                </Pressable>
              </View>
            </GlassPanel>
          )}

          {loadingInterests ? (
            <ActivityIndicator size="small" color={palette.primary} style={{ marginTop: 8 }} />
          ) : null}

          <View style={styles.grid}>
            {interests.map((interest) => {
              const isActive = activeInterestIds.has(interest.id);
              return (
                <Pressable key={interest.id} onPress={() => openInterestModal(interest)}>
                  <GlassPanel style={[styles.interestCard, isActive && styles.interestCardActive]}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.interestTitle} numberOfLines={1}>
                        {interest.title}
                      </Text>
                      <View style={[styles.smallBadge, isActive ? styles.badgeActive : styles.badgeInactive]}>
                        <Text style={[styles.smallBadgeText, isActive && styles.textPrimary]}>
                          {isActive ? "FOCO" : "MANUT."}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.interestCategory}>{interest.category}</Text>
                  </GlassPanel>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <ScrollView 
              bounces={false} 
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>{selectedInterest?.title}</Text>
              <Text style={styles.modalSubtitle}>{selectedInterest?.category}</Text>

              <Text style={styles.inputLabel}>Objetivo Semanal</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                value={weeklyObjective}
                onChangeText={setWeeklyObjective}
                placeholder="O que voce quer alcancar?"
                placeholderTextColor={palette.textMuted}
                scrollEnabled={false}
              />

              {selectedInterest && activeInterestIds.has(selectedInterest.id) ? (
                <>
                  <Pressable style={styles.primaryButton} onPress={handleSaveObjectiveOnly}>
                    <Text style={styles.primaryButtonText}>Atualizar Objetivo</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryButton} onPress={handleCompleteFocus}>
                    <Text style={styles.secondaryButtonText}>Concluir Foco</Text>
                  </Pressable>
                  <Pressable style={[styles.secondaryButton, styles.cancelFocusButton]} onPress={handleCancelFocus}>
                    <Text style={[styles.secondaryButtonText, styles.cancelFocusButtonText]}>Cancelar Foco</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable style={styles.primaryButton} onPress={handleActivateFocus}>
                    <Text style={styles.primaryButtonText}>Ativar Foco</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryButton} onPress={handleSaveObjectiveOnly}>
                    <Text style={styles.secondaryButtonText}>Salvar Objetivo (S/ Ativar)</Text>
                  </Pressable>
                </>
              )}

              <Pressable style={styles.dangerButton} onPress={handleDeleteInterest}>
                <Trash2 size={14} color={palette.danger} />
                <Text style={styles.dangerButtonText}>Excluir Interesse</Text>
              </Pressable>

              <Pressable style={styles.closeModalButton} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Fechar</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.bg },
  scroll: { padding: 18, paddingBottom: 60, gap: 24 },
  title: { color: palette.text, fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { color: palette.textMuted, fontSize: 13, marginBottom: 10 },

  section: { gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: "#D5E1F8", fontWeight: "700", fontSize: 11, letterSpacing: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowEnd: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 10 },

  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dotGreen: { backgroundColor: palette.success },
  dotRed: { backgroundColor: palette.danger },

  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: "rgba(255,255,255,0.03)",
    color: palette.text,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  textArea: { minHeight: 100, textAlignVertical: "top", paddingTop: 12 },
  inputLabel: { color: palette.textMuted, fontSize: 11, fontWeight: "700", marginBottom: 6, marginTop: 10 },

  primaryButton: {
    backgroundColor: palette.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  logoutButton: {
    marginTop: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(213, 96, 106, 0.45)",
    backgroundColor: "rgba(213, 96, 106, 0.15)",
    borderRadius: 8,
    paddingVertical: 10,
  },
  logoutButtonText: { color: palette.danger, fontWeight: "700", fontSize: 12 },
  secondaryButton: {
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: palette.border,
    marginTop: 8,
  },
  secondaryButtonText: { color: palette.text, fontWeight: "600", fontSize: 12 },
  cancelFocusButton: {
    borderColor: "rgba(213, 96, 106, 0.45)",
    backgroundColor: "rgba(213, 96, 106, 0.12)",
  },
  cancelFocusButtonText: {
    color: "#F09AA3",
  },
  cancelButton: { paddingVertical: 10, paddingHorizontal: 16, justifyContent: "center" },
  cancelButtonText: { color: palette.textMuted, fontWeight: "600", fontSize: 12 },

  dangerButton: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "rgba(213, 96, 106, 0.1)",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  dangerButtonText: { color: palette.danger, fontWeight: "700", fontSize: 12 },

  badge: { backgroundColor: "rgba(31, 160, 255, 0.15)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 },
  badgeText: { color: palette.primary, fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },

  addButton: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6 },
  addButtonText: { color: palette.primary, fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
  addPanel: { padding: 12, marginBottom: 10 },

  grid: { gap: 10 },
  interestCard: { padding: 14, borderWidth: 1, borderColor: "transparent" },
  interestCardActive: { borderColor: "rgba(31, 160, 255, 0.3)", backgroundColor: "rgba(31, 160, 255, 0.05)" },
  interestTitle: { color: palette.text, fontSize: 15, fontWeight: "600", flex: 1 },
  interestCategory: { color: palette.textMuted, fontSize: 11, marginTop: 4 },

  smallBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeActive: { backgroundColor: "rgba(31, 160, 255, 0.2)" },
  badgeInactive: { backgroundColor: "rgba(255,255,255,0.08)" },
  smallBadgeText: { fontSize: 9, fontWeight: "700", color: palette.textMuted, letterSpacing: 0.5 },
  textPrimary: { color: palette.primary },

  chipContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: palette.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  chipText: { color: palette.textMuted, fontSize: 11, fontWeight: "600" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: "#12141A",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    maxHeight: "90%",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  modalTitle: { color: palette.text, fontSize: 20, fontWeight: "700" },
  modalSubtitle: { color: palette.primary, fontSize: 12, fontWeight: "600", marginBottom: 16 },
  closeModalButton: { marginTop: 16, alignItems: "center", paddingVertical: 10 },
});
