import { StatusBar } from "expo-status-bar";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useEffect } from "react";
import CaptureScreen from "./src/screens/CaptureScreen";
import TriageScreen from "./src/screens/TriageScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import ProfileManagementScreen from "./src/screens/ProfileManagementScreen";
import { NoiselessProvider } from "./src/store/NoiselessStore";
import { palette } from "./src/theme/palette";
import {
  flushPendingNavigation,
  navigationRef,
} from "./src/navigation/navigation-ref";
import {
  handleInitialCaptureNotification,
  setupPersistentCaptureNotification,
  subscribeCaptureNotificationPress,
} from "./src/services/capture-notification";

const Tab = createBottomTabNavigator();
const queryClient = new QueryClient();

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
  useEffect(() => {
    const unsubscribe = subscribeCaptureNotificationPress();

    void (async () => {
      await setupPersistentCaptureNotification();
      await handleInitialCaptureNotification();
    })();

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <NoiselessProvider>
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
                component={ProfileManagementScreen}
                options={{
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons name="person-circle-outline" size={size} color={color} />
                  ),
                }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        </NoiselessProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
