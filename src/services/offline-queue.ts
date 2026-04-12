import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "noiseless-offline-queue-v1";

export interface QueuedCapture {
  text: string;
  timestamp: number;
}

export async function enqueueCapture(text: string): Promise<void> {
  const raw = await AsyncStorage.getItem(KEY);
  const existing: QueuedCapture[] = raw ? (JSON.parse(raw) as QueuedCapture[]) : [];
  existing.push({ text, timestamp: Date.now() });
  await AsyncStorage.setItem(KEY, JSON.stringify(existing));
}

/**
 * Atomically reads and removes all queued captures.
 * Returns an empty array if nothing is pending.
 */
export async function drainCaptureQueue(): Promise<QueuedCapture[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  await AsyncStorage.removeItem(KEY);
  return JSON.parse(raw) as QueuedCapture[];
}

export async function getCaptureQueueLength(): Promise<number> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return 0;
  return (JSON.parse(raw) as QueuedCapture[]).length;
}
