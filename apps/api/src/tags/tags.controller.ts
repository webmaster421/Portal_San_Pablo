import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
} from "@nestjs/common";
import { TagsService } from "./tags.service";

@Controller("tags")
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get()
  async findAll() {
    return this.tagsService.findAll();
  }

  @Get(":slug/products")
  async findProductsBySlug(
    @Param("slug") slug: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ): Promise<any> {
    const pageNum = page !== undefined ? Number(page) : undefined;
    const limitNum = limit !== undefined ? Number(limit) : undefined;

    if (page !== undefined && !Number.isFinite(pageNum)) {
      throw new BadRequestException("page debe ser un número válido");
    }
    if (limit !== undefined && !Number.isFinite(limitNum)) {
      throw new BadRequestException("limit debe ser un número válido");
    }

    return this.tagsService.findProductsByTagSlug(slug, {
      page: pageNum,
      limit: limitNum,
    });
  }

  @Get(":slug")
  async findBySlug(@Param("slug") slug: string) {
    return this.tagsService.findBySlug(slug);
  }
}
