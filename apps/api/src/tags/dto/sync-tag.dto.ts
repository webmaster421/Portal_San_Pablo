/**
 * DTO para la sincronización de una etiqueta desde Payload CMS.
 * Campos obligatorios: payloadId, name, slug.
 */
export interface SyncTagInput {
  payloadId: number;
  name: string;
  slug: string;
  description?: string | null;
  active?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
}
