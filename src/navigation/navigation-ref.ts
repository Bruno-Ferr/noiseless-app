import { createNavigationContainerRef } from "@react-navigation/native";

export type RootTabParamList = {
  Captura: undefined;
  Triagem: undefined;
  Dashboard: undefined;
  Perfil: undefined;
};

export const navigationRef = createNavigationContainerRef<RootTabParamList>();

let pendingRoute: keyof RootTabParamList | null = null;

export const navigateToTab = (routeName: keyof RootTabParamList) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(routeName);
    return;
  }

  pendingRoute = routeName;
};

export const flushPendingNavigation = () => {
  if (!pendingRoute || !navigationRef.isReady()) {
    return;
  }

  navigationRef.navigate(pendingRoute);
  pendingRoute = null;
};
