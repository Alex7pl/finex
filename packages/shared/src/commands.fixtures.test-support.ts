import { Schema } from "effect";
import type { Command, Send, SendOptions } from "./commands.js";

/** Runs a command against `answer`, noting each call as `[method, path, body]`. */
export function runner(answer: (path: string, options: SendOptions) => unknown) {
  const calls: unknown[][] = [];
  const send: Send = async (path, schema, options = {}) => {
    const data = await answer(path, options);
    calls.push([options.method ?? "GET", path, ...(options.body === undefined ? [] : [options.body])]);
    return Schema.decodeUnknownSync(schema)(data);
  };
  return {
    calls,
    run: (command: Command, fields: Record<string, string>, now = new Date("2026-12-20T12:00:00Z")) =>
      command(send, new Map(Object.entries(fields)), now),
  };
}

/** An API error, as both clients throw it. */
export const failure = (status: number) => Object.assign(new Error("Error"), { status });
