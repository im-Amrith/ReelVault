import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Reuse the mobile app's .env (one level up) so both apps share the same
  // Firebase project and API keys. EXPO_PUBLIC_* values are already public
  // in the app bundle, so exposing them to the web bundle changes nothing.
  envDir: '..',
  envPrefix: ['VITE_', 'EXPO_PUBLIC_'],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely, so keep them in their own long-cached files
        manualChunks: {
          react: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore/lite'],
        },
      },
    },
  },
})
