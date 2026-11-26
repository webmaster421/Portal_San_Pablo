import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  NotFoundException,
  ConflictException,
  BadRequestException,
  UseGuards,
} from "@nestjs/common";
import { ProductService } from "./products.service";
import type { CategoryProductSort } from "./products.service";
import type { CreateProductDto } from "./dto/create-product.dto";
import type { UpdateProductDto } from "./dto/update-product.dto";
import { AdminApiKeyGuard } from "../common/guards/admin-api-key.guard";

/**
 * Controlador de productos.
 * Rutas bajo el prefijo global api/v1 (configurado en main.ts).
 *
 * Seguridad: las operaciones de escritura (POST, PATCH, DELETE) deberían protegerse
 * con autenticación antes de exponerse en producción. Actualmente no existe un
 * sistema de autenticación en NestJS; se deja como pendiente de implementar.
 */
@Controller("products")
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  /// Listado de productos (GET /api/v1/products)
  @Get()
  async findAll(): Promise<any> {
    return this.productService.findAll();
  }

  /// Consulta por slug (GET /api/v1/products/slug/:slug)
  /// Se define antes que :id para evitar que "/slug/..." coincida con el parámetro :id.
  @Get("slug/:slug")
  async findBySlug(@Param("slug") slug: string): Promise<any> {
    const product = await this.productService.findBySlug(slug);
    if (!product) {
      throw new NotFoundException(`Producto con slug "${slug}" no encontrado`);
    }
    return product;
  }

  /// Consulta productos por categoría (GET /api/v1/products/category/:categoryId)
  /// Se define antes que :id para evitar conflictos de rutas.
  /// Soporta paginación y filtros mediante query params.
  @Get("category/:categoryId")
  async findByCategory(
    @Param("categoryId") categoryId: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sort") sort?: string,
    @Query("q") q?: string,
    @Query("search") search?: string,
    @Query("minPrice") minPrice?: string,
    @Query("maxPrice") maxPrice?: string,
    @Query("tags") tags?: string | string[],
    @Query("features") features?: string | string[],
  ) {
    const idNum = Number(categoryId);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("El categoryId debe ser un número válido");
    }

    const parseIntParam = (value?: string): number | undefined => {
      if (value == null || value === "") return undefined;
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    };

    const parseStringList = (value?: string | string[]): string[] => {
      if (value == null) return [];
      const arr = Array.isArray(value) ? value : value.split(",");
      return arr.map((v) => v.trim()).filter(Boolean);
    };

    const allowedSorts = new Set<CategoryProductSort>([
      "popular",
      "newest",
      "price-asc",
      "price-desc",
      "name-asc",
    ]);
    const normalizedSort = allowedSorts.has(sort as CategoryProductSort)
      ? (sort as CategoryProductSort)
      : undefined;

    return this.productService.findByCategory(idNum, {
      page: parseIntParam(page),
      limit: parseIntParam(limit),
      sort: normalizedSort,
      search: (q ?? search ?? "").trim() || undefined,
      minPrice: parseIntParam(minPrice),
      maxPrice: parseIntParam(maxPrice),
      tags: parseStringList(tags),
      features: parseStringList(features),
    });
  }

  /// Consulta productos por subcategoría (GET /api/v1/products/subcategory/:subcategoryId)
  /// Soporta paginación y filtros mediante query params.
  @Get("subcategory/:subcategoryId")
  async findBySubcategory(
    @Param("subcategoryId") subcategoryId: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sort") sort?: string,
    @Query("q") q?: string,
    @Query("search") search?: string,
    @Query("minPrice") minPrice?: string,
    @Query("maxPrice") maxPrice?: string,
    @Query("tags") tags?: string | string[],
    @Query("features") features?: string | string[],
  ) {
    const idNum = Number(subcategoryId);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("El subcategoryId debe ser un número válido");
    }

    const parseIntParam = (value?: string): number | undefined => {
      if (value == null || value === "") return undefined;
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    };

    const parseStringList = (value?: string | string[]): string[] => {
      if (value == null) return [];
      const arr = Array.isArray(value) ? value : value.split(",");
      return arr.map((v) => v.trim()).filter(Boolean);
    };

    const allowedSorts = new Set<CategoryProductSort>([
      "popular",
      "newest",
      "price-asc",
      "price-desc",
      "name-asc",
    ]);
    const normalizedSort = allowedSorts.has(sort as CategoryProductSort)
      ? (sort as CategoryProductSort)
      : undefined;

    return this.productService.findBySubcategory(idNum, {
      page: parseIntParam(page),
      limit: parseIntParam(limit),
      sort: normalizedSort,
      search: (q ?? search ?? "").trim() || undefined,
      minPrice: parseIntParam(minPrice),
      maxPrice: parseIntParam(maxPrice),
      tags: parseStringList(tags),
      features: parseStringList(features),
    });
  }

  /// Consulta por ID (GET /api/v1/products/:id)
  @Get(":id")
  async findOne(@Param("id") id: string): Promise<any> {
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("El id debe ser un número válido");
    }
    return this.productService.findOne(idNum);
  }

  /// Creación de producto (POST /api/v1/products)
  /// Protegida: solo accesible con API key administrativa.
  @Post()
  @UseGuards(AdminApiKeyGuard)
  async create(@Body() data: CreateProductDto): Promise<any> {
    // Validación básica de campos obligatorios
    if (!data.title || !data.slug || !data.isbn) {
      throw new BadRequestException(
        "title, slug e isbn son campos obligatorios",
      );
    }
    if (!Number.isFinite(data.price)) {
      throw new BadRequestException("price debe ser un número válido");
    }

    try {
      return await this.productService.create(data);
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) {
        throw error;
      }
      throw error;
    }
  }

  /// Actualización de producto (PATCH /api/v1/products/:id)
  /// Protegida: solo accesible con API key administrativa.
  @Patch(":id")
  @UseGuards(AdminApiKeyGuard)
  async update(@Param("id") id: string, @Body() data: UpdateProductDto): Promise<any> {
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("El id debe ser un número válido");
    }

    // Validar que haya al menos un campo para actualizar
    const updateFields = Object.keys(data);
    if (updateFields.length === 0) {
      throw new BadRequestException(
        "Se debe proporcionar al menos un campo para actualizar",
      );
    }

    return this.productService.update(idNum, data);
  }

  /// Eliminación lógica de producto (DELETE /api/v1/products/:id)
  /// Protegida: solo accesible con API key administrativa.
  @Delete(":id")
  @UseGuards(AdminApiKeyGuard)
  async remove(@Param("id") id: string) {
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) {
      throw new BadRequestException("El id debe ser un número válido");
    }

    return this.productService.remove(idNum);
  }
}
