"use client";

/**
 * ProductListScreen — SCR-005 (Product List) with the SCR-028 filter drawer.
 * EP-007, EP-009, EP-010, EP-011.
 * AC-SCR005-1..5, AC-US014-1..3, AC-020-4, AC-020-65..84.
 */
import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { ProductDetailModal } from "@/features/product-detail/ProductDetailModal";
import { RangePagination } from "@/features/suppliers/RangePagination";
import { listBrands, listCategories, listProducts } from "./products-api";
import { EMPTY_FILTERS, toProductQuery, type ProductFilterState } from "./filter-state";
import { ProductFilterDrawer } from "./ProductFilterDrawer";
import { ProductFilters } from "./ProductFilters";
import { ProductTable } from "./ProductTable";
import type {
  CategoryItem,
  CategoryListResponse,
  ProductListPage,
  ReferenceItem,
  ReferenceListResponse,
} from "./types";

const PAGE_SIZE = 20;

export function ProductListScreen({ initialCategoryId }: { initialCategoryId?: string } = {}) {
  const { depotId, setDepotId, depots, status: depotsStatus } = useDepotFilter();

  // One applied filter set for the inline controls and the drawer (AC-020-80).
  const [filters, setFilters] = useState<ProductFilterState>(() => ({
    ...EMPTY_FILTERS,
    categoryId: initialCategoryId ?? "",
  }));
  // Bumped by the drawer's "Lọc" and "Xóa bộ lọc": reloads and re-syncs the search box.
  const [revision, setRevision] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // SCR-027 opens over the list, so filters and page are untouched (AC-020-3).
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const closeDetail = useCallback(() => setDetailProductId(null), []);
  // Page state — reset to 1 on depot change via previous-value pattern (no useEffect).
  const [page, setPage] = useState(1);
  const [prevDepotId, setPrevDepotId] = useState(depotId);
  if (depotId !== prevDepotId) {
    setPrevDepotId(depotId);
    setPage(1);
  }

  // Product list via useApiResource
  const productsKey = JSON.stringify({ filters, revision, depotId, page, pageSize: PAGE_SIZE });
  const {
    status: productsStatus,
    data: productsData,
    error: productsError,
    retry: retryProducts,
  } = useApiResource<ProductListPage>(
    (client) => {
      const query = toProductQuery(filters);
      if (query === null) {
        return Promise.resolve({ items: [], page: 1, pageSize: PAGE_SIZE, totalCount: 0, depotId });
      }
      return listProducts(client, { ...query, depotId: depotId ?? undefined, page, pageSize: PAGE_SIZE });
    },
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

  function changeFilter(change: Partial<ProductFilterState>) {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  }

  function replaceFilters(next: ProductFilterState, nextDepotId: string | null) {
    setFilters(next);
    setDepotId(nextDepotId);
    setRevision((r) => r + 1);
    setPage(1);
  }

  // Scope line: show which depot the stock figures correspond to
  const scopeDepotName = useMemo(() => {
    if (productsData?.depotId == null) return "Tất cả cửa hàng";
    const found = depots.find((d) => d.id === productsData.depotId);
    return found?.name ?? productsData.depotId;
  }, [productsData, depots]);

  return (
    <PageContainer
      title="Sản phẩm"
      actions={
        <Link
          href="/products/new"
          className="inline-flex h-9 items-center justify-center rounded bg-green-700 px-4 text-sm font-medium text-white hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-1"
        >
          Thêm mới
        </Link>
      }
    >
      {/* Scope line — AC-US014-3 */}
      <p className="text-xs text-gray-500" aria-live="polite">
        Tồn kho theo: <span className="font-medium">{scopeDepotName}</span>
      </p>

      <ProductFilters
        q={filters.q}
        revision={revision}
        onOpenDrawer={() => setDrawerOpen(true)}
        onSearch={(q) => changeFilter({ q })}
        onCategoryChange={(categoryId) => changeFilter({ categoryId })}
        onBrandChange={(brandId) => changeFilter({ brandId })}
        categoryId={filters.categoryId}
        brandId={filters.brandId}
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
        onOpenDetail={setDetailProductId}
      />

      {detailProductId && (
        <ProductDetailModal key={detailProductId} productId={detailProductId} onClose={closeDetail} />
      )}

      {productsStatus === "success" && productsData && (
        <RangePagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={Number(productsData.totalCount)}
          onPageChange={setPage}
        />
      )}

      {drawerOpen && (
        <ProductFilterDrawer
          applied={filters}
          depotId={depotId}
          depots={depots}
          depotsStatus={depotsStatus}
          categories={categories}
          categoriesStatus={categoriesStatus}
          brands={brands}
          brandsStatus={brandsStatus}
          onApply={(next, nextDepotId) => {
            replaceFilters(next, nextDepotId);
            setDrawerOpen(false);
          }}
          onClear={() => replaceFilters(EMPTY_FILTERS, null)}
          onClose={() => setDrawerOpen(false)}
        />
      )}
    </PageContainer>
  );
}
