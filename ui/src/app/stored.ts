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

/**
 * Dónde estaba quien mira, para volver al mismo sitio al recargar. Dura lo que dure la pestaña: al abrir la app otro día
 * se empieza por el principio.
 */
export function readPosition<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function writePosition(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento solo se pierde el sitio.
  }
}
