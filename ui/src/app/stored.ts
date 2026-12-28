/** Lo que se recuerda en este dispositivo. Sin almacenamiento (modo privado) solo se pierde el recuerdo. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** `null` lo olvida. */
export function writeStored(key: string, value: string | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ver arriba.
  }
}

/** Lo guardado como JSON, o `fallback` si no hay nada o no se entiende. */
export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(readStored(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}
