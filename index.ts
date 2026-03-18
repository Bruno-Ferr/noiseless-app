import { registerRootComponent } from "expo";
import notifee, { EventType } from "@notifee/react-native";

import App from "./App";
import { CAPTURE_NOTIFICATION_ID } from "./src/services/capture-notification";

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS && detail.notification?.id === CAPTURE_NOTIFICATION_ID) {
    // Abrir a tela acontece no boot do app via getInitialNotification.
    return;
  }
});

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
