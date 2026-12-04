// App-wide state: auth, the signed-in user's data, and shared UI (player,
// add-reel dialog, confirm dialog, toasts).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc, Timestamp, updateDoc } from "firebase/firestore/lite";
import { auth, db } from "./lib/firebase";
import { getAllUserReels, getCategories, getPendingReminders } from "./lib/db";
import type { Category, Reel, Reminder } from "./lib/types";

interface Toast {
  id: number;
  message: string;
  kind: "info" | "error";
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface StoreValue {
  user: User | null;
  authLoading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;

  categories: Category[];
  reels: Reel[];
  pendingReminders: Reminder[];
  dataLoading: boolean;
  refresh: () => Promise<void>;
  reelCount: (categoryId: string) => number;
  patchReel: (id: string, updates: Partial<Reel>) => void;

  activeReel: Reel | null;
  openReel: (reel: Reel) => void;
  closeReel: () => void;

  addReelOpen: boolean;
  setAddReelOpen: (open: boolean) => void;

  toasts: Toast[];
  toast: (message: string, kind?: Toast["kind"]) => void;

  confirmState: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const StoreContext = createContext<StoreValue | null>(null);

// ─── Last-seen vault, kept in this browser so revisits paint instantly ──────
// Fresh data from Firestore replaces it a moment later. Cleared on sign-out.

interface VaultSnapshot {
  categories: Category[];
  reels: Reel[];
  pendingReminders: Reminder[];
}

const cacheKey = (uid: string) => `rv.vault.${uid}`;

function readVault(uid: string): VaultSnapshot | null {
  try {
    const raw = localStorage.getItem(cacheKey(uid));
    if (!raw) return null;
    return JSON.parse(raw, (_k, v) =>
      v && typeof v === "object" && typeof v.__ts === "number" ? Timestamp.fromMillis(v.__ts) : v
    );
  } catch {
    return null;
  }
}

function writeVault(uid: string, snap: VaultSnapshot) {
  try {
    localStorage.setItem(
      cacheKey(uid),
      JSON.stringify(snap, function (this: Record<string, unknown>, k, v) {
        const raw = this[k];
        return raw instanceof Timestamp ? { __ts: raw.toMillis() } : v;
      })
    );
  } catch {
    /* storage full or blocked: the next visit just loads from the network */
  }
}

function clearVault(uid: string) {
  try {
    localStorage.removeItem(cacheKey(uid));
  } catch {
    /* ignore */
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [, setProfileVersion] = useState(0);

  const [categories, setCategories] = useState<Category[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [pendingReminders, setPendingReminders] = useState<Reminder[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeReel, setActiveReel] = useState<Reel | null>(null);
  const [addReelOpen, setAddReelOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<StoreValue["confirmState"]>(null);
  const toastId = useRef(0);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthLoading(false);
      }),
    []
  );

  const toast = useCallback((message: string, kind: Toast["kind"] = "info") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const signIn = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      // Same first-login provisioning as the mobile app
      const ref = doc(db, "users", result.user.uid);
      if (!(await getDoc(ref)).exists()) {
        await setDoc(ref, {
          uid: result.user.uid,
          email: result.user.email ?? "",
          displayName: result.user.displayName ?? "",
          photoURL: result.user.photoURL ?? "",
          createdAt: Timestamp.now(),
        });
      }
    } catch (error: unknown) {
      const code = (error as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      console.error("Sign-in failed:", error);
      toast(
        code === "auth/unauthorized-domain"
          ? "This domain isn't allowed in Firebase Auth yet. Add it under Authentication → Settings → Authorized domains."
          : "Sign-in failed. Please try again.",
        "error"
      );
    }
  }, [toast]);

  const logout = useCallback(async () => {
    if (auth.currentUser) clearVault(auth.currentUser.uid);
    await signOut(auth);
    setCategories([]);
    setReels([]);
    setPendingReminders([]);
    setActiveReel(null);
  }, []);

  const updateDisplayName = useCallback(async (name: string) => {
    if (!auth.currentUser) return;
    await updateProfile(auth.currentUser, { displayName: name });
    await updateDoc(doc(db, "users", auth.currentUser.uid), { displayName: name });
    setProfileVersion((v) => v + 1); // Firebase mutates the User in place
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const [cats, allReels, pending] = await Promise.all([
        getCategories(user.uid),
        getAllUserReels(user.uid),
        getPendingReminders(user.uid),
      ]);
      setCategories(cats);
      setReels(allReels);
      setPendingReminders(pending);
      writeVault(user.uid, { categories: cats, reels: allReels, pendingReminders: pending });
    } catch (error) {
      console.error("Failed to load data:", error);
      toast("Couldn't load your vault. Check your connection.", "error");
    } finally {
      setDataLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    if (user) {
      const cached = readVault(user.uid);
      if (cached) {
        setCategories(cached.categories);
        setReels(cached.reels);
        setPendingReminders(cached.pendingReminders);
        setDataLoading(false);
      } else {
        setDataLoading(true);
      }
      refresh();
    }
  }, [user, refresh]);

  const reelCount = useCallback(
    (categoryId: string) => reels.filter((r) => r.categoryId === categoryId).length,
    [reels]
  );

  const patchReel = useCallback((id: string, updates: Partial<Reel>) => {
    setReels((rs) => rs.map((r) => (r.id === id ? { ...r, ...updates } : r)));
    setActiveReel((r) => (r?.id === id ? { ...r, ...updates } : r));
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setConfirmState({
          ...options,
          resolve: (ok) => {
            setConfirmState(null);
            resolve(ok);
          },
        });
      }),
    []
  );

  const value = useMemo<StoreValue>(
    () => ({
      user,
      authLoading,
      signIn,
      logout,
      updateDisplayName,
      categories,
      reels,
      pendingReminders,
      dataLoading,
      refresh,
      reelCount,
      patchReel,
      activeReel,
      openReel: setActiveReel,
      closeReel: () => setActiveReel(null),
      addReelOpen,
      setAddReelOpen,
      toasts,
      toast,
      confirmState,
      confirm,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, user?.displayName, authLoading, categories, reels, pendingReminders, dataLoading,
      activeReel, addReelOpen, toasts, confirmState, signIn, logout, updateDisplayName,
      refresh, reelCount, patchReel, toast, confirm]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
