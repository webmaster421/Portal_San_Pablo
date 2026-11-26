import type { MetadataRoute } from "next";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1 },
  ];

  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (apiUrl) {
      const res = await fetch(`${apiUrl}/api/v1/tags`, { next: { revalidate: 300 } });
      if (res.ok) {
        const tags = (await res.json()) as Array<{ slug: string; active: boolean; updatedAt?: string }>;
        for (const tag of tags) {
          if (!tag?.slug || tag.active === false) continue;
          entries.push({
            url: `${siteUrl}/etiquetas/${tag.slug}`,
            changeFrequency: "weekly",
            priority: 0.6,
            lastModified: tag.updatedAt ? new Date(tag.updatedAt) : undefined,
          });
        }
      }
    }
  } catch {
    // Sitemap should not fail build if tags API is unavailable.
  }

  return entries;
}
