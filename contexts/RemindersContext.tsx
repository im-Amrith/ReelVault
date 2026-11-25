// Shares the number of active (pending) reminders with the nav bar badge, and
// keeps scheduled notifications in step whenever reminders change.

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { getAllPendingReminders } from "../services/firestore";
import { syncReminderNotifications } from "../services/notifications";

interface RemindersContextType {
  /** Number of pending reminders for the signed-in user. */
  activeCount: number;
  /** Re-read pending reminders; call after adding, completing or deleting any. */
  refreshReminders: () => Promise<void>;
}

const RemindersContext = createContext<RemindersContextType>({
  activeCount: 0,
  refreshReminders: async () => {},
});

export function RemindersProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [activeCount, setActiveCount] = useState(0);

  const refreshReminders = useCallback(async () => {
    if (!user?.uid) {
      setActiveCount(0);
      return;
    }
    try {
      const pending = await getAllPendingReminders(user.uid);
      setActiveCount(pending.length);
      await syncReminderNotifications(pending);
    } catch (error) {
      console.error("Failed to refresh reminders:", error);
    }
  }, [user?.uid]);

  useEffect(() => {
    refreshReminders();
  }, [refreshReminders]);

  return (
    <RemindersContext.Provider value={{ activeCount, refreshReminders }}>
      {children}
    </RemindersContext.Provider>
  );
}

export function useReminders() {
  return useContext(RemindersContext);
}
