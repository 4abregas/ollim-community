import { getApps, initializeApp } from "firebase/app"
import { getDatabase } from "firebase/database"

// Community builds never default to the upstream or Ollim production database.
// Supply your own Firebase web configuration and configure security rules first.
const env = import.meta.env
const config = {
    apiKey: env.VITE_OLLIM_FIREBASE_API_KEY,
    authDomain: env.VITE_OLLIM_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_OLLIM_FIREBASE_DATABASE_URL,
    projectId: env.VITE_OLLIM_FIREBASE_PROJECT_ID,
    appId: env.VITE_OLLIM_FIREBASE_APP_ID
}
const configured = Boolean(config.apiKey && config.databaseURL && config.projectId && config.appId)
const existing = getApps().find((candidate) => candidate.name === "ollim-community")
const app = configured ? existing ?? initializeApp(config, "ollim-community") : null
export const communityDb = app ? getDatabase(app) : null
