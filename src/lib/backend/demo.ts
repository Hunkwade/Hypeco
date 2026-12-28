import { events } from "../events";
import { handle } from "./engine";
import { memoryEnv, seedTables, type Tables } from "./memory-env";
import type { Action, ApiMap, ApiResponse } from "./types";

// Preview mode: until site.apiUrl is set, bookings live only in this browser.
const KEY = "hypeco-preview-v1";

function load(): Tables {
  if (typeof window === "undefined") return seedTables(events);
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as Tables;
  } catch {
    // Storage blocked or corrupt: start from the samples.
  }
  return seedTables(events);
}

export function demoCall<A extends Action>(action: A, payload: ApiMap[A]["in"]): ApiResponse<A> {
  const tables = load();
  const save = () => window.localStorage.setItem(KEY, JSON.stringify(tables));
  return handle(memoryEnv(tables, save), action, payload);
}
