import {
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { AdminApiKeyGuard } from "../common/guards/admin-api-key.guard";
import { ProductController } from "./products.controller";
import { ProductService } from "./products.service";
import { CategoryService } from "../categories/categories.service";
import type { CreateProductDto } from "./dto/create-product.dto";
import type { UpdateProductDto } from "./dto/update-product.dto";

describe("AdminApiKeyGuard", () => {
  let guard: AdminApiKeyGuard;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [AdminApiKeyGuard],
    }).compile();
    guard = moduleRef.get(AdminApiKeyGuard);
  });

  const createContext = (headers: Record<string, string>) => ({
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
    getHandler: () => () => {},
    getClass: () => ProductController,
  } as any);

  it("debe rechazar solicitud sin encabezado X-Admin-API-Key", () => {
    process.env.ADMIN_API_KEY = "clave-test-123";
    const ctx = createContext({});
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it("debe rechazar solicitud con API key incorrecta", () => {
    process.env.ADMIN_API_KEY = "clave-test-123";
    const ctx = createContext({ "x-admin-api-key": "clave-incorrecta" });
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it("debe aceptar solicitud con API key correcta", () => {
    process.env.ADMIN_API_KEY = "clave-test-123";
    const ctx = createContext({ "x-admin-api-key": "clave-test-123" });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  afterEach(() => {
    delete process.env.ADMIN_API_KEY;
  });
});

describe("ProductController - protección de escritura", () => {
  let controller: ProductController;
  let service: ProductService;

  const mockService = {
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findBySlug: jest.fn(),
  };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [ProductController],
      providers: [
        { provide: ProductService, useValue: mockService },
      ],
    }).compile();

    controller = moduleRef.get(ProductController);
    service = moduleRef.get(ProductService);

    jest.clearAllMocks();
  });

  it("POST sin credenciales debe rechazar (validación de entrada sin auth)", async () => {
    // El controller valida campos antes del servicio; sin API key no se llega al service
    // en un entorno real con guard. Aquí verificamos que el service no se invoca
    // si las validaciones previas fallan.
    const dto: CreateProductDto = {} as any;
    await expect(controller.create(dto)).rejects.toThrow(BadRequestException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it("PATCH sin campos debe rechazar con 400", async () => {
    await expect(controller.update("1", {})).rejects.toThrow(
      BadRequestException,
    );
    expect(service.update).not.toHaveBeenCalled();
  });

  it("DELETE con id inválido debe rechazar con 400", async () => {
    await expect(controller.remove("abc")).rejects.toThrow(
      BadRequestException,
    );
    expect(service.remove).not.toHaveBeenCalled();
  });

  it("DELETE con id válido invoca el servicio", async () => {
    mockService.remove.mockResolvedValue({ deleted: true, id: 1 });
    const result = await controller.remove("1");
    expect(service.remove).toHaveBeenCalledWith(1);
    expect(result).toEqual({ deleted: true, id: 1 });
  });
});

describe("ProductService - filtrado público y soft delete", () => {
  let service: ProductService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      product: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      category: {
        findFirst: jest.fn(),
      },
      subcategory: {
        findFirst: jest.fn(),
      },
    };

    service = new ProductService(prisma);
    jest.clearAllMocks();
  });

  it("findAll debe filtrar solo publicados y visibles", async () => {
    prisma.product.findMany.mockResolvedValue([]);
    await service.findAll();
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: { status: "published", visible: true },
      orderBy: { createdAt: "desc" },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });
  });

  it("findOne debe devolver producto publicado y visible", async () => {
    const product = { id: 1, status: "published", visible: true };
    prisma.product.findFirst.mockResolvedValue(product);
    await expect(service.findOne(1)).resolves.toEqual(product);
    expect(prisma.product.findFirst).toHaveBeenCalledWith({
      where: { id: 1, status: "published", visible: true },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });
  });

  it("findOne debe lanzar 404 para producto borrador/no publicable", async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });

  it("findBySlug debe filtrar solo publicados y visibles", async () => {
    prisma.product.findFirst.mockResolvedValue(null);
    await expect(service.findBySlug("borrador")).resolves.toBeNull();
    expect(prisma.product.findFirst).toHaveBeenCalledWith({
      where: { slug: "borrador", status: "published", visible: true },
      include: {
        tags: {
          where: { active: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });
  });

  it("findByCategory no debe recuperar productos no publicables y debe exigir categoría activa", async () => {
    prisma.category.findFirst.mockResolvedValue({ id: 10 });
    prisma.product.count.mockResolvedValue(0);
    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.aggregate.mockResolvedValue({ _min: { price: null }, _max: { price: null }, _count: { _all: 0 } });

    await service.findByCategory(10, {});
    expect(prisma.category.findFirst).toHaveBeenCalledWith({
      where: { id: 10, active: true },
      select: { id: true },
    });
    expect(prisma.product.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ categoryId: 10, status: "published", visible: true }),
      }),
    );
  });

  it("findByCategory debe lanzar 404 si la categoría no está activa", async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    await expect(service.findByCategory(10, {})).rejects.toThrow(NotFoundException);
  });

  it("findBySubcategory debe exigir subcategoría publicada y categoría activa (o huérfana sin categoría)", async () => {
    prisma.subcategory.findFirst.mockResolvedValue({ id: 5 });
    prisma.product.count.mockResolvedValue(0);
    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.aggregate.mockResolvedValue({ _min: { price: null }, _max: { price: null }, _count: { _all: 0 } });

    await service.findBySubcategory(5, {});
    expect(prisma.subcategory.findFirst).toHaveBeenCalledWith({
      where: {
        id: 5,
        published: true,
        OR: [
          { categoryId: null },
          { category: { is: { active: true } } },
        ],
      },
      select: { id: true },
    });
  });

  it("remove debe realizar soft delete (update), no delete físico", async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, title: "Test" });
    prisma.product.update.mockResolvedValue({});

    await service.remove(1);

    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { visible: false, status: "draft" },
    });
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  it("remove debe lanzar NotFoundException si no existe", async () => {
    prisma.product.findUnique.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });
});

describe("CategoryService - visibilidad pública", () => {
  let service: CategoryService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      category: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    service = new CategoryService(prisma);
    jest.clearAllMocks();
  });

  it("findAll debe devolver solo categorías activas y destacadas", async () => {
    prisma.category.findMany.mockResolvedValue([]);
    await service.findAll();
    expect(prisma.category.findMany).toHaveBeenCalledWith({
      where: { active: true, featured: true },
      orderBy: { order: "asc" },
    });
  });

  it("findOne debe devolver categoría activa", async () => {
    const category = { id: 1, active: true };
    prisma.category.findFirst.mockResolvedValue(category);
    await expect(service.findOne(1)).resolves.toEqual(category);
    expect(prisma.category.findFirst).toHaveBeenCalledWith({
      where: { id: 1, active: true },
    });
  });

  it("findOne debe lanzar NotFoundException para categoría inactiva/inexistente", async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });

  it("findBySlug debe devolver categoría activa", async () => {
    const category = { id: 1, slug: "activa", active: true };
    prisma.category.findFirst.mockResolvedValue(category);
    await expect(service.findBySlug("activa")).resolves.toEqual(category);
    expect(prisma.category.findFirst).toHaveBeenCalledWith({
      where: { slug: "activa", active: true },
    });
  });

  it("findBySlug debe lanzar NotFoundException para categoría inactiva/inexistente", async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    await expect(service.findBySlug("inactiva")).rejects.toThrow(NotFoundException);
  });
});
