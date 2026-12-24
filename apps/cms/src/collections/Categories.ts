import type { CollectionConfig } from "payload";
import {
  syncCategoryToNestJS,
  deactivateCategoryInNestJS,
} from "../sync/nestjs-sync";
import { resolveCmsMediaUrl } from "../sync/media-url";

const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

export const Categories: CollectionConfig = {
  slug: "categories",
  admin: {
    useAsTitle: "name",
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
    },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      label: "Slug",
      validate: (value: string | null | undefined) => {
        if (!value) {
          return true;
        }
        return (
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ||
          "El slug solo puede contener letras minúsculas, números y guiones (ejemplo: teologia)."
        );
      },
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      required: false,
      label: "Imagen de categoría (Home)",
      admin: {
        description:
          "Imagen usada en la tarjeta de la categoría en el Home.",
      },
    },
    {
      name: "headerImage",
      type: "upload",
      relationTo: "media",
      required: false,
      label: "Imagen de cabecera (vista de categoría)",
      admin: {
        description:
          "Imagen independiente para la cabecera (hero) de la vista pública de la categoría. Si no se define, se usará la imagen de Home como respaldo.",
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
      label: "Publicada",
      admin: {
        description: "Indica si la categoría está publicada y puede mostrarse.",
      },
    },
    {
      name: "featured",
      type: "checkbox",
      required: false,
      defaultValue: false,
      label: "Mostrar en el Home",
      admin: {
        description: "Indica si la categoría aparecerá en la sección principal del Home.",
      },
    },
    {
      name: "order",
      type: "number",
      required: false,
      defaultValue: 0,
      label: "Orden",
      admin: {
        description: "Orden de aparición en el Home. Menor valor aparece primero.",
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data }) => {
        if (data) {
          const slug = data?.slug;
          if (!slug) {
            data.slug = slugify(data?.name ?? "");
          } else if (typeof slug === "string") {
            data.slug = slugify(slug);
          }
        }
        return data;
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const [products, subcategories] = await Promise.all([
          req.payload.find({
            collection: "products",
            where: { category: { equals: id } },
            limit: 1,
            depth: 0,
            req,
            overrideAccess: true,
          }),
          req.payload.find({
            collection: "subcategories",
            where: { category: { equals: id } },
            limit: 1,
            depth: 0,
            req,
            overrideAccess: true,
          }),
        ]);

        if (products.totalDocs > 0 || subcategories.totalDocs > 0) {
          const reasons: string[] = [];
          if (products.totalDocs > 0) reasons.push(`${products.totalDocs} producto(s) asociado(s)`);
          if (subcategories.totalDocs > 0) reasons.push(`${subcategories.totalDocs} subcategoría(s) asociada(s)`);
          throw new Error(
            `No se puede eliminar la categoría porque tiene ${reasons.join(" y ")}. Reasigna o elimina esas relaciones primero.`,
          );
        }
      },
    ],
    // Sincronización unidireccional Payload → NestJS tras crear o actualizar.
    // Los errores se capturan y registran con contexto sin fallar la operación en el CMS.
    afterChange: [
      async ({ operation, data, doc, req }) => {
        if (operation === "create" || operation === "update") {
          try {
            const resolveMediaUrl = async (value: unknown): Promise<string | null> => {
              if (!value) return null;

              if (
                typeof value === "object" &&
                value !== null &&
                !Array.isArray(value) &&
                "url" in value
              ) {
                return resolveCmsMediaUrl((value as { url?: string | null }).url ?? null);
              }

              if (typeof value === "string" && /^https?:\/\//i.test(value.trim())) {
                return resolveCmsMediaUrl(value);
              }

              try {
                const media = await req.payload.findByID({
                  collection: "media",
                  id: value as number | string,
                });
                return resolveCmsMediaUrl((media as { url?: string | null }).url ?? null);
              } catch {
                return null;
              }
            };

            const imageUrl = await resolveMediaUrl(data.image);
            const headerImageUrl = await resolveMediaUrl(data.headerImage);

            await syncCategoryToNestJS({
              payloadId: doc?.id ?? data.id,
              name: data.name,
              slug: data.slug,
              imageUrl,
              headerImageUrl,
              description: data.description ?? null,
              active: data.active ?? true,
              order: data.order ?? 0,
              featured: data.featured ?? false,
            });
          } catch (error) {
            console.error(
              `[Payload→NestJS] Error en afterChange de categorías (${operation}, categoryId=${doc?.id ?? data?.id}):`,
              error instanceof Error ? error.message : String(error),
            );
          }
        }
      },
    ],
    // Sincronización de eliminación: desactivar la categoría en NestJS
    // cuando se elimina de Payload, para no dejar información huérfana.
    afterDelete: [
      async ({ doc, req }) => {
        try {
          await deactivateCategoryInNestJS(doc.id);
        } catch (error) {
          console.error(
            `[Payload→NestJS] Error en afterDelete de categoría id=${doc.id}:`,
            error instanceof Error ? error.message : String(error),
          );
        }
      },
    ],
  },
};
