import { NativeModules, Platform } from "react-native";

/**
 * Reads and clears all thoughts captured from the home screen widget.
 * Returns an empty array on iOS (widget not implemented) or if nothing is pending.
 */
export async function drainWidgetCaptures(): Promise<string[]> {
  if (Platform.OS !== "android") {
    return [];
  }

  try {
    const json: string = await NativeModules.PendingCapture.readAndClearPending();
    const parsed = JSON.parse(json) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.trim() !== "");
    }
    return [];
  } catch {
    return [];
  }
}
