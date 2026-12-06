// Provider health memory (#222, D52): a simple circuit breaker for the two model providers.
// When a provider fails with a rate limit, a server error, a timeout or a network drop, it
// is "cooling" for a window (60 s, or the provider's Retry-After up to 5 minutes), and the
// next calls go to the other provider first, so a down provider does not cost every user
// the 30 s timeout. A cooling provider is still tried second, and an answer clears it.
// The memory lives in the server instance, so each instance learns on its own.
import {
  ProviderError,
  type ChatStream,
  type ProviderEvent,
} from "./providers";
import type { PlanModel } from "./generatePlan";

export const COOLDOWN_MS = 60_000;
export const MAX_COOLDOWN_MS = 300_000; // five minutes

export type ProviderHealth = {
  cooling(provider: string): boolean;
  fail(provider: string, error: ProviderError): void;
  ok(provider: string): void;
  reset(): void; // forget every cooldown (tests, and a deliberate retry of both)
};

// A failure that says the provider is unwell, not that the request was wrong (400, 401,
// 403 and 413 fail the same way on any retry, so they do not cool a provider down).
function transient(error: ProviderError): boolean {
  return error.timedOut || error.retryable;
}

export function createProviderHealth({
  cooldownMs = COOLDOWN_MS,
  now = Date.now,
}: { cooldownMs?: number; now?: () => number } = {}): ProviderHealth {
  const coolingUntil = new Map<string, number>();
  return {
    cooling: (provider) => (coolingUntil.get(provider) ?? 0) > now(),
    fail: (provider, error) => {
      if (!transient(error)) return;
      const window = Math.min(
        Math.max(cooldownMs, error.retryAfterMs ?? 0),
        MAX_COOLDOWN_MS,
      );
      coolingUntil.set(provider, now() + window);
    },
    ok: (provider) => {
      coolingUntil.delete(provider);
    },
    reset: () => coolingUntil.clear(),
  };
}

// One memory per server instance, shared by plan, chat and stream calls.
export const sharedProviderHealth = createProviderHealth();

type Named<T> = { name: string } & T;

// The lead provider first unless it is cooling and the other one is not.
function order<T>(
  lead: Named<T>,
  other: Named<T>,
  health: ProviderHealth,
): [Named<T>, Named<T>, boolean] {
  const skip = health.cooling(lead.name) && !health.cooling(other.name);
  return skip ? [other, lead, true] : [lead, other, false];
}

// withFallback (providers.ts) with health memory: a ProviderError from the first provider
// cools it (when transient) and moves to the second; any other error is the reply's
// problem, not the provider's, and passes straight through.
export function withHealthFallback(
  lead: Named<{ model: PlanModel }>,
  other: Named<{ model: PlanModel }>,
  health: ProviderHealth,
  onEvent?: (event: ProviderEvent) => void,
): PlanModel {
  const attempt = async (p: Named<{ model: PlanModel }>, prompt: string) => {
    try {
      const reply = await p.model(prompt);
      health.ok(p.name);
      return reply;
    } catch (e) {
      if (e instanceof ProviderError) health.fail(p.name, e);
      throw e;
    }
  };
  return async (prompt) => {
    const [first, second, skipped] = order(lead, other, health);
    if (skipped) onEvent?.({ provider: lead.name, action: "skipped" });
    try {
      return await attempt(first, prompt);
    } catch (e) {
      if (!(e instanceof ProviderError)) throw e;
      onEvent?.({ provider: e.provider, action: "fallback", status: e.status });
      return attempt(second, prompt);
    }
  };
}

// withStreamFallback (providers.ts) with health memory: only a failure before the first
// piece with text moves to the other provider; after text, the error is passed on.
export function withHealthStreamFallback(
  lead: Named<{ stream: ChatStream }>,
  other: Named<{ stream: ChatStream }>,
  health: ProviderHealth,
  onEvent?: (event: ProviderEvent) => void,
): ChatStream {
  async function* attempt(
    p: Named<{ stream: ChatStream }>,
    messages: Parameters<ChatStream>[0],
    state: { started: boolean },
  ) {
    try {
      for await (const piece of p.stream(messages)) {
        if (piece.trim() !== "") state.started = true;
        yield piece;
      }
      health.ok(p.name);
    } catch (e) {
      if (e instanceof ProviderError) health.fail(p.name, e);
      throw e;
    }
  }
  return async function* (messages) {
    const [first, second, skipped] = order(lead, other, health);
    if (skipped) onEvent?.({ provider: lead.name, action: "skipped" });
    const state = { started: false };
    try {
      yield* attempt(first, messages, state);
    } catch (e) {
      if (state.started || !(e instanceof ProviderError)) throw e;
      onEvent?.({ provider: e.provider, action: "fallback", status: e.status });
      yield* attempt(second, messages, state);
    }
  };
}
