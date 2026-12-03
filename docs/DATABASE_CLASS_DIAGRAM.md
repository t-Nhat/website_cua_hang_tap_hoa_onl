# Kiến trúc Database SQL Server (`GroceryStore`) — Bách Hóa Tổng Hợp Như Ngọc

Tài liệu này mô tả hệ thống CSDL **Microsoft SQL Server (`GroceryStore`)** theo đúng **SRS v1.0** và kết nối trực tiếp từ Next.js thông qua `mssql` / `msnodesqlv8`.

## 1. Cấu hình kết nối SQL Server (`.env`)

Mặc định dự án kết nối trực tiếp tới SQL Server `localhost` database `GroceryStore` bằng **Windows Authentication** (`ODBC Driver 17 for SQL Server`):

```env
MSSQL_SERVER=localhost
MSSQL_DATABASE=GroceryStore
MSSQL_TRUSTED_CONNECTION=true
MSSQL_ODBC_DRIVER="ODBC Driver 17 for SQL Server"
```

Khi chạy bằng **SQL Server Authentication** (ví dụ `sa` qua TCP port `1433`), đặt:

```env
MSSQL_TRUSTED_CONNECTION=false
MSSQL_PORT=1433
MSSQL_USER=sa
MSSQL_PASSWORD=YourPassword
```

Khởi tạo DB trên máy thành viên (nếu chưa có `GroceryStore`):

```powershell
sqlcmd -S localhost -E -C -i sql\01_GroceryStore_Full_SQLServer.sql
sqlcmd -S localhost -E -C -i sql\02_Refresh_Demo_FlashSale_And_Images.sql
```

## 2. Sơ đồ quan hệ Thực thể (26 bảng SQL Server)

```mermaid
erDiagram
    Roles ||--o{ Users : assigns
    Users ||--o{ Addresses : has
    Users ||--o{ EmailVerifications : verifies
    Users ||--o| Carts : owns
    Users ||--o{ Orders : places
    Users ||--o{ Favorites : saves
    Users ||--o{ RecentlyViewed : views
    Users ||--o{ LoyaltyTransactions : earns

    Categories ||--o{ Categories : parent_of
    Categories ||--o{ Products : classifies
    Brands ||--o{ Products : manufactures

    Products ||--o{ ProductImages : displays
    Products ||--o{ ProductBatches : tracked_in
    Products ||--o{ FlashSaleItems : discounted_in
    Products ||--o{ CartItems : added_to
    Products ||--o{ OrderDetails : sold_in

    FlashSales ||--o{ FlashSaleItems : contains
    ProductBatches ||--o{ FlashSaleItems : clears_near_expiry
    ProductBatches ||--o{ OrderDetails : fulfills_batch

    Vouchers ||--o{ Orders : applies_to
    Carts ||--o{ CartItems : contains
    Orders ||--o{ OrderDetails : includes
    Orders ||--o{ OrderStatusHistory : logs
    Orders ||--o{ Payments : settles
```

## 3. Stored Procedures, Views & Functions trong `GroceryStore`

- `dbo.fn_RemoveAccent(@s)` — Bỏ dấu tiếng Việt chuẩn hóa cho cột `Products.NameSearch` & tìm kiếm FR04.
- `dbo.sp_SearchProducts` — Tìm kiếm không dấu + lọc đệ quy danh mục cha/con (`CatTree`), thương hiệu, khoảng giá.
- `dbo.sp_UpdateOrderStatus` — Cập nhật luồng trạng thái đơn, ghi lịch sử, cộng điểm CRM (`LoyaltyTransactions`), hoàn kho & voucher khi hủy.
- `dbo.vw_ActiveFlashSale` — Chiến dịch Flash Sale đang hiệu lực kèm phần trăm đã bán.
- `dbo.vw_NearExpiryBatches` — Lô hàng cận date (`ExpiryDate <= DATEADD(DAY, 30, GETDATE())`).
- `dbo.vw_BestSellers`, `dbo.vw_RevenueByDay`, `dbo.vw_GrossProfitByDay` — Báo cáo doanh thu & lãi gộp (FR10).

## 4. Các API đã kết nối SQL Server

- `GET /api/health` — Kiểm tra kết nối SQL Server (`@@SERVERNAME`, `DB_NAME()`, `latencyMs`), số lượng bản ghi các bảng và cảnh báo cận date/hết hạn/tồn kho thấp.
- `GET /api/categories` — Danh mục cha–con & thương hiệu từ `Categories`, `Brands`.
- `GET /api/products` & `GET /api/products/[slug]` — Danh sách, lọc, chi tiết sản phẩm & lô FEFO (`ProductBatches`).
- `GET /api/search/autocomplete?q=...` — Gọi `dbo.sp_SearchProducts` trả về gợi ý tức thì.
- `GET/POST /api/flash-sales`, `PATCH/DELETE /api/flash-sales/[id]` — Quản trị & hiển thị `FlashSales`, `FlashSaleItems`.
- `GET /api/admin/inventory`, `POST /api/admin/inventory/batches`, `PATCH/DELETE /api/admin/inventory/batches/[id]` — Quản lý nhập/điều chỉnh/xuất hủy lô hàng NSX–HSD và đồng bộ `Products.StockQuantity` trong transaction.
- `POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[id]` — Quản lý sản phẩm với tự động cập nhật `NameSearch`.
