import { NextResponse } from 'next/server';
import { getSessionContext, type SessionContext } from '@/lib/session';

/** Small helpers so every route handler fails the same shape. */

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function ok<T extends object>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Resolve the session or return a 401 response. Callers narrow with
 * `if ('response' in gate) return gate.response;`.
 */
export async function withSession(): Promise<
  { session: SessionContext } | { response: NextResponse }
> {
  const session = await getSessionContext();
  if (!session) return { response: fail('Not signed in', 401) };
  return { session };
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** Trim, collapse whitespace and cap length. Empty strings become null. */
export function text(value: unknown, maxLength = 500): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length ? trimmed : null;
}

export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Keep a value only if it is one of the allowed literals. */
export function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

export function stringArray(value: unknown, maxItems = 20, maxLength = 200): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}
