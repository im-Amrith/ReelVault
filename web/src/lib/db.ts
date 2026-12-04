// Firestore access — mirrors services/firestore.ts in the mobile app so both
// read and write exactly the same documents.

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore/lite";
import { db } from "./firebase";
import type { Category, Reel, Reminder } from "./types";

function withIds<T>(snap: { docs: { id: string; data: () => unknown }[] }): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
}

const millis = (t?: Timestamp) => t?.toMillis?.() ?? 0;

// ─── Categories ──────────────────────────────────────────────────

export async function getCategories(userId: string): Promise<Category[]> {
  const snap = await getDocs(query(collection(db, "categories"), where("userId", "==", userId)));
  return withIds<Category>(snap).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function createCategory(userId: string, name: string): Promise<string> {
  const ref = await addDoc(collection(db, "categories"), {
    userId,
    name,
    coverImage: "",
    order: Date.now(),
    createdAt: Timestamp.now(),
  });
  return ref.id;
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<void> {
  await updateDoc(doc(db, "categories", id), updates);
}

/** Delete a category, every reel in it, and reminders attached to those reels. */
export async function deleteCategoryWithReels(userId: string, categoryId: string): Promise<void> {
  const reelsSnap = await getDocs(
    query(collection(db, "reels"), where("categoryId", "==", categoryId))
  );
  const reelIds = new Set(reelsSnap.docs.map((d) => d.id));
  const remindersSnap = reelIds.size
    ? await getDocs(query(collection(db, "reminders"), where("userId", "==", userId)))
    : null;
  const reminderRefs =
    remindersSnap?.docs.filter((d) => reelIds.has(d.data().reelId)).map((d) => d.ref) ?? [];

  // Category goes last so a partial failure never leaves orphaned reels behind
  const refs = [...reminderRefs, ...reelsSnap.docs.map((d) => d.ref), doc(db, "categories", categoryId)];
  for (let i = 0; i < refs.length; i += 500) {
    const batch = writeBatch(db);
    refs.slice(i, i + 500).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

// ─── Reels ───────────────────────────────────────────────────────

export async function getReelsByCategory(categoryId: string): Promise<Reel[]> {
  const snap = await getDocs(
    query(collection(db, "reels"), where("categoryId", "==", categoryId), orderBy("createdAt", "desc"))
  );
  return withIds<Reel>(snap);
}

export async function getAllUserReels(userId: string): Promise<Reel[]> {
  const snap = await getDocs(query(collection(db, "reels"), where("userId", "==", userId)));
  return withIds<Reel>(snap).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
}

export async function saveReel(data: Omit<Reel, "id" | "createdAt">): Promise<string> {
  const ref = await addDoc(collection(db, "reels"), { ...data, createdAt: Timestamp.now() });
  return ref.id;
}

export async function updateReel(id: string, updates: Partial<Reel>): Promise<void> {
  await updateDoc(doc(db, "reels", id), updates);
}

export async function deleteReel(id: string): Promise<void> {
  await deleteDoc(doc(db, "reels", id));
}

// ─── Reminders ───────────────────────────────────────────────────

export async function getPendingReminders(userId: string): Promise<Reminder[]> {
  const snap = await getDocs(
    query(
      collection(db, "reminders"),
      where("userId", "==", userId),
      where("status", "==", "pending"),
      orderBy("dueDate", "asc")
    )
  );
  return withIds<Reminder>(snap);
}

export async function getCompletedReminders(userId: string): Promise<Reminder[]> {
  const snap = await getDocs(
    query(
      collection(db, "reminders"),
      where("userId", "==", userId),
      where("status", "==", "completed"),
      orderBy("dueDate", "desc")
    )
  );
  return withIds<Reminder>(snap);
}

export async function setReminderStatus(id: string, status: Reminder["status"]): Promise<void> {
  await updateDoc(doc(db, "reminders", id), { status });
}

export async function saveReminder(
  userId: string,
  title: string,
  dueDate: Date,
  reelId: string | null
): Promise<string> {
  const ref = await addDoc(collection(db, "reminders"), {
    userId,
    title,
    dueDate: Timestamp.fromDate(dueDate),
    reelId: reelId ?? "",
    status: "pending",
    createdAt: Timestamp.now(),
  });
  return ref.id;
}
