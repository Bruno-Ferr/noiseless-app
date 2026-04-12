import { StatusBar } from "expo-status-bar";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AppState, type AppStateStatus } from "react-native";
import { useEffect, useRef, useState } from "react";
import CaptureScreen from "./src/screens/CaptureScreen";
import TriageScreen from "./src/screens/TriageScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import ProfileManagementScreen from "./src/screens/ProfileManagementScreen";
import AuthScreen from "./src/screens/AuthScreen";
import { NoiselessProvider, useNoiseless } from "./src/store/NoiselessStore";
import { palette } from "./src/theme/palette";
import { apiClient, type SessionData } from "./src/lib/api-client";
import {
  flushPendingNavigation,
  navigationRef,
} from "./src/navigation/navigation-ref";
import {
  cancelPersistentCaptureNotification,
  handleInitialCaptureNotification,
  setupPersistentCaptureNotification,
  subscribeCaptureNotificationPress,
} from "./src/services/capture-notification";
import { drainWidgetCaptures } from "./src/services/pending-captures";

const Tab = createBottomTabNavigator();
const queryClient = new QueryClient();

/**
 * Runs on every foreground transition:
 * 1. Drains captures typed in the home screen widget (enqueues them as ADD_NOTE).
 * 2. Calls refresh() so the store flushes the offline queue and re-fetches.
 */
function ForegroundSyncManager() {
  const { dispatch, refresh } = useNoiseless();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    const onForeground = async () => {
      const pending = await drainWidgetCaptures();
      for (const text of pending) {
        dispatch({ type: "ADD_NOTE", payload: { text } });
      }
      await refresh();
    };

    // Run on mount (covers cold-start from widget tap)
    void onForeground();

    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === "active") {
        void onForeground();
      }
      appState.current = next;
    });

    return () => sub.remove();
  }, [dispatch, refresh]);

  return null;
}

const noiselessTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.bg,
    card: palette.bgSoft,
    text: palette.text,
    border: "rgba(161, 178, 211, 0.18)",
    primary: palette.primary,
  },
};

export default function App() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [authBootstrapping, setAuthBootstrapping] = useState(true);

  useEffect(() => {
    void (async () => {
      const current = await apiClient.getCurrentSession();
      setSession(current);
      setAuthBootstrapping(false);
    })();
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    const unsubscribe = subscribeCaptureNotificationPress();

    void (async () => {
      await setupPersistentCaptureNotification();
      await handleInitialCaptureNotification();
    })();

    return () => {
      unsubscribe();
    };
  }, [session]);

  const handleLogout = async () => {
    await apiClient.logout();
    await cancelPersistentCaptureNotification();
    setSession(null);
  };

  if (authBootstrapping) {
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.bg }}>
        <StatusBar style="light" />
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        {session ? (
          <NoiselessProvider key={session.user.id}>
            <ForegroundSyncManager />
            <NavigationContainer
              ref={navigationRef}
              theme={noiselessTheme}
              onReady={flushPendingNavigation}
            >
              <StatusBar style="light" />
              <Tab.Navigator
                screenOptions={{
                  headerShown: false,
                  tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: "700",
                    marginBottom: 3,
                  },
                  tabBarStyle: {
                    position: "absolute",
                    left: 12,
                    right: 12,
                    bottom: 14,
                    height: 64,
                    borderRadius: 18,
                    borderTopWidth: 1,
                    borderTopColor: "rgba(161, 178, 211, 0.18)",
                    backgroundColor: "rgba(16, 22, 36, 0.94)",
                  },
                  tabBarActiveTintColor: palette.primary,
                  tabBarInactiveTintColor: palette.textMuted,
                }}
              >
                <Tab.Screen
                  name="Captura"
                  component={CaptureScreen}
                  options={{
                    tabBarIcon: ({ color, size }) => (
                      <Ionicons name="sparkles-outline" size={size} color={color} />
                    ),
                  }}
                />
                <Tab.Screen
                  name="Triagem"
                  component={TriageScreen}
                  options={{
                    tabBarIcon: ({ color, size }) => (
                      <Ionicons name="git-branch-outline" size={size} color={color} />
                    ),
                  }}
                />
                <Tab.Screen
                  name="Dashboard"
                  component={DashboardScreen}
                  options={{
                    tabBarIcon: ({ color, size }) => (
                      <Ionicons name="layers-outline" size={size} color={color} />
                    ),
                  }}
                />
                <Tab.Screen
                  name="Perfil"
                  options={{
                    tabBarIcon: ({ color, size }) => (
                      <Ionicons name="person-circle-outline" size={size} color={color} />
                    ),
                  }}
                >
                  {() => <ProfileManagementScreen onLogout={() => void handleLogout()} />}
                </Tab.Screen>
              </Tab.Navigator>
            </NavigationContainer>
          </NoiselessProvider>
        ) : (
          <AuthScreen onAuthenticated={setSession} />
        )}
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
