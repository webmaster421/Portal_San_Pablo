import {
  Injectable,
  NotFoundException,
  Logger,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateProductDto } from "./dto/create-product.dto";
import type { UpdateProductDto } from "./dto/update-product.dto";
import { buildCatalogWhere, normalizeCatalogPagination, resolveCatalogSort } from "./catalog/catalog-query.utils";
import { buildCatalogFiltersMeta } from "./catalog/catalog-meta.utils";
import { buildProductCreateInput, buildProductUpdateInput } from "./mappers/product-prisma.mapper";
import { mapPrismaProductError } from "./errors/prisma-product-error.mapper";

export type CategoryProductSort =
  | "popular"
  | "newest"
  | "price-asc"
  | "price-desc"
  | "name-asc";

export interface FindByCategoryQuery {
  page?: number;
  limit?: number;
  sort?: CategoryProductSort;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  features?: string[];
}

export interface CategoryProductsMeta {
  priceBounds: {
    min: number;
    max: number;
    hasValidPrices: boolean;
    allSame: boolean;
  };
  availableTags: string[];
}

export interface PaginatedCategoryProducts {
  products: Prisma.ProductGetPayload<object>[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
  meta: CategoryProductsMeta;
}

/**
 * Servicio de productos.
 * Fachada pública: conserva firmas y comportamiento, delegando lógica pura a utilidades.
 */
@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lista productos para el catálogo público.
   * Devuelve exclusivamente productos publicados y visibles.
   */
  async findAll() {
    return this.prisma.product.findMany({
      where: { status: "published", visible: true },
      orderBy: { createdAt: "desc" },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });
  }

  /**
   * Consulta pública de un producto por ID interno.
   * Solo expone productos publicables: status=published y visible=true.
   */
  async findOne(id: number) {
    const product = await this.prisma.product.findFirst({
      where: { id, status: "published", visible: true },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Producto con id ${id} no encontrado`);
    }

    return product;
  }

  /**
   * Consulta pública de un producto por slug.
   * Devuelve null si no existe o no es publicable.
   */
  async findBySlug(slug: string) {
    return this.prisma.product.findFirst({
      where: { slug, status: "published", visible: true },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });
  }

  /**
   * Lista productos publicados y visibles de una categoría específica con paginación,
   * filtros y ordenamiento. Incluye metadatos globales de la categoría para la UI de filtros.
   */
  async findByCategory(
    categoryId: number,
    query: FindByCategoryQuery = {},
  ): Promise<PaginatedCategoryProducts> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, active: true },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException(`Categoría con id ${categoryId} no encontrada`);
    }

    const baseWhere: Prisma.ProductWhereInput = {
      categoryId,
      status: "published",
      visible: true,
      // Solo productos asignados directamente a la categoría principal.
      // Los productos asignados a subcategorías no deben mostrarse en la categoría padre.
      subcategories: {
        none: {},
      },
    };

    return this.findCatalogProducts(baseWhere, query);
  }

  /**
   * Lista productos publicados y visibles asociados a una subcategoría publicada,
   * con paginación, filtros y ordenamiento compatibles con el catálogo por categoría.
   */
  async findBySubcategory(
    subcategoryId: number,
    query: FindByCategoryQuery = {},
  ): Promise<PaginatedCategoryProducts> {
    const subcategory = await this.prisma.subcategory.findFirst({
      where: {
        id: subcategoryId,
        published: true,
        OR: [
          { categoryId: null },
          { category: { is: { active: true } } },
        ],
      },
      select: { id: true },
    });

    if (!subcategory) {
      throw new NotFoundException(`Subcategoría con id ${subcategoryId} no encontrada`);
    }

    const baseWhere: Prisma.ProductWhereInput = {
      status: "published",
      visible: true,
      subcategories: {
        some: {
          id: subcategoryId,
          published: true,
        },
      },
    };

    return this.findCatalogProducts(baseWhere, query);
  }

  /**
   * Crea un producto.
   * Maneja errores de unicidad (slug, isbn, payloadId) y los traduce a ConflictException.
   */
  async create(data: CreateProductDto) {
    try {
      return await this.prisma.product.create({
        data: buildProductCreateInput(data),
      });
    } catch (error) {
      return mapPrismaProductError(error, "crear", (m, t) => this.logger.error(m, t));
    }
  }

  /**
   * Actualiza un producto existente por ID.
   * Valida existencia antes de actualizar.
   */
  async update(id: number, data: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Producto con id ${id} no encontrado`);
    }

    try {
      return await this.prisma.product.update({
        where: { id },
        data: buildProductUpdateInput(data),
      });
    } catch (error) {
      return mapPrismaProductError(error, "actualizar", (m, t) => this.logger.error(m, t));
    }
  }

  /**
   * Eliminación lógica de un producto (soft delete).
   */
  async remove(id: number) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Producto con id ${id} no encontrado`);
    }

    await this.prisma.product.update({
      where: { id },
      data: { visible: false, status: "draft" },
    });

    return { deleted: true, id };
  }

  private async findCatalogProducts(
    baseWhere: Prisma.ProductWhereInput,
    query: FindByCategoryQuery = {},
  ): Promise<PaginatedCategoryProducts> {
    const { page, limit, skip } = normalizeCatalogPagination(query);
    const where = buildCatalogWhere(baseWhere, query);
    const orderBy = resolveCatalogSort(query.sort);

    const [total, products, meta] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
      this.getCategoryFiltersMeta(baseWhere),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      products,
      total,
      totalPages,
      page,
      limit,
      meta,
    };
  }

  private async getCategoryFiltersMeta(
    baseWhere: Prisma.ProductWhereInput,
  ): Promise<CategoryProductsMeta> {
    const [priceAgg, tagRows] = await Promise.all([
      this.prisma.product.aggregate({
        where: baseWhere,
        _min: { price: true },
        _max: { price: true },
        _count: { _all: true },
      }),
      this.prisma.product.findMany({
        where: baseWhere,
        select: { tags: true, keywords: true },
      }),
    ]);

    return buildCatalogFiltersMeta(priceAgg, tagRows);
  }
}
