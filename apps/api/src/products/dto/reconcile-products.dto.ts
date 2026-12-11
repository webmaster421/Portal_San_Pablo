import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

/**
 * DTO para reconciliación controlada de productos desde CMS.
 */
export class ReconcileProductsDto {
  @IsArray()
  @ArrayMaxSize(50000)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  payloadIds!: number[];

  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedSourceCount!: number;

  @IsDateString()
  snapshotGeneratedAt!: string;

  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;

  @IsOptional()
  @IsBoolean()
  confirmMassDeactivation?: boolean;

  @IsOptional()
  @IsBoolean()
  allowEmpty?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
