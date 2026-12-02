/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly EXPO_PUBLIC_FIREBASE_API_KEY: string;
  readonly EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: string;
  readonly EXPO_PUBLIC_FIREBASE_PROJECT_ID: string;
  readonly EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: string;
  readonly EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly EXPO_PUBLIC_FIREBASE_APP_ID: string;
  readonly EXPO_PUBLIC_RAPIDAPI_KEY?: string;
  readonly EXPO_PUBLIC_RAPIDAPI_HOST?: string;
  readonly EXPO_PUBLIC_GROQ_API_KEY?: string;
}
