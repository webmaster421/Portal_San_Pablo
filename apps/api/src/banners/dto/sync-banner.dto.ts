/**
 * DTO para la sincronización de un banner desde Payload CMS.
 * Campos obligatorios: payloadId, title.
 * activationDate/deactivationDate son opcionales (ISO 8601 o null) para
 * programar disponibilidad temporal. Se comparan en UTC en el backend.
 */
export interface SyncBannerInput {
  payloadId: number;
  title: string;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  alt?: string | null;
  link?: string | null;
  active?: boolean;
  order?: number;
  activationDate?: string | Date | null;
  deactivationDate?: string | Date | null;
}
