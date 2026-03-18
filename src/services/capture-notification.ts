import { Platform } from "react-native";
import notifee, {
  AndroidImportance,
  EventType,
  type Event,
  type InitialNotification,
} from "@notifee/react-native";
import { navigateToTab } from "../navigation/navigation-ref";

const CAPTURE_CHANNEL_ID = "capture-shortcut";
export const CAPTURE_NOTIFICATION_ID = "capture-persistent";

const isCapturePress = (event: Event | InitialNotification | null | undefined) => {
  if (!event) {
    return false;
  }

  const notification = "detail" in event ? event.detail.notification : event.notification;
  const type = "type" in event ? event.type : EventType.PRESS;

  return type === EventType.PRESS && notification?.id === CAPTURE_NOTIFICATION_ID;
};

export const openCaptureScreen = () => {
  navigateToTab("Captura");
};

export const setupPersistentCaptureNotification = async () => {
  if (Platform.OS !== "android") {
    return;
  }

  await notifee.requestPermission();

  await notifee.createChannel({
    id: CAPTURE_CHANNEL_ID,
    name: "Captura Rapida",
    importance: AndroidImportance.HIGH,
  });

  await notifee.displayNotification({
    id: CAPTURE_NOTIFICATION_ID,
    title: "Noiseless pronto para capturar",
    body: "Toque para abrir a tela de captura.",
    android: {
      channelId: CAPTURE_CHANNEL_ID,
      smallIcon: "ic_launcher",
      ongoing: true,
      autoCancel: false,
      pressAction: {
        id: "open-capture",
        launchActivity: "default",
      },
    },
  });
};

export const subscribeCaptureNotificationPress = () =>
  notifee.onForegroundEvent((event) => {
    if (isCapturePress(event)) {
      openCaptureScreen();
    }
  });

export const handleInitialCaptureNotification = async () => {
  const initialNotification = await notifee.getInitialNotification();

  if (isCapturePress(initialNotification)) {
    openCaptureScreen();
  }
};

export const cancelPersistentCaptureNotification = async () => {
  if (Platform.OS !== "android") {
    return;
  }

  await notifee.cancelNotification(CAPTURE_NOTIFICATION_ID);
};
