/**
 * Main menu structure, per PO-provided menu images.
 * Routes other than /customers and /products are placeholders (pages not built yet).
 * Entries with an arrow in the images but no known submenu are plain links here.
 */
export interface NavChild {
  label: string;
  href: string;
  children?: NavChild[];
}

export interface NavAction {
  label: string;
  href: string;
}

export interface NavItem {
  label: string;
  /** Direct link (items without a submenu). */
  href?: string;
  children?: NavChild[];
  /** Highlighted call-to-action at the bottom of the dropdown. */
  action?: NavAction;
  active?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Tổng quan", href: "/" },
  {
    label: "Sản phẩm",
    children: [
      { label: "Sản phẩm", href: "/products" },
      { label: "Lô sản phẩm", href: "/products/batches" },
      { label: "Thương hiệu", href: "/products/brands" },
      { label: "Thời gian lưu kho", href: "/products/storage-time" },
      { label: "Tồn kho", href: "/products/inventory" },
      { label: "Danh mục", href: "/products/categories" },
      { label: "Thuộc tính", href: "/products/attributes" },
      { label: "Nhà cung cấp", href: "/products/suppliers" },
    ],
  },
  {
    label: "Kho hàng",
    children: [
      { label: "Xuất nhập kho", href: "/warehouse/transactions" },
      { label: "Chuyển kho", href: "/warehouse/transfers" },
      { label: "Kiểm kho", href: "/warehouse/stocktakes" },
      { label: "Phiếu nháp", href: "/warehouse/drafts" },
      { label: "Gói sản phẩm", href: "/warehouse/bundles" },
      { label: "Hạn mức tồn kho", href: "/warehouse/stock-limits" },
      { label: "Vị trí sản phẩm", href: "/warehouse/locations" },
      { label: "Dự báo nhập hàng", href: "/warehouse/forecast" },
      { label: "Tổng công ty", href: "/warehouse/headquarters" },
      { label: "Hàng lỗi", href: "/warehouse/defective" },
      { label: "Lịch sử sửa xóa", href: "/warehouse/history" },
    ],
  },
  {
    label: "Kênh bán",
    children: [
      {
        label: "Cửa hàng",
        href: "/sales/stores",
        children: [
          { label: "Tìm hóa đơn", href: "/sales/stores/invoices" },
          { label: "Bán lẻ", href: "/sales/stores/retail" },
          { label: "Bán sỉ", href: "/sales/stores/wholesale" },
          { label: "Hóa đơn nháp", href: "/sales/stores/drafts" },
          { label: "Trả hàng", href: "/sales/stores/returns" },
          { label: "Nợ quà tặng", href: "/sales/stores/gift-debt" },
        ],
      },
      { label: "Shopee", href: "/sales/shopee" },
      { label: "TikTok", href: "/sales/tiktok" },
      { label: "Lazada", href: "/sales/lazada" },
      { label: "Tiki", href: "/sales/tiki" },
      { label: "Facebook Shop", href: "/sales/facebook-shop" },
      { label: "Tài chính sàn TMĐT", href: "/sales/ecommerce-finance" },
      { label: "Hóa đơn điện tử", href: "/sales/e-invoices" },
    ],
    action: { label: "Thêm kênh bán", href: "/sales/new" },
  },
  {
    label: "Đơn hàng",
    children: [
      { label: "Đơn hàng", href: "/orders" },
      { label: "Đơn trùng", href: "/orders/duplicates" },
      { label: "Đóng gói", href: "/orders/packing" },
      { label: "Biên bản bàn giao", href: "/orders/handover" },
      { label: "Chờ gửi vận chuyển", href: "/orders/pending-shipment" },
      { label: "Khiếu nại", href: "/orders/complaints" },
      { label: "Đối soát COD", href: "/orders/cod-reconciliation" },
      { label: "Nguồn đơn hàng", href: "/orders/sources" },
      { label: "Lịch sử sửa xóa", href: "/orders/history" },
    ],
  },
  {
    label: "Khách hàng",
    children: [
      { label: "Danh sách khách hàng", href: "/customers" },
      { label: "Thẻ khách hàng", href: "/customers/cards" },
      { label: "Chăm sóc khách hàng", href: "/customers/care" },
      { label: "Cấp độ", href: "/customers/levels" },
      { label: "Nhóm khách hàng", href: "/customers/groups" },
      { label: "Hình thức chăm sóc", href: "/customers/care-types" },
      { label: "Lý do chăm sóc", href: "/customers/care-reasons" },
    ],
  },
  // Submenus for the items below have not been provided yet.
  { label: "Kế toán", href: "/accounting" },
  { label: "Báo cáo", href: "/reports" },
  { label: "Website", href: "/website" },
  { label: "Khuyến mại", href: "/promotions" },
  { label: "Cài đặt", href: "/settings" },
];

/** Whether a menu item matches the current path (own href or any descendant). */
export function isItemActive(pathname: string | null, item: NavItem): boolean {
  if (!pathname) return false;
  const matches = (href?: string) =>
    !!href && (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const inChildren = (children?: NavChild[]): boolean =>
    !!children?.some((c) => matches(c.href) || inChildren(c.children));
  return matches(item.href) || inChildren(item.children);
}
