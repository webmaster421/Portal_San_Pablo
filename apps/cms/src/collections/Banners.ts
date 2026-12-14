import type { CollectionConfig } from "payload";
import { syncBannerToNestJS, deactivateBannerInNestJS } from "../sync/nestjs-sync";
import { resolveCmsMediaUrl } from "../sync/media-url";

export const Banners: CollectionConfig = {
  slug: "banners",
  admin: {
    useAsTitle: "title",
    defaultColumns: [
      "title",
      "active",
      "activationDate",
      "deactivationDate",
      "order",
      "updatedAt",
    ],
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    {
      name: "title",
      type: "text",
      required: true,
      label: "Título",
      admin: {
        description: "Nombre interno del banner.",
      },
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      required: true,
      label: "Imagen",
      admin: {
        description: "Imagen que se mostrará en el carrusel principal (escritorio).",
      },
    },
    {
      name: "mobileImage",
      type: "upload",
      relationTo: "media",
      required: false,
      label: "Imagen móvil",
      admin: {
        description: "Imagen opcional para dispositivos móviles. Si no se especifica, se usa la imagen principal.",
      },
    },
    {
      name: "alt",
      type: "text",
      required: false,
      label: "Texto alternativo",
      admin: {
        description: "Texto alternativo de la imagen para accesibilidad.",
      },
    },
    {
      name: "link",
      type: "text",
      required: false,
      label: "Enlace",
      admin: {
        description: "URL de destino al hacer clic en el banner. Opcional.",
      },
    },
    {
      name: "active",
      type: "checkbox",
      required: false,
      defaultValue: true,
      label: "Activo",
      admin: {
        description: "Permite mostrar u ocultar el banner en el frontend.",
      },
    },
    {
      name: "order",
      type: "number",
      required: false,
      defaultValue: 0,
      label: "Orden",
      admin: {
        description: "Orden de aparición. Menor valor aparece primero.",
      },
    },
    {
      name: "activationDate",
      type: "date",
      required: false,
      label: "Fecha de activación",
      admin: {
        description:
          "Opcional. Inicio de vigencia programada. El editor la selecciona en hora de Colombia (America/Bogota); el sistema la almacena y compara como instante UTC.",
        date: {
          pickerAppearance: "dayAndTime",
        },
      },
      validate: (value: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (!value) return true;
        const deactivation = siblingData?.deactivationDate;
        if (!deactivation) return true;
        const activationMs = new Date(value as string | Date).getTime();
        const deactivationMs = new Date(deactivation as string | Date).getTime();
        if (Number.isNaN(activationMs) || Number.isNaN(deactivationMs)) return true;
        return activationMs < deactivationMs
          ? true
          : "La fecha de activación debe ser anterior a la fecha de desactivación.";
      },
    },
    {
      name: "deactivationDate",
      type: "date",
      required: false,
      label: "Fecha de desactivación",
      admin: {
        description:
          "Opcional. Fin de vigencia programada. El editor la selecciona en hora de Colombia (America/Bogota); el sistema la almacena y compara como instante UTC.",
        date: {
          pickerAppearance: "dayAndTime",
        },
      },
      validate: (value: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (!value) return true;
        const activation = siblingData?.activationDate;
        if (!activation) return true;
        const activationMs = new Date(activation as string | Date).getTime();
        const deactivationMs = new Date(value as string | Date).getTime();
        if (Number.isNaN(activationMs) || Number.isNaN(deactivationMs)) return true;
        return activationMs < deactivationMs
          ? true
          : "La fecha de desactivación debe ser posterior a la fecha de activación.";
      },
    },
  ],
  hooks: {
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
            const mobileImageUrl = await resolveMediaUrl(data.mobileImage);
            const activationDateRaw = data.activationDate ?? doc?.activationDate ?? null;
            const deactivationDateRaw = data.deactivationDate ?? doc?.deactivationDate ?? null;
            const activationDate = activationDateRaw
              ? new Date(activationDateRaw as string | Date).toISOString()
              : null;
            const deactivationDate = deactivationDateRaw
              ? new Date(deactivationDateRaw as string | Date).toISOString()
              : null;

            await syncBannerToNestJS({
              payloadId: doc?.id ?? data.id,
              title: data.title,
              imageUrl,
              mobileImageUrl,
              alt: data.alt ?? null,
              link: data.link ?? null,
              active: data.active ?? true,
              order: data.order ?? 0,
              activationDate,
              deactivationDate,
            });
          } catch (error) {
            console.error(
              `[Payload→NestJS] Error en afterChange de banners (${operation}, bannerId=${doc?.id ?? data?.id}):`,
              error instanceof Error ? error.message : String(error),
            );
          }
        }
      },
    ],
    afterDelete: [
      async ({ id }) => {
        try {
          await deactivateBannerInNestJS(Number(id));
        } catch (error) {
          console.error(
            `[Payload→NestJS] Error en afterDelete de banners (bannerId=${id}):`,
            error instanceof Error ? error.message : String(error),
          );
        }
      },
    ],
  },
};
