// Same Firestore document shapes as the mobile app (types/schema.ts)
import type { Timestamp } from "firebase/firestore/lite";

export interface Category {
  id: string;
  userId: string;
  name: string;
  coverImage: string;
  order: number;
  createdAt: Timestamp;
}

export interface Reel {
  id: string;
  userId: string;
  categoryId: string;
  instagramUrl: string;
  videoUrl: string;
  thumbnailUrl: string;
  title: string;
  noteSnippet: string;
  duration: string;
  hashtags: string[];
  createdAt: Timestamp;
}

export interface Reminder {
  id: string;
  userId: string;
  reelId: string;
  title: string;
  dueDate: Timestamp;
  status: "pending" | "completed";
  createdAt: Timestamp;
}
