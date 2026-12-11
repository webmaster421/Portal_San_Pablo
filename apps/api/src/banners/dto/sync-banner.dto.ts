import { Type } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";

/**
 * DTO para la sincronización de un banner desde Payload CMS.
 * Campos obligatorios: payloadId, title.
 * activationDate/deactivationDate son opcionales (ISO 8601 o null).
 */
export class SyncBannerInput {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  payloadId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  mobileImageUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  alt?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  link?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  order?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  activationDate?: string | Date | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  deactivationDate?: string | Date | null;
}
