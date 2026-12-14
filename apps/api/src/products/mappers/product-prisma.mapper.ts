import { Prisma } from "@prisma/client";
import type { CreateProductDto } from "../dto/create-product.dto";
import type { UpdateProductDto } from "../dto/update-product.dto";

export function buildProductCreateInput(data: CreateProductDto): Prisma.ProductCreateInput {
  const input: Record<string, unknown> = {
    title: data.title,
    slug: data.slug,
    isbn: data.isbn,
    author: data.author ?? null,
    price: data.price,
    payloadId: data.payloadId,
    status: data.status ?? "draft",
    appliesTax: data.appliesTax ?? false,
    appliesShipping: data.appliesShipping ?? false,
    isNew: data.isNew ?? false,
    visible: data.visible ?? true,
    inventory: data.inventory ?? 0,
    keywords: data.keywords ?? [],
    tags: data.tags ?? [],
  };

  if (data.imageUrl !== undefined) input["imageUrl"] = data.imageUrl;
  if (data.categoryName !== undefined) input["categoryName"] = data.categoryName;
  if (data.weight !== undefined) input["weight"] = data.weight;
  if (data.width !== undefined) input["width"] = data.width;
  if (data.height !== undefined) input["height"] = data.height;
  if (data.description !== undefined)
    input["description"] = data.description === null
      ? Prisma.DbNull
      : data.description;
  if (data.taxValue !== undefined) input["taxValue"] = data.taxValue;
  if (data.pages !== undefined) input["pages"] = data.pages;

  return input as Prisma.ProductCreateInput;
}

export function buildProductUpdateInput(data: UpdateProductDto): Prisma.ProductUpdateInput {
  const input: Record<string, unknown> = {};

  if (data.title !== undefined) input["title"] = data.title;
  if (data.slug !== undefined) input["slug"] = data.slug;
  if (data.isbn !== undefined) input["isbn"] = data.isbn;
  if (data.author !== undefined) input["author"] = data.author;
  if (data.price !== undefined) input["price"] = data.price;
  if (data.imageUrl !== undefined) input["imageUrl"] = data.imageUrl;
  if (data.categoryName !== undefined) input["categoryName"] = data.categoryName;
  if (data.weight !== undefined) input["weight"] = data.weight;
  if (data.width !== undefined) input["width"] = data.width;
  if (data.height !== undefined) input["height"] = data.height;
  if (data.description !== undefined)
    input["description"] = data.description === null
      ? Prisma.DbNull
      : data.description;
  if (data.status !== undefined) input["status"] = data.status;
  if (data.appliesTax !== undefined) input["appliesTax"] = data.appliesTax;
  if (data.taxValue !== undefined) input["taxValue"] = data.taxValue;
  if (data.appliesShipping !== undefined) input["appliesShipping"] = data.appliesShipping;
  if (data.pages !== undefined) input["pages"] = data.pages;
  if (data.keywords !== undefined) input["keywords"] = data.keywords;
  if (data.tags !== undefined) input["tags"] = data.tags;
  if (data.isNew !== undefined) input["isNew"] = data.isNew;
  if (data.visible !== undefined) input["visible"] = data.visible;
  if (data.inventory !== undefined) input["inventory"] = data.inventory;

  return input as Prisma.ProductUpdateInput;
}
