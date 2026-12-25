"use client";

/**
 * ProductDetailView — SCR-027, shared by the list modal and `/products/[id]`.
 * EP-008; technical-design §22.4; AC-020-49..64.
 */
import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, ImageOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MENU_ITEM_CLASS } from "@/components/ui/menu";
import { Spinner } from "@/components/ui/spinner";
import type { ProductDetail } from "@/features/product-form/types";
import { useApiResource } from "@/lib/api/use-api-resource";
import { cn } from "@/lib/utils";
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

// Tabs: accent underline on the active one, muted text on the others. The underline overlaps the
// strip's own border (-mb-px) and the ring is inset so neither is clipped.
const TAB_BASE =
  "-mb-px rounded-t-control border-b-2 px-3 py-2 text-base transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const TAB_ACTIVE = "border-accent font-medium text-text";
const TAB_IDLE = "border-transparent text-text-2 hover:text-text";
const TAB_UNSUPPORTED = "cursor-not-allowed border-transparent text-text-3";

export interface ProductDetailViewProps {
  productId: string;
  /** Present when shown in the modal over the list. */
  modal?: {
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
      <div className="flex items-start gap-3 border-b border-line bg-surface-card px-4 py-3 sm:px-5">
        <h2 className="min-w-0 flex-1 text-lg font-medium text-text wrap-anywhere">
          {modal && data ? (
            <a
              href={`/products/${data.id}`}
              target="_blank"
              rel="noopener"
              className="relative inline-flex max-w-full items-start gap-2 rounded-sm text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ExternalLink aria-hidden="true" strokeWidth={1.5} className="mt-1 size-4 shrink-0" />
              <span className="min-w-0">
                {title}
                <span className="sr-only"> (mở trang mới)</span>
              </span>
            </a>
          ) : (
            title
          )}
        </h2>
        {modal?.controls}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-surface-page p-4 sm:p-5">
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line">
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
              className={cn(TAB_BASE, active === tab.id ? TAB_ACTIVE : TAB_IDLE)}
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
              className={cn(TAB_BASE, TAB_UNSUPPORTED)}
            >
              {label}
              <span className="sr-only"> ({NOT_SUPPORTED})</span>
            </button>
          ))}
        </div>

        <div className="pb-1">
          <Menu
            panelClassName="w-32"
            trigger={(props) => (
              <Button
                variant="secondary"
                size="sm"
                {...props}
                rightIcon={<ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />}
              >
                Thao tác
              </Button>
            )}
          >
            <Link href={`/products/${product.id}/edit`} role="menuitem" tabIndex={-1} className={MENU_ITEM_CLASS}>
              Sửa
            </Link>
          </Menu>
        </div>
      </div>

      <div role="tabpanel" id="product-tabpanel" aria-labelledby={`product-tab-${active}`}>
        {active === "info" && <ProductInfoTab product={product} />}
        {active === "stock" && <ProductStockTab product={product} />}
        {active === "image" && (
          <div className="flex justify-center rounded-card border border-line bg-surface-card p-4 sm:p-5">
            <ProductImage
              fileId={product.imageFileId}
              imageUrl={product.imageUrl}
              alt={`Ảnh của ${product.name}`}
              className="max-h-96 max-w-full rounded-control object-contain"
              placeholder={(state, retry) =>
                state === "loading" ? (
                  <Spinner />
                ) : state === "failed" ? (
                  <Alert
                    variant="error"
                    className="w-full"
                    action={
                      <Button type="button" variant="secondary" size="sm" onClick={retry}>
                        Thử lại
                      </Button>
                    }
                  >
                    Không tải được ảnh
                  </Alert>
                ) : (
                  <EmptyState icon={<ImageOff strokeWidth={1.5} className="size-5" />} title="Chưa có ảnh" />
                )
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
