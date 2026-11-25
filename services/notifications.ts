// Local notifications for reminders.
// Rather than tracking a notification ID per reminder, every sync cancels all
// scheduled notifications and reschedules one for each pending future reminder.

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import type { Reminder } from "../types/schema";

const ENABLED_KEY = "notificationsEnabled";
const CHANNEL_ID = "reminders";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getNotificationsEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ENABLED_KEY)) !== "false";
  } catch {
    return true;
  }
}

/**
 * Turn reminder notifications on or off. Returns the resulting state, which is
 * false if the user denies the system permission prompt.
 */
export async function setNotificationsEnabled(enabled: boolean): Promise<boolean> {
  const granted = enabled ? await ensurePermission() : false;
  await AsyncStorage.setItem(ENABLED_KEY, String(granted));
  return granted;
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Reminders",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Reschedule notifications so they match the given pending reminders. */
export async function syncReminderNotifications(pending: Reminder[]): Promise<void> {
  if (Platform.OS === "web") return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await getNotificationsEnabled()) || !(await ensurePermission())) return;

  const now = Date.now();
  for (const reminder of pending) {
    const due = reminder.dueDate?.toDate?.();
    if (!due || due.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: "Reel Vault reminder", body: reminder.title },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: due,
        channelId: CHANNEL_ID,
      },
    });
  }
}
