import Constants from "expo-constants";
import { createApi } from "./api-client";
import { sessionStore } from "./session";

// In development the phone reaches the Mac at the address it already loads the app from.
const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? (devHost && `http://${devHost}:3000`);
if (!apiUrl) throw new Error("Falta EXPO_PUBLIC_API_URL (ver apps/mobile/.env.example)");

export const api = createApi({ apiUrl, store: sessionStore });
