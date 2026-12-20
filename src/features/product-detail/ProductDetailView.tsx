"use client";

/**
 * ProductDetailView — SCR-027, shared by the list modal and `/products/[id]`.
 * EP-008; technical-design §22.4; AC-020-49..64.
 */
import React, { useRef, useState } from "react";
import Link from "next/link";
import { Menu, MENU_ITEM_CLASS } from "@/components/ui/menu";
import { Spinner } from "@/components/ui/spinner";
import type { ProductDetail } from "@/features/product-form/types";
import { useApiResource } from "@/lib/api/use-api-resource";
import { ProductImage } from "./ProductImage";
import { ProductInfoTab } from "./ProductInfoTab";
import { ProductLoadError } from "./ProductLoadError";
import { ProductStockTab } from "./ProductStockTab";
import { getProduct } from "./product-detail-api";

const TABS = [
  { id: "info", label: "Thông tin" },
  { id: "stock", label: "Tồn kho" },
  { id: "image", label: "Ảnh" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const UNSUPPORTED_TABS = ["Khuyến mãi", "Website", "Lịch sử sửa", "XNK", "API"];
const NOT_SUPPORTED = "Chưa hỗ trợ";
const tabClass =
  "border-b-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

export interface ProductDetailViewProps {
  productId: string;
  /** Present when shown in the modal over the list. */
  modal?: {
    titleId: string;
    /** Fullscreen toggle and close button. */
    controls: React.ReactNode;
    onClose: () => void;
  };
}

export function ProductDetailView({ productId, modal }: ProductDetailViewProps) {
  const { status, data, error, retry } = useApiResource<ProductDetail>(
    (client) => getProduct(client, productId),
    `product-detail-${productId}`,
  );
  const title = data?.name ?? "Chi tiết sản phẩm";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-3 border-b border-gray-200 bg-white px-4 py-3">
        <h2 id={modal?.titleId} className="min-w-0 flex-1 break-words text-lg font-semibold text-gray-900">
          {modal && data ? (
            <a href={`/products/${data.id}`} target="_blank" rel="noopener" className="text-primary-600 hover:underline">
              <span aria-hidden="true" className="mr-2">↗</span>
              {title}
              <span className="sr-only"> (mở trang mới)</span>
            </a>
          ) : (
            title
          )}
        </h2>
        {modal?.controls}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-gray-50 p-4">
        {status === "loading" && (
          <div aria-busy="true" className="flex justify-center p-8">
            <Spinner />
          </div>
        )}
        {status === "error" && (
          <ProductLoadError
            notFound={error?.status === 404}
            error={error}
            onRetry={retry}
            onBackToList={modal?.onClose}
          />
        )}
        {status === "success" && data && <DetailTabs product={data} />}
      </div>
    </div>
  );
}

function DetailTabs({ product }: { product: ProductDetail }) {
  const [active, setActive] = useState<TabId>("info");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  function onTabKeyDown(e: React.KeyboardEvent) {
    const index = TABS.findIndex((t) => t.id === active);
    let next: number;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index + TABS.length - 1) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    const id = TABS[next].id;
    setActive(id);
    tabRefs.current[id]?.focus();
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200">
        <div role="tablist" aria-label="Phần chi tiết sản phẩm" className="flex flex-wrap">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`product-tab-${tab.id}`}
              aria-selected={active === tab.id}
              aria-controls="product-tabpanel"
              tabIndex={active === tab.id ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={onTabKeyDown}
              className={`${tabClass} ${
                active === tab.id
                  ? "border-primary-600 font-medium text-gray-900"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
          {UNSUPPORTED_TABS.map((label) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected="false"
              aria-disabled="true"
              tabIndex={-1}
              title={NOT_SUPPORTED}
              className={`${tabClass} cursor-not-allowed border-transparent text-gray-400`}
            >
              {label}
              <span className="sr-only"> ({NOT_SUPPORTED})</span>
            </button>
          ))}
        </div>

        <Menu
          panelClassName="w-32"
          trigger={(props) => (
            <button
              {...props}
              className="mb-1 rounded border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              Thao tác <span aria-hidden="true">▾</span>
            </button>
          )}
        >
          <Link href={`/products/${product.id}/edit`} role="menuitem" tabIndex={-1} className={MENU_ITEM_CLASS}>
            Sửa
          </Link>
        </Menu>
      </div>

      <div role="tabpanel" id="product-tabpanel" aria-labelledby={`product-tab-${active}`}>
        {active === "info" && <ProductInfoTab product={product} />}
        {active === "stock" && <ProductStockTab product={product} />}
        {active === "image" && (
          <div className="flex justify-center rounded border border-gray-200 bg-white p-4">
            <ProductImage
              fileId={product.imageFileId}
              imageUrl={product.imageUrl}
              alt={`Ảnh của ${product.name}`}
              className="max-h-96 max-w-full object-contain"
              placeholder={(state, retry) =>
                state === "loading" ? (
                  <Spinner />
                ) : state === "failed" ? (
                  <div className="text-center text-sm text-gray-600">
                    <p>Không tải được ảnh</p>
                    <button type="button" onClick={retry} className="mt-2 text-primary-600 hover:underline">
                      Thử lại
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">Chưa có ảnh</p>
                )
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
