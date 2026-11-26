import type { CollectionConfig } from "payload";
import { syncTagToNestJS, deactivateTagInNestJS } from "../sync/nestjs-sync";

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const Tags: CollectionConfig = {
  slug: "tags",
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "slug", "active", "updatedAt"],
    group: "Catálogo",
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      label: "Nombre",
      admin: {
        description: "Nombre de la etiqueta.",
      },
    },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      label: "Slug",
      admin: {
        description:
          "Identificador URL amigable. Se genera automáticamente desde el nombre, pero puedes editarlo.",
      },
      validate: (value: string | null | undefined) => {
        if (!value) return true;
        return (
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ||
          "El slug solo puede contener letras minúsculas, números y guiones (ejemplo: literatura-infantil)."
        );
      },
    },
    {
      name: "description",
      type: "textarea",
      required: false,
      label: "Descripción",
    },
    {
      name: "active",
      type: "checkbox",
      required: false,
      defaultValue: true,
      label: "Activa",
      admin: {
        description: "Indica si la etiqueta está activa.",
      },
    },
    {
      name: "seoTitle",
      type: "text",
      required: false,
      label: "Título SEO",
    },
    {
      name: "seoDescription",
      type: "textarea",
      required: false,
      label: "Descripción SEO",
    },
    {
      name: "productIsbns",
      type: "textarea",
      label: "ISBNs de productos",
      admin: {
        description:
          "Ingresa ISBNs separados por coma, espacio o nueva línea. Al guardar la etiqueta, se asociarán/desasociarán los productos correspondientes.",
      },
    },
  ],
  hooks: {
    afterRead: [
      async ({ doc, req }) => {
        if (!doc?.id) return doc;

        try {
          const products = await req.payload.find({
            collection: "products",
            where: {
              tags: {
                contains: doc.id,
              },
            },
            limit: 500,
            depth: 0,
            overrideAccess: false,
            req,
          });

          const seen = new Set<string>();
          const isbns: string[] = [];

          for (const product of products.docs ?? []) {
            const isbn = (product as { isbn?: unknown }).isbn;
            if (typeof isbn !== "string") continue;
            const normalized = isbn.trim();
            if (!normalized || seen.has(normalized)) continue;
            seen.add(normalized);
            isbns.push(normalized);
          }

          doc.productIsbns = isbns.join(", ");
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          req.payload.logger.error(
            `[Tags/afterRead] No se pudieron cargar ISBNs para tag ${String(doc.id)}: ${message}`,
          );
          if (typeof doc.productIsbns !== "string") {
            doc.productIsbns = "";
          }
        }

        return doc;
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc }) => {
        if (!data) return data;

        const incomingSlug =
          typeof data.slug === "string" ? data.slug.trim() : data.slug;
        const incomingName =
          typeof data.name === "string" ? data.name.trim() : data.name;

        if (typeof data.name === "string") {
          data.name = incomingName;
        }

        const shouldAutoGenerateSlug =
          operation === "create"
            ? !incomingSlug
            : !incomingSlug && !originalDoc?.slug;

        if (shouldAutoGenerateSlug && typeof incomingName === "string" && incomingName) {
          data.slug = slugify(incomingName);
        } else if (typeof incomingSlug === "string") {
          data.slug = slugify(incomingSlug);
        }

        return data;
      },
    ],
    afterChange: [
      async ({ operation, doc, req, previousDoc }) => {
        if (operation === "create" || operation === "update") {
          try {
            await syncTagToNestJS({
              payloadId: doc?.id,
              name: doc?.name,
              slug: doc?.slug,
              description: doc?.description ?? null,
              active: doc?.active ?? true,
              seoTitle: doc?.seoTitle ?? null,
              seoDescription: doc?.seoDescription ?? null,
            });
          } catch (error) {
            console.error(
              `[Payload→NestJS] Error en afterChange de tags (${operation}, tagId=${doc?.id}):`,
              error instanceof Error ? error.message : String(error),
            );
          }

          const rawIsbns =
            (req?.data as { productIsbns?: unknown } | undefined)?.productIsbns ??
            (doc as { productIsbns?: unknown })?.productIsbns;

          if (typeof rawIsbns === "string") {
            const desiredIsbns = Array.from(
              new Set(
                rawIsbns
                  .split(/[\s,;\n\r]+/)
                  .map((v) => v.trim())
                  .filter(Boolean),
              ),
            );

            try {
              const tagId = Number(doc?.id);
              const desiredProducts = desiredIsbns.length
                ? await req.payload.find({
                    collection: "products",
                    where: { isbn: { in: desiredIsbns } },
                    limit: 500,
                    depth: 0,
                    overrideAccess: true,
                    req,
                  })
                : { docs: [] as any[] };

              const desiredIds = new Set<number>(
                (desiredProducts.docs ?? [])
                  .map((p: any) => Number(p?.id))
                  .filter((id: number) => Number.isFinite(id)),
              );

              const currentlyTagged = await req.payload.find({
                collection: "products",
                where: { tags: { contains: tagId } },
                limit: 500,
                depth: 0,
                overrideAccess: true,
                req,
              });

              for (const product of currentlyTagged.docs ?? []) {
                const pid = Number((product as any)?.id);
                if (!Number.isFinite(pid) || desiredIds.has(pid)) continue;

                const currentTags = Array.isArray((product as any)?.tags)
                  ? (product as any).tags
                      .map((t: any) => (typeof t === "object" && t !== null ? t.id : t))
                      .map((t: any) => Number(t))
                      .filter((t: number) => Number.isFinite(t))
                  : [];
                const nextTags = currentTags.filter((t: number) => t !== tagId);

                await req.payload.update({
                  collection: "products",
                  id: pid,
                  data: { tags: nextTags },
                  overrideAccess: true,
                  depth: 0,
                  req,
                });
              }

              for (const product of desiredProducts.docs ?? []) {
                const pid = Number((product as any)?.id);
                if (!Number.isFinite(pid)) continue;

                const currentTags = Array.isArray((product as any)?.tags)
                  ? (product as any).tags
                      .map((t: any) => (typeof t === "object" && t !== null ? t.id : t))
                      .map((t: any) => Number(t))
                      .filter((t: number) => Number.isFinite(t))
                  : [];
                if (currentTags.includes(tagId)) continue;

                await req.payload.update({
                  collection: "products",
                  id: pid,
                  data: { tags: Array.from(new Set([...currentTags, tagId])) },
                  overrideAccess: true,
                  depth: 0,
                  req,
                });
              }

              const foundIsbns = new Set(
                (desiredProducts.docs ?? [])
                  .map((p: any) => String(p?.isbn ?? "").trim())
                  .filter(Boolean),
              );
              const missing = desiredIsbns.filter((isbn) => !foundIsbns.has(isbn));
              if (missing.length > 0) {
                req.payload.logger.warn(
                  `[Tags/afterChange] Tag ${tagId}: ISBNs no encontrados: ${missing.join(", ")}`,
                );
              }
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error);
              req.payload.logger.error(
                `[Tags/afterChange] Error asociando productos por ISBN para tag ${String(doc?.id)}: ${message}`,
              );
            }
          }
        }
      },
    ],
    afterDelete: [
      async ({ doc }) => {
        try {
          await deactivateTagInNestJS(Number(doc.id));
        } catch (error) {
          console.error(
            `[Payload→NestJS] Error en afterDelete de tag id=${doc?.id}:`,
            error instanceof Error ? error.message : String(error),
          );
        }
      },
    ],
  },
};
