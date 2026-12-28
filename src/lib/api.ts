import { site } from "./site";
import type { Action, ApiMap, ApiResponse } from "./backend/types";

/** True until the Google Apps Script address is set in site.ts. */
export const isPreview = !site.apiUrl;

export class ApiError extends Error {}

export async function call<A extends Action>(
  action: A,
  payload: ApiMap[A]["in"],
): Promise<ApiMap[A]["out"]> {
  let body: ApiResponse<A>;
  if (isPreview) {
    const { demoCall } = await import("./backend/demo");
    body = demoCall(action, payload);
  } else {
    try {
      // text/plain keeps this a "simple" request: Apps Script cannot answer a CORS preflight.
      const res = await fetch(site.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, payload }),
        signal: AbortSignal.timeout(30_000),
      });
      body = (await res.json()) as ApiResponse<A>;
    } catch {
      throw new ApiError("We couldn't reach the ticket desk. Check your connection and try again.");
    }
  }
  if (!body.ok) throw new ApiError(body.error);
  return body.data;
}

export const errorText = (e: unknown) =>
  e instanceof ApiError ? e.message : "Something went wrong. Please try again.";

// Sheets is slow, so the server keeps the public event list for a minute.
let memo: { at: number; data: ApiMap["events"]["out"] } | null = null;

/** Event list for route loaders, stamped so server and browser agree on what is upcoming. */
export async function loadEvents() {
  const now = Date.now();
  const cacheable = typeof window === "undefined" && !isPreview;
  if (!cacheable || !memo || now - memo.at > 60_000)
    memo = { at: now, data: await call("events", {}) };
  return { ...memo.data, now: new Date(now).toISOString() };
}
