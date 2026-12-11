const DEFAULT_DEV_SITE_URL = "http://localhost:3000";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL no está definida. Configure la URL pública del sitio (ej. https://sanpablo.co) para generar canonicals, sitemap y robots correctos.",
    );
  }

  return DEFAULT_DEV_SITE_URL;
}

export function getSiteUrlObject(): URL {
  return new URL(getSiteUrl());
}

export function canonicalUrl(path: string): string {
  const base = getSiteUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function getCmsUrl(): string {
  return (process.env.NEXT_PUBLIC_CMS_URL ?? process.env.CMS_URL ?? "").replace(/\/+$/, "");
}

export function resolveCmsImageUrl(
  imageUrl: string | { url?: string | null } | null | undefined,
  cmsBaseUrl = getCmsUrl(),
): string | null {
  const raw =
    typeof imageUrl === "string"
      ? imageUrl
      : imageUrl && typeof imageUrl === "object" && "url" in imageUrl
        ? imageUrl.url
        : null;

  if (!raw || typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  if (!cmsBaseUrl) return value.startsWith("/") ? value : `/${value}`;
  return `${cmsBaseUrl}${value.startsWith("/") ? "" : "/"}${value}`;
}

export function isValidIsbn13(value: string | null | undefined): boolean {
  if (!value) return false;
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length !== 13) return false;
  const nums = digits.split("").map((d) => Number(d));
  const sum = nums
    .slice(0, 12)
    .reduce((acc, n, i) => acc + n * (i % 2 === 0 ? 1 : 3), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === nums[12];
}

export function plainText(value: unknown, maxLength = 160): string | undefined {
  if (value == null) return undefined;

  let text = "";
  if (typeof value === "string") {
    text = value;
  } else if (typeof value === "object") {
    // Payload rich text / Lexical-like structures: collect text fields recursively.
    const parts: string[] = [];
    const walk = (node: unknown) => {
      if (!node) return;
      if (typeof node === "string") {
        parts.push(node);
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      if (typeof node === "object") {
        const rec = node as Record<string, unknown>;
        if (typeof rec.text === "string") parts.push(rec.text);
        for (const key of ["root", "children", "content", "value", "description"]) {
          if (key in rec) walk(rec[key]);
        }
      }
    };
    walk(value);
    text = parts.join(" ");
  } else {
    return undefined;
  }

  const normalized = text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return undefined;
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}
