import { ProductListScreen } from "@/features/products/ProductListScreen";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SCR-005; `?categoryId=<uuid>` opens pre-filtered (AC-019-8, ADR-024 D-12). */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { categoryId } = await searchParams;
  const initialCategoryId =
    typeof categoryId === "string" && UUID_RE.test(categoryId) ? categoryId : undefined;
  return <ProductListScreen initialCategoryId={initialCategoryId} />;
}
