/** Rol de Auth0 que da acceso a los módulos de HomeTools. */
const HOME_ROLE = 'HOGAR';
const KNOWN_ROLES = new Set([HOME_ROLE]);

/**
 * Lee los roles del access token (claim "permissions" de Auth0) con las mismas reglas que el backend.
 * Solo sirve para mostrar u ocultar botones: quien decide de verdad es la API.
 */
export function rolesFromAccessToken(token: string, claim: string): string[] {
  const payload = token.split('.')[1];
  if (!payload) {
    return [];
  }
  try {
    const json = JSON.parse(decodeBase64Url(payload)) as Record<string, unknown>;
    const raw = json[claim];
    const values = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
    const roles = values
      .filter((v): v is string => typeof v === 'string')
      .map((v) =>
        v
          .trim()
          .toUpperCase()
          .replace(/^ROLE_/, ''),
      )
      .filter((v) => KNOWN_ROLES.has(v));
    return [...new Set(roles)];
  } catch {
    return [];
  }
}

export function canEdit(roles: readonly string[]): boolean {
  return roles.includes(HOME_ROLE);
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
