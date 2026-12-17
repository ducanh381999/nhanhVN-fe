"use client";

/**
 * ProductListScreen — SCR-005 (Product List).
 * EP-007, EP-009, EP-010.
 * AC-SCR005-1..5, AC-US014-1..3.
 */
import React, { useMemo, useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { Pagination } from "@/components/ui/pagination";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { listBrands, listCategories, listProducts } from "./products-api";
import { ProductFilters } from "./ProductFilters";
import { ProductTable } from "./ProductTable";
import type {
  CategoryItem,
  CategoryListResponse,
  ProductListPage,
  ProductListQuery,
  ReferenceItem,
  ReferenceListResponse,
} from "./types";

const PAGE_SIZE = 20;

export function ProductListScreen() {
  const { depotId, depots } = useDepotFilter();

  // Filters
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  // Store page alongside the depotId it belongs to so depot changes reset to page 1
  // without needing a useEffect or ref-during-render (F-46 accepted extra-request)
  const [pageState, setPageState] = useState({ page: 1, forDepotId: depotId });
  const page = pageState.forDepotId === depotId ? pageState.page : 1;
  const setPage = (n: number) => setPageState({ page: n, forDepotId: depotId });

  // Product list via useApiResource
  const productsKey = JSON.stringify({ q, categoryId, brandId, depotId, page, pageSize: PAGE_SIZE });
  const {
    status: productsStatus,
    data: productsData,
    error: productsError,
    retry: retryProducts,
  } = useApiResource<ProductListPage>(
    (client) =>
      listProducts(client, {
        q: q || undefined,
        categoryId: categoryId || undefined,
        brandId: brandId || undefined,
        depotId: depotId ?? undefined,
        page,
        pageSize: PAGE_SIZE,
      } as ProductListQuery),
    productsKey,
  );

  // Reference lists via useApiResource (stable keys — no params)
  const { status: categoriesStatus, data: categoriesData } =
    useApiResource<CategoryListResponse>(
      (client) => listCategories(client),
      JSON.stringify("categories"),
    );
  const categories: CategoryItem[] = categoriesData?.items ?? [];

  const { status: brandsStatus, data: brandsData } =
    useApiResource<ReferenceListResponse>(
      (client) => listBrands(client),
      JSON.stringify("brands"),
    );
  const brands: ReferenceItem[] = brandsData?.items ?? [];

  function handleSearch(newQ: string) {
    setQ(newQ);
    setPage(1);
  }

  function handleCategoryChange(id: string) {
    setCategoryId(id);
    setPage(1);
  }

  function handleBrandChange(id: string) {
    setBrandId(id);
    setPage(1);
  }

  // Scope line: show which depot the stock figures correspond to
  const scopeDepotName = useMemo(() => {
    if (productsData?.depotId == null) return "Tất cả cửa hàng";
    const found = depots.find((d) => d.id === productsData.depotId);
    return found?.name ?? productsData.depotId;
  }, [productsData, depots]);

  return (
    <PageContainer title="Sản phẩm">
      {/* Scope line — AC-US014-3 */}
      <p className="text-xs text-gray-500" aria-live="polite">
        Tồn kho theo: <span className="font-medium">{scopeDepotName}</span>
      </p>

      <ProductFilters
        onSearch={handleSearch}
        onCategoryChange={handleCategoryChange}
        onBrandChange={handleBrandChange}
        categoryId={categoryId}
        brandId={brandId}
        categories={categories}
        brands={brands}
        categoriesStatus={categoriesStatus}
        brandsStatus={brandsStatus}
      />

      <ProductTable
        status={productsStatus}
        items={productsData?.items ?? []}
        error={productsError}
        onRetry={retryProducts}
      />

      {productsStatus === "success" && productsData && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={
            typeof productsData.totalCount === "string"
              ? parseInt(productsData.totalCount, 10)
              : productsData.totalCount
          }
          onPageChange={setPage}
        />
      )}
    </PageContainer>
  );
}
