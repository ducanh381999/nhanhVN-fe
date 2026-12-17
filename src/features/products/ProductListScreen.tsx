"use client";

/**
 * ProductListScreen — SCR-005 (Product List).
 * EP-007, EP-009, EP-010.
 * AC-SCR005-1..5, AC-US014-1..3.
 */
import React, { useEffect, useMemo, useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { Pagination } from "@/components/ui/pagination";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { listBrands, listCategories, listProducts } from "./products-api";
import { ProductFilters } from "./ProductFilters";
import { ProductTable } from "./ProductTable";
import type { CategoryItem, ProductListPage, ReferenceItem } from "./types";
import type { ApiError } from "@/lib/api/client";

const PAGE_SIZE = 20;

export function ProductListScreen() {
  const client = useApiClient();
  const { depotId, depots } = useDepotFilter();

  // Filters
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [page, setPage] = useState(1);

  // Product list
  const [productsStatus, setProductsStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [productsData, setProductsData] = useState<ProductListPage | null>(
    null,
  );
  const [productsError, setProductsError] = useState<ApiError | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Reference lists
  const [categoriesStatus, setCategoriesStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  const [brandsStatus, setBrandsStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [brands, setBrands] = useState<ReferenceItem[]>([]);

  // Fetch categories and brands once
  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCategoriesStatus("loading");
    listCategories(client)
      .then((res) => {
        if (!cancelled) {
          setCategories(res.items);
          setCategoriesStatus("success");
        }
      })
      .catch(() => {
        if (!cancelled) setCategoriesStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [client]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBrandsStatus("loading");
    listBrands(client)
      .then((res) => {
        if (!cancelled) {
          setBrands(res.items);
          setBrandsStatus("success");
        }
      })
      .catch(() => {
        if (!cancelled) setBrandsStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [client]);

  // Fetch products when any filter changes
  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProductsStatus("loading");
    setProductsData(null);
    setProductsError(null);

    const query: Record<string, string | number | boolean | null | undefined> =
      {
        q: q || undefined,
        categoryId: categoryId || undefined,
        brandId: brandId || undefined,
        depotId: depotId ?? undefined,
        page,
        pageSize: PAGE_SIZE,
      };

    listProducts(client, query as Parameters<typeof listProducts>[1])
      .then((data) => {
        if (!cancelled) {
          setProductsData(data);
          setProductsStatus("success");
        }
      })
      .catch((err: ApiError) => {
        if (!cancelled) {
          setProductsError(err);
          setProductsStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, q, categoryId, brandId, depotId, page, retryCount]);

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

  // Reset page when depot changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(1);
  }, [depotId]);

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
        onRetry={() => setRetryCount((n) => n + 1)}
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
