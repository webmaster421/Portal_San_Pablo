import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

/**
 * DTO para la sincronización de una etiqueta desde Payload CMS.
 * Campos obligatorios: payloadId, name, slug.
 */
export class SyncTagInput {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  payloadId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  seoTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  seoDescription?: string | null;
}
