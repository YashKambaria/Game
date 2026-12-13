import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          physics: ['@react-three/rapier'],
          engine: ['three', '@react-three/fiber'],
        },
      },
    },
  },
})
