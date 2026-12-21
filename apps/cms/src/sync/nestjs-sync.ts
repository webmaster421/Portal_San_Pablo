/**
 * Cliente de sincronización unidireccional Payload CMS → NestJS API.
 *
 * Envía productos a través de un endpoint interno protegido por HMAC-SHA256.
 * Implementa reintentos con backoff exponencial (3 intentos: 1s, 2s, 4s).
 * Nunca lanza excepción que falle la operación en Payload: los errores se
 * registran en consola para permitir operación continua del CMS.
 *
 * Formato HMAC (idéntico al validado por HmacAuthGuard en NestJS):
 *   X-Timestamp: segundos época (Unix timestamp)
 *   X-Hmac-Signature: sha256=<hex>
 *   Firma = HMAC-SHA256(HMAC_SYNC_SECRET, "${timestamp}.${cuerpoJSON}")
 */

import * as crypto from "crypto";
import { resolveCmsMediaUrl } from "./media-url";

function getApiUrl(): string {
  const url = process.env.API_URL;
  if (!url || url.trim().length === 0) {
    throw new Error(
      "API_URL no está definida. Defina la variable de entorno API_URL " +
        "(por ejemplo http://localhost:3000) en apps/cms/.env antes de sincronizar con NestJS.",
    );
  }
  return url.replace(/\/$/, "");
}

function getHmacSecret(): string {
  const secret = process.env.HMAC_SYNC_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error(
      "HMAC_SYNC_SECRET no está definida. Defina la variable de entorno " +
        "HMAC_SYNC_SECRET (valor compartido con NestJS) en apps/cms/.env.",
    );
  }
  return secret;
}

function makeHmacSignature(rawBody: string, timestamp: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestWithRetry(
  url: string,
  method: "POST" | "PATCH",
  body: string,
  maxAttempts = 3,
): Promise<void> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${makeHmacSignature(body, timestamp)}`;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-timestamp": timestamp,
          "x-hmac-signature": signature,
        },
        body,
      });

      if (response.ok) {
        return;
      }

      const errorText = await response
        .text()
        .catch(() => "<sin cuerpo de respuesta>");
      lastError = new Error(
        `HTTP ${response.status}: ${errorText}`,
      );

      // Errores de cliente (4xx) no se reintentan salvo 409 (conflicto) y 429 (rate limit)
      if (response.status >= 400 && response.status < 500) {
        if (response.status === 409 || response.status === 429) {
          // Reintentables
        } else {
          throw lastError;
        }
      }
    } catch (error) {
      lastError = error;
    }

    if (attempt < maxAttempts) {
      await sleep(Math.pow(2, attempt) * 1000); // 2s, 4s
    }
  }

  throw lastError || new Error("Error desconocido al comunicarse con NestJS");
}

/**
 * Mapea los campos de un producto de Payload al contrato de sincronización de NestJS.
 * No inventa conversiones de precios, impuestos o inventario.
 */
export function mapPayloadProductToSync(data: any): Record<string, unknown> {
  const image = data.image;
  const detailAmbientImage = data.detailAmbientImage;
  const category = data.category;
  const dimensions = data.dimensions;

  const imageUrl =
    typeof image === "string"
      ? resolveCmsMediaUrl(image)
      : typeof image === "object" && image !== null && "url" in image
        ? resolveCmsMediaUrl((image as { url?: string | null }).url ?? null)
        : null;

  const detailAmbientImageUrl =
    typeof detailAmbientImage === "string"
      ? resolveCmsMediaUrl(detailAmbientImage)
      : typeof detailAmbientImage === "object" && detailAmbientImage !== null && "url" in detailAmbientImage
        ? resolveCmsMediaUrl((detailAmbientImage as { url?: string | null }).url ?? null)
        : null;

  const rawGalleryImages = Array.isArray(data.galleryImages) ? data.galleryImages : [];
  const galleryImageUrls = Array.from(
    new Set(
      rawGalleryImages
        .map((item: unknown) => {
          if (!item || typeof item !== "object") return null;
          const imageField = (item as { image?: unknown }).image;
          if (typeof imageField === "string") return resolveCmsMediaUrl(imageField);
          if (typeof imageField === "object" && imageField !== null && "url" in imageField) {
            const url = (imageField as { url?: unknown }).url;
            return resolveCmsMediaUrl(typeof url === "string" ? url : null);
          }
          return null;
        })
        .filter((url): url is string => typeof url === "string" && url.trim().length > 0)
        .map((url) => url.trim()),
    ),
  ).filter((url) => url !== imageUrl);

  const categoryName =
    typeof category === "object" && category !== null && "name" in category
      ? (category as { name?: string | null }).name ?? null
      : null;

  const categoryPayloadId =
    typeof category === "number"
      ? category
      : typeof category === "string" && category.trim() !== "" && !Number.isNaN(Number(category))
        ? Number(category)
        : typeof category === "object" && category !== null && "id" in category
          ? ((category as { id?: number | string | null }).id as number | string | null | undefined) ?? null
          : null;

  const normalizedCategoryPayloadId =
    typeof categoryPayloadId === "number"
      ? categoryPayloadId
      : typeof categoryPayloadId === "string" && categoryPayloadId.trim() !== "" && !Number.isNaN(Number(categoryPayloadId))
        ? Number(categoryPayloadId)
        : null;

  const rawAuthor = data.author;
  const author = rawAuthor == null || rawAuthor === "" ? null : rawAuthor;

  const rawSubcategories = Array.isArray(data.subcategories) ? data.subcategories : [];
  const subcategoryPayloadIds = Array.from(
    new Set(
      rawSubcategories
        .map((item: unknown) => {
          if (typeof item === "number") return item;
          if (typeof item === "string" && item.trim() !== "" && !Number.isNaN(Number(item))) {
            return Number(item);
          }
          if (typeof item === "object" && item !== null && "id" in item) {
            const id = (item as { id?: number | string | null }).id;
            if (typeof id === "number") return id;
            if (typeof id === "string" && id.trim() !== "" && !Number.isNaN(Number(id))) {
              return Number(id);
            }
          }
          return null;
        })
        .filter((id): id is number => typeof id === "number" && Number.isFinite(id)),
    ),
  );

  const rawTags = Array.isArray(data.tags) ? data.tags : [];
  const tagPayloadIds = Array.from(
    new Set(
      rawTags
        .map((item: unknown) => {
          if (typeof item === "number") return item;
          if (typeof item === "string" && item.trim() !== "" && !Number.isNaN(Number(item))) {
            return Number(item);
          }
          if (typeof item === "object" && item !== null && "id" in item) {
            const id = (item as { id?: number | string | null }).id;
            if (typeof id === "number") return id;
            if (typeof id === "string" && id.trim() !== "" && !Number.isNaN(Number(id))) {
              return Number(id);
            }
          }
          return null;
        })
        .filter((id): id is number => typeof id === "number" && Number.isFinite(id)),
    ),
  );

  return {
    payloadId: data.id,
    title: data.title,
    slug: data.slug,
    isbn: data.isbn,
    author,
    price: data.price,
    imageUrl,
    galleryImageUrls,
    categoryName,
    categoryPayloadId: normalizedCategoryPayloadId,
    subcategoryPayloadIds,
    weight: data.weight ?? null,
    width: dimensions?.width ?? null,
    height: dimensions?.height ?? null,
    description: data.description ?? null,
    status: data.status ?? "draft",
    appliesTax: data.appliesTax ?? false,
    taxValue: data.taxValue ?? null,
    appliesShipping: data.appliesShipping ?? false,
    pages: data.pages ?? null,
    keywords: Array.isArray(data.keywords) ? data.keywords : [],
    tags: Array.isArray(data.tags)
      ? data.tags
          .map((tag: unknown) => {
            if (typeof tag === "string") return tag.trim();
            if (typeof tag === "number" && Number.isFinite(tag)) return String(tag);
            if (typeof tag === "object" && tag !== null) {
              const obj = tag as { name?: unknown; slug?: unknown; id?: unknown };
              if (typeof obj.name === "string" && obj.name.trim()) return obj.name.trim();
              if (typeof obj.slug === "string" && obj.slug.trim()) return obj.slug.trim();
              if (typeof obj.id === "number" || typeof obj.id === "string") return String(obj.id);
            }
            return null;
          })
          .filter((tag): tag is string => typeof tag === "string" && tag.length > 0)
      : [],
    tagPayloadIds,
    isNew: data.isNew ?? false,
    visible: data.visible ?? true,
    inventory: data.inventory ?? 0,
  };
}

/**
 * Envía un producto creado o actualizado a NestJS (upsert idempotente por payloadId).
 * Reintenta internamente mediante requestWithRetry. Si falla tras agotar los
 * reintentos, lanza el error para que el hook de Payload lo registre con contexto.
 * No interrumpe la operación en el CMS: el hook atrapará y registrará el error.
 */
export async function syncProductToNestJS(
  payload: Record<string, unknown>,
): Promise<void> {
  const body = JSON.stringify(payload);
  const url = `${getApiUrl()}/api/v1/sync/products`;
  await requestWithRetry(url, "POST", body);
}

/**
 * Desactiva lógicamente un producto en NestJS cuando se elimina de Payload.
 * Nunca borra físicamente: pone visible=false y status='draft'.
 * Reintenta internamente mediante requestWithRetry. Si falla, lanza el error.
 */
export async function deactivateProductInNestJS(
  payloadId: number,
): Promise<void> {
  const body = JSON.stringify({});
  const url = `${getApiUrl()}/api/v1/sync/products/${payloadId}/deactivate`;
  await requestWithRetry(url, "PATCH", body);
}

/**
 * Desactiva lógicamente una categoría en NestJS cuando se elimina de Payload.
 * Nunca borra físicamente: pone active=false.
 * Reintenta internamente mediante requestWithRetry. Si falla, lanza el error.
 */
export async function deactivateCategoryInNestJS(
  payloadId: number,
): Promise<void> {
  const body = JSON.stringify({ active: false });
  const url = `${getApiUrl()}/api/v1/sync/categories/${payloadId}/deactivate`;
  await requestWithRetry(url, "PATCH", body);
}

/**
 * Envía una categoría creada o actualizada a NestJS (upsert idempotente por payloadId).
 * Reintenta internamente mediante requestWithRetry. Si falla tras agotar los
 * reintentos, lanza el error para que el hook de Payload lo registre con contexto.
 * No interrumpe la operación en el CMS: el hook atrapará y registrará el error.
 */
export async function syncCategoryToNestJS(
  payload: Record<string, unknown>,
): Promise<void> {
  const body = JSON.stringify(payload);
  const url = `${getApiUrl()}/api/v1/sync/categories`;
  await requestWithRetry(url, "POST", body);
}

/**
 * Envía una subcategoría creada o actualizada a NestJS (upsert idempotente por payloadId).
 */
export async function syncSubcategoryToNestJS(
  payload: Record<string, unknown>,
): Promise<void> {
  const body = JSON.stringify(payload);
  const url = `${getApiUrl()}/api/v1/sync/subcategories`;
  await requestWithRetry(url, "POST", body);
}

/**
 * Desactiva lógicamente una subcategoría en NestJS cuando se elimina de Payload.
 */
export async function deactivateSubcategoryInNestJS(
  payloadId: number,
): Promise<void> {
  const body = JSON.stringify({});
  const url = `${getApiUrl()}/api/v1/sync/subcategories/${payloadId}/deactivate`;
  await requestWithRetry(url, "PATCH", body);
}


/**
 * Envía un banner creado o actualizado a NestJS (upsert idempotente por payloadId).
 * Reintenta internamente mediante requestWithRetry. Si falla tras agotar los
 * reintentos, lanza el error para que el hook de Payload lo registre con contexto.
 * No interrumpe la operación en el CMS: el hook atrapará y registrará el error.
 */
export async function syncBannerToNestJS(
  payload: Record<string, unknown>,
): Promise<void> {
  const body = JSON.stringify(payload);
  const url = `${getApiUrl()}/api/v1/sync/banners`;
  await requestWithRetry(url, "POST", body);
}

/**
 * Desactiva lógicamente un banner en NestJS cuando se elimina de Payload.
 * Nunca borra físicamente: pone active=false.
 * Reintenta internamente mediante requestWithRetry. Si falla, lanza el error.
 */
export async function deactivateBannerInNestJS(
  payloadId: number,
): Promise<void> {
  const body = JSON.stringify({});
  const url = `${getApiUrl()}/api/v1/sync/banners/${payloadId}/deactivate`;
  await requestWithRetry(url, "PATCH", body);
}

/**
 * Envía una etiqueta creada o actualizada a NestJS (upsert idempotente por payloadId).
 */
export async function syncTagToNestJS(
  payload: Record<string, unknown>,
): Promise<void> {
  const body = JSON.stringify(payload);
  const url = `${getApiUrl()}/api/v1/sync/tags`;
  await requestWithRetry(url, "POST", body);
}

/**
 * Desactiva lógicamente una etiqueta en NestJS cuando se elimina de Payload.
 */
export async function deactivateTagInNestJS(payloadId: number): Promise<void> {
  const body = JSON.stringify({});
  const url = `${getApiUrl()}/api/v1/sync/tags/${payloadId}/deactivate`;
  await requestWithRetry(url, "PATCH", body);
}
