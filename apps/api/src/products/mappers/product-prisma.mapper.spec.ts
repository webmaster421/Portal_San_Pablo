import { Prisma } from "@prisma/client";
import { buildProductCreateInput, buildProductUpdateInput } from "./product-prisma.mapper";

describe("product-prisma.mapper", () => {
  it("buildProductCreateInput aplica defaults y preserva campos opcionales", () => {
    const input = buildProductCreateInput({
      payloadId: 1,
      title: "Titulo",
      slug: "titulo",
      isbn: "ISBN",
      price: 1000,
      keywords: ["k"],
      tags: ["t"],
    } as any);

    expect(input).toMatchObject({
      payloadId: 1,
      title: "Titulo",
      slug: "titulo",
      isbn: "ISBN",
      author: null,
      price: 1000,
      status: "draft",
      appliesTax: false,
      appliesShipping: false,
      isNew: false,
      visible: true,
      inventory: 0,
      keywords: ["k"],
      tags: ["t"],
    });
  });

  it("buildProductCreateInput convierte description null a DbNull y preserva objeto", () => {
    const nullDesc = buildProductCreateInput({
      payloadId: 1, title: "T", slug: "s", isbn: "i", price: 1, description: null,
    } as any);
    expect(nullDesc.description).toBe(Prisma.DbNull);

    const objDesc = buildProductCreateInput({
      payloadId: 1, title: "T", slug: "s", isbn: "i", price: 1, description: { blocks: [] },
    } as any);
    expect(objDesc.description).toEqual({ blocks: [] });
  });

  it("buildProductUpdateInput solo incluye campos definidos y maneja description null", () => {
    const input = buildProductUpdateInput({
      title: "Nuevo",
      description: null,
      visible: false,
    } as any);

    expect(input).toEqual({
      title: "Nuevo",
      description: Prisma.DbNull,
      visible: false,
    });
  });
});
