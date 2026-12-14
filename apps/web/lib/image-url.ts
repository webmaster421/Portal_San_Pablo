type ImageUrlLike = string | { url?: string | null } | null | undefined;

export function resolveImageUrl(
  imageUrl: ImageUrlLike,
  cmsBaseUrl?: string,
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

  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  const base = (cmsBaseUrl ?? process.env.NEXT_PUBLIC_CMS_URL ?? "").trim();
  return `${base}${value.startsWith("/") ? "" : "/"}${value}`;
}
