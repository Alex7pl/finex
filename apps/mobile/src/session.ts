import { MobileSession } from "@finex/shared/auth/auth.schema.js";
import { Schema } from "effect";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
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

let current = load();
const listeners = new Set<() => void>();

export const sessionStore: SessionStore = {
  get: () => current,
  set(session) {
    // Empty instead of deleted: deletion is async only and could land after the next login.
    SecureStore.setItem(KEY, session ? Schema.encodeSync(StoredSession)(session) : "");
    current = session;
    for (const listener of listeners) listener();
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useSession = () => useSyncExternalStore(subscribe, sessionStore.get);
