import React from "react";
import { notFound, redirect } from "next/navigation";
import { getSqlPool, sql } from "@/lib/sqlserver";
import { CatalogView } from "@/components/bachhoanhungoc/CatalogView";

export const dynamic = "force-dynamic";

const CATEGORY_ALIAS: Record<string, string> = {
  "do-uong-cac-loai": "do-uong",
  "sua-uong-cac-loai": "sua-ca-phe",
  "sua-cac-loai": "sua-ca-phe",
  "mi-chao-pho-bun-an-lien": "mi-bun-pho",
  "mi-an-lien": "mi-bun-pho",
  "dau-an-nuoc-cham-gia-vi": "gia-vi",
  "gao-bot-do-kho": "thuc-pham-kho",
  "gao-ngon": "gao",
  "banh-keo-cac-loai": "banh-keo-snack",
  "snack-cac-loai": "snack",
};

export default async function DynamicCategoryOrBrandPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolvedSlug = CATEGORY_ALIAS[slug] ?? slug;

  const pool = await getSqlPool();

  const catRes = await pool
    .request()
    .input("slug", sql.VarChar(120), resolvedSlug)
    .query("SELECT CategoryName, Slug FROM dbo.Categories WHERE Slug = @slug");

  if (catRes.recordset.length > 0) {
    const cat = catRes.recordset[0];
    return <CatalogView initialCategorySlug={cat.Slug} pageTitle={cat.CategoryName} />;
  }

  const brandRes = await pool
    .request()
    .input("slug", sql.VarChar(120), slug)
    .query("SELECT BrandName, Slug FROM dbo.Brands WHERE Slug = @slug");

  if (brandRes.recordset.length > 0) {
    const brand = brandRes.recordset[0];
    return (
      <CatalogView
        initialBrandSlug={brand.Slug}
        pageTitle={`Thương hiệu ${brand.BrandName}`}
      />
    );
  }

  const prodRes = await pool
    .request()
    .input("slug", sql.VarChar(220), slug)
    .query("SELECT Slug FROM dbo.Products WHERE Slug = @slug AND IsDeleted = 0");

  if (prodRes.recordset.length > 0) {
    redirect(`/products/${prodRes.recordset[0].Slug}`);
  }

  notFound();
}
