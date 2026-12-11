import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

/**
 * DTO para la creación de un producto.
 * No incluye id, createdAt ni updatedAt: son gestionados por Prisma.
 */
export class CreateProductDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  payloadId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  slug!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  isbn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string | null;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  categoryName?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  weight?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  width?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  height?: number | null;

  @IsOptional()
  @IsDefined()
  description?: unknown;

  @IsOptional()
  @IsString()
  @IsIn(["draft", "published"])
  status?: "draft" | "published";

  @IsOptional()
  @IsBoolean()
  appliesTax?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  taxValue?: number | null;

  @IsOptional()
  @IsBoolean()
  appliesShipping?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pages?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  keywords?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  isNew?: boolean;

  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  inventory?: number;
}
