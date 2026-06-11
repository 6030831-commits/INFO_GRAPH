/** Parse a JSON string column, falling back to a default value on null/invalid input. */
export function parseJsonField<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** Serialize a value for storage in a JSON string column. */
export function toJsonField(value: unknown): string {
  return JSON.stringify(value);
}
