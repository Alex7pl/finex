import { MobileSession } from "@finex/shared/auth/auth.schema.js";
import { Schema } from "effect";
import * as SecureStore from "expo-secure-store";
import { createStore } from "@/store";
import type { SessionStore } from "./api-client";

const KEY = "session";
const StoredSession = Schema.parseJson(MobileSession);

function load(): MobileSession | null {
  try {
    return Schema.decodeUnknownSync(StoredSession)(SecureStore.getItem(KEY));
  } catch {
    return null;
  }
}

const store = createStore(load());

export const sessionStore: SessionStore = {
  get: store.get,
  set(session) {
    // Empty instead of deleted: deletion is async only and could land after the next login.
    SecureStore.setItem(KEY, session ? Schema.encodeSync(StoredSession)(session) : "");
    store.set(session);
  },
};

export const useSession = store.use;
