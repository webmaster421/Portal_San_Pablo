/**
 * Normaliza URLs de medios de Payload CMS para sincronización con NestJS.
 *
 * Estrategia:
 * - null/undefined/vacío => null
 * - URL absoluta (http/https) => se conserva (trim)
 * - URL relativa => se prefija con la base pública del CMS
 *
 * Base pública (orden):
 * 1) CMS_PUBLIC_URL
 * 2) PAYLOAD_PUBLIC_SERVER_URL
 * 3) http://localhost:${PORT||3001} (solo desarrollo)
 *
 * En producción, si no hay base pública configurada, falla explícitamente.
 */
function normalizeConfiguredBaseUrl(raw: string, source: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      `${source} tiene un formato inválido. Debe ser una URL absoluta con protocolo http o https.`,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `${source} debe usar protocolo http o https.`,
    );
  }

  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function getCmsPublicBaseUrl(): string {
  const cmsPublicUrl = process.env.CMS_PUBLIC_URL?.trim();
  const payloadPublicServerUrl = process.env.PAYLOAD_PUBLIC_SERVER_URL?.trim();
  const isProduction = process.env.NODE_ENV === "production";

  if (cmsPublicUrl) {
    return normalizeConfiguredBaseUrl(cmsPublicUrl, "CMS_PUBLIC_URL");
  }

  if (payloadPublicServerUrl) {
    return normalizeConfiguredBaseUrl(payloadPublicServerUrl, "PAYLOAD_PUBLIC_SERVER_URL");
  }

  if (isProduction) {
    throw new Error(
      "Falta configuración de URL pública del CMS en producción. Defina CMS_PUBLIC_URL (o PAYLOAD_PUBLIC_SERVER_URL) con una URL absoluta http/https.",
    );
  }

  const port = process.env.PORT?.trim() || "3001";
  return normalizeConfiguredBaseUrl(`http://localhost:${port}`, "URL local de desarrollo");
}

export function resolveCmsMediaUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;

  const value = rawUrl.trim();
  if (!value) return null;

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  const base = getCmsPublicBaseUrl();
  if (!base) {
    return value;
  }

  const normalizedPath = value.startsWith("/") ? value : `/${value}`;
  return `${base}${normalizedPath}`;
}
