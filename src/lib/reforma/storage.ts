export function readSaved(key: string): unknown {
  try {
    const raw = localStorage.getItem(`rf:${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function writeSaved(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(`rf:${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
