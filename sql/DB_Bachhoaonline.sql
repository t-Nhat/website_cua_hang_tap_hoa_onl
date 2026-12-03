USE master;
GO
IF DB_ID(N'GroceryStore') IS NOT NULL
BEGIN
    ALTER DATABASE GroceryStore SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE GroceryStore;
END
GO
CREATE DATABASE GroceryStore COLLATE Vietnamese_CI_AS;
GO
USE GroceryStore;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* =====================================================================
   0. HÀM TIỆN ÍCH: bỏ dấu tiếng Việt (phục vụ tìm kiếm không dấu - FR04)
   ===================================================================== */
CREATE FUNCTION dbo.fn_RemoveAccent (@s NVARCHAR(500))
RETURNS NVARCHAR(500)
AS
BEGIN
    IF @s IS NULL RETURN NULL;
    DECLARE @from NVARCHAR(100) =
        N'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ';
    DECLARE @to NVARCHAR(100) =
        REPLICATE(N'a',17) + REPLICATE(N'e',11) + REPLICATE(N'i',5) +
        REPLICATE(N'o',17) + REPLICATE(N'u',11) + REPLICATE(N'y',5) + N'd';
    DECLARE @r NVARCHAR(500) = LOWER(@s), @i INT = 1, @p INT;
    WHILE @i <= LEN(@r)
    BEGIN
        SET @p = CHARINDEX(SUBSTRING(@r, @i, 1), @from COLLATE Latin1_General_100_BIN2);
        IF @p > 0 SET @r = STUFF(@r, @i, 1, SUBSTRING(@to, @p, 1));
        SET @i += 1;
    END
    RETURN @r;
END
GO

/* =====================================================================
   1. NGƯỜI DÙNG & PHÂN QUYỀN (N)
   ===================================================================== */
CREATE TABLE Roles (
    RoleId      INT           IDENTITY(1,1) PRIMARY KEY,
    RoleName    VARCHAR(20)   NOT NULL UNIQUE,          -- Guest/Member/Staff/Admin
    Description NVARCHAR(200) NULL
);

CREATE TABLE Users (
    UserId          INT            IDENTITY(1,1) PRIMARY KEY,
    Email           VARCHAR(150)   NOT NULL UNIQUE,
    PasswordHash    VARCHAR(100)   NULL,                -- bcrypt; NULL nếu chỉ đăng nhập Google
    FullName        NVARCHAR(100)  NOT NULL,
    Phone           VARCHAR(15)    NULL,
    AvatarUrl       VARCHAR(500)   NULL,
    GoogleId        VARCHAR(100)   NULL,                -- Google OAuth (FR02)
    RoleId          INT            NOT NULL REFERENCES Roles(RoleId),
    IsEmailVerified BIT            NOT NULL DEFAULT 0,
    IsLocked        BIT            NOT NULL DEFAULT 0,  -- Admin khóa/mở
    LoyaltyPoints   INT            NOT NULL DEFAULT 0,  -- điểm CRM hiện có
    CreatedAt       DATETIME2      NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt       DATETIME2      NULL
);
CREATE UNIQUE INDEX UX_Users_GoogleId ON Users(GoogleId) WHERE GoogleId IS NOT NULL;
CREATE INDEX IX_Users_RoleId ON Users(RoleId);

-- OTP / link xác thực Gmail (FR01)
CREATE TABLE EmailVerifications (
    VerificationId INT          IDENTITY(1,1) PRIMARY KEY,
    UserId         INT          NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
    Code           VARCHAR(100) NOT NULL,               -- OTP 6 số hoặc token link
    Purpose        VARCHAR(20)  NOT NULL DEFAULT 'VERIFY_EMAIL'
                   CHECK (Purpose IN ('VERIFY_EMAIL','RESET_PASSWORD')),
    ExpiresAt      DATETIME2    NOT NULL,
    IsUsed         BIT          NOT NULL DEFAULT 0,
    CreatedAt      DATETIME2    NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_EmailVerif_User ON EmailVerifications(UserId, Purpose, IsUsed);

-- Sổ địa chỉ giao nhận
CREATE TABLE Addresses (
    AddressId     INT           IDENTITY(1,1) PRIMARY KEY,
    UserId        INT           NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
    ReceiverName  NVARCHAR(100) NOT NULL,
    ReceiverPhone VARCHAR(15)   NOT NULL,
    Province      NVARCHAR(100) NOT NULL,
    District      NVARCHAR(100) NOT NULL,
    Ward          NVARCHAR(100) NOT NULL,
    Street        NVARCHAR(200) NOT NULL,
    IsDefault     BIT           NOT NULL DEFAULT 0,
    CreatedAt     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_Addresses_User ON Addresses(UserId);
CREATE UNIQUE INDEX UX_Addresses_OneDefault ON Addresses(UserId) WHERE IsDefault = 1;

/* =====================================================================
   2. DANH MỤC - THƯƠNG HIỆU - SẢN PHẨM - KHO (P)
   ===================================================================== */
CREATE TABLE Categories (
    CategoryId   INT           IDENTITY(1,1) PRIMARY KEY,
    ParentId     INT           NULL REFERENCES Categories(CategoryId),  -- đa cấp (Mega Menu)
    CategoryName NVARCHAR(100) NOT NULL,
    Slug         VARCHAR(120)  NOT NULL UNIQUE,
    ImageUrl     VARCHAR(500)  NULL,
    SortOrder    INT           NOT NULL DEFAULT 0,
    IsVisible    BIT           NOT NULL DEFAULT 1,
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_Categories_Parent ON Categories(ParentId);

CREATE TABLE Brands (
    BrandId    INT           IDENTITY(1,1) PRIMARY KEY,
    BrandName  NVARCHAR(100) NOT NULL,
    Slug       VARCHAR(120)  NOT NULL UNIQUE,
    LogoUrl    VARCHAR(500)  NULL,
    IsFeatured BIT           NOT NULL DEFAULT 0,        -- "Thương hiệu nổi bật" trang chủ
    IsVisible  BIT           NOT NULL DEFAULT 1
);

CREATE TABLE Products (
    ProductId     INT            IDENTITY(1,1) PRIMARY KEY,
    CategoryId    INT            NOT NULL REFERENCES Categories(CategoryId),
    BrandId       INT            NULL REFERENCES Brands(BrandId),
    ProductName   NVARCHAR(200)  NOT NULL,
    NameSearch    NVARCHAR(200)  NOT NULL,              -- tên không dấu, backend điền = fn_RemoveAccent
    Slug          VARCHAR(220)   NOT NULL UNIQUE,
    Unit          NVARCHAR(30)   NOT NULL,              -- đơn vị tính: gói, chai, kg...
    Price         DECIMAL(18,0)  NOT NULL CHECK (Price >= 0),       -- giá bán
    CostPrice     DECIMAL(18,0)  NOT NULL DEFAULT 0 CHECK (CostPrice >= 0), -- giá nhập hiện hành (tính lãi gộp)
    StockQuantity INT            NOT NULL DEFAULT 0 CHECK (StockQuantity >= 0),
    ThumbnailUrl  VARCHAR(500)   NULL,
    ShortDesc     NVARCHAR(500)  NULL,
    Description   NVARCHAR(MAX)  NULL,
    IsVisible     BIT            NOT NULL DEFAULT 1,    -- ẩn/hiện
    IsDeleted     BIT            NOT NULL DEFAULT 0,    -- xóa mềm
    SoldCount     INT            NOT NULL DEFAULT 0,
    CreatedAt     DATETIME2      NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt     DATETIME2      NULL
);
CREATE INDEX IX_Products_Category ON Products(CategoryId) INCLUDE (Price, IsVisible);
CREATE INDEX IX_Products_Brand    ON Products(BrandId);
CREATE INDEX IX_Products_Search   ON Products(NameSearch);

CREATE TABLE ProductImages (
    ImageId   INT          IDENTITY(1,1) PRIMARY KEY,
    ProductId INT          NOT NULL REFERENCES Products(ProductId) ON DELETE CASCADE,
    ImageUrl  VARCHAR(500) NOT NULL,
    SortOrder INT          NOT NULL DEFAULT 0
);

-- Lô hàng: giá nhập, NSX, HSD (Admin Kho)
CREATE TABLE ProductBatches (
    BatchId           INT           IDENTITY(1,1) PRIMARY KEY,
    ProductId         INT           NOT NULL REFERENCES Products(ProductId),
    BatchCode         VARCHAR(50)   NOT NULL,
    ImportPrice       DECIMAL(18,0) NOT NULL CHECK (ImportPrice >= 0),
    QuantityImported  INT           NOT NULL CHECK (QuantityImported > 0),
    QuantityRemaining INT           NOT NULL CHECK (QuantityRemaining >= 0),
    ManufactureDate   DATE          NULL,
    ExpiryDate        DATE          NULL,
    ImportedAt        DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    ImportedBy        INT           NULL REFERENCES Users(UserId),
    CONSTRAINT UQ_Batch UNIQUE (ProductId, BatchCode),
    CONSTRAINT CK_Batch_Dates CHECK (ExpiryDate IS NULL OR ManufactureDate IS NULL OR ExpiryDate > ManufactureDate)
);
CREATE INDEX IX_Batches_Expiry ON ProductBatches(ExpiryDate) INCLUDE (QuantityRemaining);

/* =====================================================================
   3. FLASH SALE (P)
   ===================================================================== */
CREATE TABLE FlashSales (
    FlashSaleId INT           IDENTITY(1,1) PRIMARY KEY,
    Title       NVARCHAR(150) NOT NULL,
    StartTime   DATETIME2     NOT NULL,
    EndTime     DATETIME2     NOT NULL,                 -- đồng hồ đếm ngược
    IsActive    BIT           NOT NULL DEFAULT 1,
    CreatedBy   INT           NULL REFERENCES Users(UserId),
    CONSTRAINT CK_FlashSale_Time CHECK (EndTime > StartTime)
);

CREATE TABLE FlashSaleItems (
    FlashSaleItemId INT           IDENTITY(1,1) PRIMARY KEY,
    FlashSaleId     INT           NOT NULL REFERENCES FlashSales(FlashSaleId) ON DELETE CASCADE,
    ProductId       INT           NOT NULL REFERENCES Products(ProductId),
    BatchId         INT           NULL REFERENCES ProductBatches(BatchId),   -- hàng cận date đưa vào sale
    SalePrice       DECIMAL(18,0) NOT NULL CHECK (SalePrice >= 0),
    Quantity        INT           NOT NULL CHECK (Quantity > 0),             -- số lượng mở bán
    SoldQuantity    INT           NOT NULL DEFAULT 0,                        -- thanh tiến độ
    CONSTRAINT UQ_FlashItem UNIQUE (FlashSaleId, ProductId),
    CONSTRAINT CK_FlashItem_Sold CHECK (SoldQuantity BETWEEN 0 AND Quantity)
);

/* =====================================================================
   4. TIỆN ÍCH NGƯỜI DÙNG & NỘI DUNG CMS (N)
   ===================================================================== */
CREATE TABLE Favorites (
    UserId    INT       NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
    ProductId INT       NOT NULL REFERENCES Products(ProductId) ON DELETE CASCADE,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    PRIMARY KEY (UserId, ProductId)
);

CREATE TABLE RecentlyViewed (
    UserId    INT       NOT NULL REFERENCES Users(UserId) ON DELETE CASCADE,
    ProductId INT       NOT NULL REFERENCES Products(ProductId) ON DELETE CASCADE,
    ViewedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME(),     -- cập nhật lại mỗi lần xem
    PRIMARY KEY (UserId, ProductId)
);

CREATE TABLE Banners (                                       -- Hero Slider
    BannerId  INT           IDENTITY(1,1) PRIMARY KEY,
    Title     NVARCHAR(150) NULL,
    ImageUrl  VARCHAR(500)  NOT NULL,
    LinkUrl   VARCHAR(500)  NULL,
    SortOrder INT           NOT NULL DEFAULT 0,
    IsActive  BIT           NOT NULL DEFAULT 1,
    StartDate DATE          NULL,
    EndDate   DATE          NULL
);

CREATE TABLE News (
    NewsId       INT            IDENTITY(1,1) PRIMARY KEY,
    Title        NVARCHAR(250)  NOT NULL,
    Slug         VARCHAR(260)   NOT NULL UNIQUE,
    Summary      NVARCHAR(500)  NULL,
    Content      NVARCHAR(MAX)  NOT NULL,
    ThumbnailUrl VARCHAR(500)   NULL,
    IsPublished  BIT            NOT NULL DEFAULT 1,
    AuthorId     INT            NULL REFERENCES Users(UserId),
    PublishedAt  DATETIME2      NOT NULL DEFAULT SYSDATETIME()
);

CREATE TABLE StaticPages (                                   -- Giới thiệu, Chính sách...
    PageId    INT           IDENTITY(1,1) PRIMARY KEY,
    Slug      VARCHAR(100)  NOT NULL UNIQUE,
    Title     NVARCHAR(200) NOT NULL,
    Content   NVARCHAR(MAX) NOT NULL,
    UpdatedAt DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);

CREATE TABLE ContactMessages (
    ContactId INT           IDENTITY(1,1) PRIMARY KEY,
    FullName  NVARCHAR(100) NOT NULL,
    Email     VARCHAR(150)  NOT NULL,
    Phone     VARCHAR(15)   NULL,
    Subject   NVARCHAR(200) NULL,
    Message   NVARCHAR(MAX) NOT NULL,
    Status    VARCHAR(10)   NOT NULL DEFAULT 'New' CHECK (Status IN ('New','Read','Replied')),
    CreatedAt DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);

/* =====================================================================
   5. GIỎ HÀNG - VOUCHER - ĐƠN HÀNG - THANH TOÁN - CRM (Q)
   ===================================================================== */
CREATE TABLE Carts (
    CartId    INT          IDENTITY(1,1) PRIMARY KEY,
    UserId    INT          NULL REFERENCES Users(UserId) ON DELETE CASCADE,  -- Member
    SessionId VARCHAR(100) NULL,                                              -- Guest
    CreatedAt DATETIME2    NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt DATETIME2    NULL,
    CONSTRAINT CK_Cart_Owner CHECK (UserId IS NOT NULL OR SessionId IS NOT NULL)
);
CREATE UNIQUE INDEX UX_Carts_User    ON Carts(UserId)    WHERE UserId IS NOT NULL;
CREATE UNIQUE INDEX UX_Carts_Session ON Carts(SessionId) WHERE SessionId IS NOT NULL;

CREATE TABLE CartItems (
    CartItemId INT       IDENTITY(1,1) PRIMARY KEY,
    CartId     INT       NOT NULL REFERENCES Carts(CartId) ON DELETE CASCADE,
    ProductId  INT       NOT NULL REFERENCES Products(ProductId),
    Quantity   INT       NOT NULL CHECK (Quantity > 0),
    AddedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT UQ_CartItem UNIQUE (CartId, ProductId)
);

CREATE TABLE Vouchers (
    VoucherId      INT           IDENTITY(1,1) PRIMARY KEY,
    Code           VARCHAR(30)   NOT NULL UNIQUE,
    Description    NVARCHAR(200) NULL,
    DiscountType   VARCHAR(10)   NOT NULL CHECK (DiscountType IN ('PERCENT','FIXED')),
    DiscountValue  DECIMAL(18,0) NOT NULL CHECK (DiscountValue > 0),
    MaxDiscount    DECIMAL(18,0) NULL,                       -- trần giảm khi theo %
    MinOrderAmount DECIMAL(18,0) NOT NULL DEFAULT 0,
    UsageLimit     INT           NULL,                       -- NULL = không giới hạn
    UsedCount      INT           NOT NULL DEFAULT 0,
    StartDate      DATETIME2     NOT NULL,
    EndDate        DATETIME2     NOT NULL,
    IsActive       BIT           NOT NULL DEFAULT 1,
    CreatedAt      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT CK_Voucher_Date  CHECK (EndDate > StartDate),
    CONSTRAINT CK_Voucher_Pct   CHECK (DiscountType <> 'PERCENT' OR DiscountValue <= 100)
);

CREATE TABLE Orders (
    OrderId         INT           IDENTITY(1,1) PRIMARY KEY,
    OrderCode       VARCHAR(20)   NOT NULL UNIQUE,            -- mã tra cứu, vd DH20261127001
    UserId          INT           NULL REFERENCES Users(UserId),  -- NULL = khách vãng lai
    ReceiverName    NVARCHAR(100) NOT NULL,                   -- snapshot thông tin giao nhận
    ReceiverPhone   VARCHAR(15)   NOT NULL,
    ReceiverEmail   VARCHAR(150)  NULL,
    ShippingAddress NVARCHAR(500) NOT NULL,
    Note            NVARCHAR(500) NULL,
    VoucherId       INT           NULL REFERENCES Vouchers(VoucherId),
    Subtotal        DECIMAL(18,0) NOT NULL,
    ShippingFee     DECIMAL(18,0) NOT NULL DEFAULT 0,
    DiscountAmount  DECIMAL(18,0) NOT NULL DEFAULT 0,
    TotalAmount     DECIMAL(18,0) NOT NULL,
    PaymentMethod   VARCHAR(10)   NOT NULL CHECK (PaymentMethod IN ('COD','VNPAY','MOMO','QR')),
    PaymentStatus   VARCHAR(10)   NOT NULL DEFAULT 'Unpaid'
                    CHECK (PaymentStatus IN ('Unpaid','Paid','Failed','Refunded')),
    OrderStatus     VARCHAR(10)   NOT NULL DEFAULT 'Pending'
                    CHECK (OrderStatus IN ('Pending','Picking','Shipping','Completed','Cancelled')),
                    -- Chờ duyệt → Đang lấy hàng → Đang giao → Hoàn thành / Đã hủy
    HandledBy       INT           NULL REFERENCES Users(UserId),   -- nhân viên duyệt đơn
    CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
    CompletedAt     DATETIME2     NULL,
    CONSTRAINT CK_Order_Total CHECK (TotalAmount = Subtotal + ShippingFee - DiscountAmount)
);
CREATE INDEX IX_Orders_User   ON Orders(UserId, CreatedAt DESC);
CREATE INDEX IX_Orders_Status ON Orders(OrderStatus, CreatedAt DESC);
CREATE INDEX IX_Orders_Phone  ON Orders(ReceiverPhone);      -- tra cứu đơn cho khách

CREATE TABLE OrderDetails (
    OrderDetailId   INT           IDENTITY(1,1) PRIMARY KEY,
    OrderId         INT           NOT NULL REFERENCES Orders(OrderId) ON DELETE CASCADE,
    ProductId       INT           NOT NULL REFERENCES Products(ProductId),
    ProductName     NVARCHAR(200) NOT NULL,                  -- snapshot
    Unit            NVARCHAR(30)  NULL,
    UnitPrice       DECIMAL(18,0) NOT NULL,                  -- giá bán lúc đặt (đã tính Flash Sale)
    CostPrice       DECIMAL(18,0) NOT NULL DEFAULT 0,        -- giá vốn lúc đặt -> lãi gộp
    Quantity        INT           NOT NULL CHECK (Quantity > 0),
    LineTotal       AS (UnitPrice * Quantity) PERSISTED,
    FlashSaleItemId INT           NULL REFERENCES FlashSaleItems(FlashSaleItemId),
    BatchId         INT           NULL REFERENCES ProductBatches(BatchId)
);
CREATE INDEX IX_OrderDetails_Order   ON OrderDetails(OrderId);
CREATE INDEX IX_OrderDetails_Product ON OrderDetails(ProductId);

CREATE TABLE OrderStatusHistory (
    HistoryId  INT           IDENTITY(1,1) PRIMARY KEY,
    OrderId    INT           NOT NULL REFERENCES Orders(OrderId) ON DELETE CASCADE,
    FromStatus VARCHAR(10)   NULL,
    ToStatus   VARCHAR(10)   NOT NULL,
    ChangedBy  INT           NULL REFERENCES Users(UserId),
    Note       NVARCHAR(500) NULL,
    ChangedAt  DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_OrderHistory_Order ON OrderStatusHistory(OrderId);

CREATE TABLE Payments (
    PaymentId       INT           IDENTITY(1,1) PRIMARY KEY,
    OrderId         INT           NOT NULL REFERENCES Orders(OrderId) ON DELETE CASCADE,
    Method          VARCHAR(10)   NOT NULL CHECK (Method IN ('COD','VNPAY','MOMO','QR')),
    Amount          DECIMAL(18,0) NOT NULL,
    TransactionCode VARCHAR(100)  NULL,                      -- mã giao dịch cổng thanh toán
    Status          VARCHAR(10)   NOT NULL DEFAULT 'Pending'
                    CHECK (Status IN ('Pending','Success','Failed','Refunded')),
    GatewayResponse NVARCHAR(MAX) NULL,                      -- JSON callback/IPN (Sandbox)
    PaidAt          DATETIME2     NULL,
    CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_Payments_Order ON Payments(OrderId);
CREATE INDEX IX_Payments_Txn   ON Payments(TransactionCode) WHERE TransactionCode IS NOT NULL;

-- Lịch sử điểm tích lũy CRM
CREATE TABLE LoyaltyTransactions (
    TransactionId INT           IDENTITY(1,1) PRIMARY KEY,
    UserId        INT           NOT NULL REFERENCES Users(UserId),
    OrderId       INT           NULL REFERENCES Orders(OrderId),
    Points        INT           NOT NULL,                    -- + cộng, - trừ/đổi
    Reason        NVARCHAR(200) NULL,
    CreatedAt     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
);
CREATE INDEX IX_Loyalty_User ON LoyaltyTransactions(UserId, CreatedAt DESC);

-- Cấu hình hệ thống (phí ship, tỷ lệ điểm...)
CREATE TABLE SystemSettings (
    SettingKey   VARCHAR(50)   PRIMARY KEY,
    SettingValue NVARCHAR(200) NOT NULL,
    Description  NVARCHAR(200) NULL
);
GO

/* =====================================================================
   6. VIEW THỐNG KÊ & KHO (FR10, Flash Sale)
   ===================================================================== */
-- Doanh thu theo ngày (chỉ đơn Hoàn thành)
CREATE VIEW dbo.vw_RevenueByDay AS
SELECT CAST(CompletedAt AS DATE) AS SaleDate,
       COUNT(*)                  AS TotalOrders,
       SUM(TotalAmount)          AS Revenue
FROM Orders
WHERE OrderStatus = 'Completed'
GROUP BY CAST(CompletedAt AS DATE);
GO

-- Lãi gộp theo ngày = Σ(giá bán - giá vốn) x SL của các dòng đơn hoàn thành
CREATE VIEW dbo.vw_GrossProfitByDay AS
SELECT CAST(o.CompletedAt AS DATE)                      AS SaleDate,
       SUM(d.UnitPrice * d.Quantity)                    AS GrossSales,
       SUM(d.CostPrice * d.Quantity)                    AS TotalCost,
       SUM((d.UnitPrice - d.CostPrice) * d.Quantity)    AS GrossProfit
FROM Orders o
JOIN OrderDetails d ON d.OrderId = o.OrderId
WHERE o.OrderStatus = 'Completed'
GROUP BY CAST(o.CompletedAt AS DATE);
GO

-- Sản phẩm bán chạy
CREATE VIEW dbo.vw_BestSellers AS
SELECT p.ProductId, p.ProductName,
       SUM(d.Quantity)               AS QuantitySold,
       SUM(d.UnitPrice * d.Quantity) AS Revenue
FROM OrderDetails d
JOIN Orders   o ON o.OrderId   = d.OrderId AND o.OrderStatus = 'Completed'
JOIN Products p ON p.ProductId = d.ProductId
GROUP BY p.ProductId, p.ProductName;
GO

-- Lô hàng cận date (HSD <= 30 ngày, còn hàng) để đưa vào Flash Sale
CREATE VIEW dbo.vw_NearExpiryBatches AS
SELECT b.BatchId, b.ProductId, p.ProductName, b.BatchCode,
       b.QuantityRemaining, b.ExpiryDate,
       DATEDIFF(DAY, CAST(GETDATE() AS DATE), b.ExpiryDate) AS DaysLeft
FROM ProductBatches b
JOIN Products p ON p.ProductId = b.ProductId
WHERE b.QuantityRemaining > 0
  AND b.ExpiryDate IS NOT NULL
  AND b.ExpiryDate >= CAST(GETDATE() AS DATE)
  AND b.ExpiryDate <= DATEADD(DAY, 30, CAST(GETDATE() AS DATE));
GO

-- Flash Sale đang diễn ra + tiến độ đã bán
CREATE VIEW dbo.vw_ActiveFlashSale AS
SELECT fs.FlashSaleId, fs.Title, fs.EndTime,
       fi.FlashSaleItemId, p.ProductId, p.ProductName, p.ThumbnailUrl,
       p.Price AS OriginalPrice, fi.SalePrice, fi.Quantity, fi.SoldQuantity,
       CAST(fi.SoldQuantity * 100.0 / fi.Quantity AS DECIMAL(5,1)) AS SoldPercent
FROM FlashSales fs
JOIN FlashSaleItems fi ON fi.FlashSaleId = fs.FlashSaleId
JOIN Products p        ON p.ProductId = fi.ProductId
WHERE fs.IsActive = 1
  AND SYSDATETIME() BETWEEN fs.StartTime AND fs.EndTime
  AND p.IsVisible = 1 AND p.IsDeleted = 0;
GO

/* =====================================================================
   7. STORED PROCEDURE
   ===================================================================== */
-- Tìm kiếm không dấu + lọc + autocomplete (FR04). Danh mục tìm gồm cả danh mục con.
CREATE PROCEDURE dbo.sp_SearchProducts
    @Keyword    NVARCHAR(200) = NULL,
    @CategoryId INT           = NULL,
    @BrandId    INT           = NULL,
    @MinPrice   DECIMAL(18,0) = NULL,
    @MaxPrice   DECIMAL(18,0) = NULL,
    @Top        INT           = 20
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @kw NVARCHAR(200) = dbo.fn_RemoveAccent(LTRIM(RTRIM(@Keyword)));

    ;WITH CatTree AS (
        SELECT CategoryId FROM Categories WHERE CategoryId = @CategoryId
        UNION ALL
        SELECT c.CategoryId FROM Categories c JOIN CatTree t ON c.ParentId = t.CategoryId
    )
    SELECT TOP (@Top) p.ProductId, p.ProductName, p.Slug, p.Unit, p.Price,
           p.StockQuantity, p.ThumbnailUrl
    FROM Products p
    WHERE p.IsVisible = 1 AND p.IsDeleted = 0
      AND (@kw IS NULL OR @kw = '' OR p.NameSearch LIKE N'%' + @kw + N'%')
      AND (@CategoryId IS NULL OR p.CategoryId IN (SELECT CategoryId FROM CatTree))
      AND (@BrandId  IS NULL OR p.BrandId = @BrandId)
      AND (@MinPrice IS NULL OR p.Price >= @MinPrice)
      AND (@MaxPrice IS NULL OR p.Price <= @MaxPrice)
    ORDER BY CASE WHEN p.NameSearch LIKE @kw + N'%' THEN 0 ELSE 1 END, p.SoldCount DESC;
END
GO

-- Cập nhật trạng thái đơn (FR08-09): kiểm tra luồng hợp lệ, ghi lịch sử,
-- hoàn thành -> chốt thanh toán COD + cộng điểm CRM; hủy -> hoàn kho/voucher/flash sale.
CREATE PROCEDURE dbo.sp_UpdateOrderStatus
    @OrderId   INT,
    @NewStatus VARCHAR(10),
    @StaffId   INT = NULL,
    @Note      NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @Old VARCHAR(10), @UserId INT, @Total DECIMAL(18,0),
            @Method VARCHAR(10), @VoucherId INT;

    SELECT @Old = OrderStatus, @UserId = UserId, @Total = TotalAmount,
           @Method = PaymentMethod, @VoucherId = VoucherId
    FROM Orders WITH (UPDLOCK, ROWLOCK) WHERE OrderId = @OrderId;

    IF @Old IS NULL THROW 50001, N'Đơn hàng không tồn tại.', 1;
    IF NOT ( (@Old = 'Pending'  AND @NewStatus IN ('Picking','Cancelled'))
          OR (@Old = 'Picking'  AND @NewStatus IN ('Shipping','Cancelled'))
          OR (@Old = 'Shipping' AND @NewStatus IN ('Completed','Cancelled')) )
        THROW 50002, N'Chuyển trạng thái không hợp lệ.', 1;

    UPDATE Orders
       SET OrderStatus = @NewStatus,
           HandledBy   = COALESCE(@StaffId, HandledBy),
           CompletedAt = CASE WHEN @NewStatus = 'Completed' THEN SYSDATETIME() ELSE CompletedAt END
     WHERE OrderId = @OrderId;

    INSERT INTO OrderStatusHistory(OrderId, FromStatus, ToStatus, ChangedBy, Note)
    VALUES (@OrderId, @Old, @NewStatus, @StaffId, @Note);

    IF @NewStatus = 'Completed'
    BEGIN
        IF @Method = 'COD'
            UPDATE Orders SET PaymentStatus = 'Paid' WHERE OrderId = @OrderId;

        IF @UserId IS NOT NULL
        BEGIN
            DECLARE @Rate INT = ISNULL((SELECT TRY_CAST(SettingValue AS INT)
                                        FROM SystemSettings WHERE SettingKey = 'POINT_PER_VND'), 10000);
            DECLARE @Pts INT = CAST(@Total / @Rate AS INT);
            IF @Pts > 0
            BEGIN
                UPDATE Users SET LoyaltyPoints = LoyaltyPoints + @Pts, UpdatedAt = SYSDATETIME()
                 WHERE UserId = @UserId;
                INSERT INTO LoyaltyTransactions(UserId, OrderId, Points, Reason)
                VALUES (@UserId, @OrderId, @Pts, N'Tích điểm đơn hàng hoàn thành');
            END
        END
    END

    IF @NewStatus = 'Cancelled'
    BEGIN
        UPDATE p SET p.StockQuantity = p.StockQuantity + d.Quantity,
                     p.SoldCount     = CASE WHEN p.SoldCount >= d.Quantity THEN p.SoldCount - d.Quantity ELSE 0 END
          FROM Products p JOIN OrderDetails d ON d.ProductId = p.ProductId
         WHERE d.OrderId = @OrderId;

        UPDATE b SET b.QuantityRemaining = b.QuantityRemaining + d.Quantity
          FROM ProductBatches b JOIN OrderDetails d ON d.BatchId = b.BatchId
         WHERE d.OrderId = @OrderId;

        UPDATE fi SET fi.SoldQuantity = CASE WHEN fi.SoldQuantity >= d.Quantity THEN fi.SoldQuantity - d.Quantity ELSE 0 END
          FROM FlashSaleItems fi JOIN OrderDetails d ON d.FlashSaleItemId = fi.FlashSaleItemId
         WHERE d.OrderId = @OrderId;

        IF @VoucherId IS NOT NULL
            UPDATE Vouchers SET UsedCount = CASE WHEN UsedCount > 0 THEN UsedCount - 1 ELSE 0 END
             WHERE VoucherId = @VoucherId;

        UPDATE Orders SET PaymentStatus = CASE WHEN PaymentStatus = 'Paid' THEN 'Refunded' ELSE PaymentStatus END
         WHERE OrderId = @OrderId;
    END

    COMMIT;
END
GO

/* =====================================================================
   8. SEED DATA
   Lưu ý: PasswordHash bên dưới là CHỖ GIỮ CHỖ. Khi chạy backend, N hãy
   đăng ký lại hoặc UPDATE bằng hash bcrypt thật (vd: bcrypt của "Admin@123").
   ===================================================================== */
-- Cấu hình
INSERT INTO SystemSettings(SettingKey, SettingValue, Description) VALUES
 ('SHIPPING_FEE',         N'20000',  N'Phí vận chuyển mặc định (VND)'),
 ('FREE_SHIP_THRESHOLD',  N'300000', N'Miễn phí ship từ giá trị đơn (VND)'),
 ('POINT_PER_VND',        N'10000',  N'Cứ mỗi X VND = 1 điểm tích lũy'),
 ('OTP_EXPIRE_MINUTES',   N'10',     N'Thời hạn OTP xác thực Gmail');

-- Vai trò
INSERT INTO Roles(RoleName, Description) VALUES
 ('Guest',  N'Khách vãng lai (không lưu tài khoản)'),
 ('Member', N'Thành viên đã đăng ký'),
 ('Staff',  N'Nhân viên: xử lý đơn hàng, kho'),
 ('Admin',  N'Quản trị toàn hệ thống');

-- Người dùng mẫu
INSERT INTO Users(Email, PasswordHash, FullName, Phone, RoleId, IsEmailVerified) VALUES
 ('admin@grocery.vn',  '$2b$10$REPLACE_WITH_REAL_BCRYPT_HASH_ADMIN', N'Quản trị viên',   '0900000001',
    (SELECT RoleId FROM Roles WHERE RoleName='Admin'),  1),
 ('staff@grocery.vn',  '$2b$10$REPLACE_WITH_REAL_BCRYPT_HASH_STAFF', N'Nhân viên kho',   '0900000002',
    (SELECT RoleId FROM Roles WHERE RoleName='Staff'),  1),
 ('member@grocery.vn', '$2b$10$REPLACE_WITH_REAL_BCRYPT_HASH_MEMBR', N'Nguyễn Văn An',  '0900000003',
    (SELECT RoleId FROM Roles WHERE RoleName='Member'), 1);

INSERT INTO Addresses(UserId, ReceiverName, ReceiverPhone, Province, District, Ward, Street, IsDefault)
SELECT UserId, N'Nguyễn Văn An', '0900000003', N'TP. Hồ Chí Minh', N'Quận 7', N'Phường Tân Phong',
       N'19 Nguyễn Hữu Thọ', 1
FROM Users WHERE Email = 'member@grocery.vn';

-- Danh mục đa cấp
INSERT INTO Categories(ParentId, CategoryName, Slug, SortOrder) VALUES
 (NULL, N'Thực phẩm khô',        'thuc-pham-kho',   1),
 (NULL, N'Đồ uống',              'do-uong',         2),
 (NULL, N'Bánh kẹo - Snack',     'banh-keo-snack',  3),
 (NULL, N'Gia vị',               'gia-vi',          4),
 (NULL, N'Chăm sóc gia đình',    'cham-soc-gia-dinh',5);

INSERT INTO Categories(ParentId, CategoryName, Slug, SortOrder)
SELECT p.CategoryId, v.Name, v.Slug, v.Sort
FROM (VALUES
  ('thuc-pham-kho', N'Gạo',                 'gao',            1),
  ('thuc-pham-kho', N'Mì - Bún - Phở',      'mi-bun-pho',     2),
  ('do-uong',       N'Nước ngọt',           'nuoc-ngot',      1),
  ('do-uong',       N'Sữa & Cà phê',        'sua-ca-phe',     2),
  ('banh-keo-snack',N'Snack',               'snack',          1),
  ('gia-vi',        N'Nước mắm - Nước tương','nuoc-mam-tuong',1),
  ('gia-vi',        N'Dầu ăn - Đường - Muối','dau-an-duong-muoi',2),
  ('cham-soc-gia-dinh', N'Giặt giũ',        'giat-giu',       1)
) v(ParentSlug, Name, Slug, Sort)
JOIN Categories p ON p.Slug = v.ParentSlug;

-- Thương hiệu
INSERT INTO Brands(BrandName, Slug, IsFeatured) VALUES
 (N'Hảo Hảo',  'hao-hao',  1), (N'Vinamilk', 'vinamilk', 1), (N'Coca-Cola', 'coca-cola', 1),
 (N'Chin-su',  'chin-su',  1), (N'Neptune',  'neptune',  0), (N'Omo',       'omo',       1),
 (N'Oishi',    'oishi',    0), (N'Nescafé',  'nescafe',  0), (N'Ông Thọ',   'ong-tho',   0),
 (N'Gạo Việt', 'gao-viet', 0);

-- Sản phẩm (NameSearch = tên không dấu, kèm ThumbnailUrl hiển thị giao diện)
INSERT INTO Products(CategoryId, BrandId, ProductName, NameSearch, Slug, Unit, Price, CostPrice, StockQuantity, ThumbnailUrl, ShortDesc)
SELECT c.CategoryId, b.BrandId, v.Name, dbo.fn_RemoveAccent(v.Name), v.Slug, v.Unit,
       v.Price, v.Cost, v.Stock, v.Thumb, v.Short
FROM (VALUES
 (N'Gạo ST25 túi 5kg',                         'gao-st25-5kg',           'gao',               'gao-viet',  N'Túi',   185000, 150000, 100, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo-aan.png?v=1668670831913', N'Gạo thơm ST25 đặc sản'),
 (N'Mì Hảo Hảo tôm chua cay (thùng 30 gói)',   'mi-hao-hao-thung-30',    'mi-bun-pho',        'hao-hao',   N'Thùng', 108000,  92000,  80, 'https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653', N'Thùng 30 gói'),
 (N'Mì Hảo Hảo tôm chua cay gói 75g',          'mi-hao-hao-goi',         'mi-bun-pho',        'hao-hao',   N'Gói',     4200,   3400, 500, 'https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653', N'Gói 75g'),
 (N'Coca-Cola lon 330ml',                      'coca-cola-lon-330',      'nuoc-ngot',         'coca-cola', N'Lon',    10500,   8200, 300, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/coca-cola-logo.jpg?v=1668669570807', N'Lon 330ml'),
 (N'Sữa tươi Vinamilk 100% hộp 1 lít',         'sua-vinamilk-1l',        'sua-ca-phe',        'vinamilk',  N'Hộp',    34000,  29000, 120, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo.png?v=1668498529110', N'Sữa tươi tiệt trùng'),
 (N'Cà phê hòa tan Nescafé 3in1 (hộp 20 gói)', 'nescafe-3in1-20',        'sua-ca-phe',        'nescafe',   N'Hộp',    55000,  46000,  90, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/nestle-logo-png-2015-now-2.png?v=1668758925707', N'Hộp 20 gói'),
 (N'Snack Oishi tôm cay gói 42g',              'snack-oishi-tom-cay',    'snack',             'oishi',     N'Gói',     7000,   5300, 200, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7ras8-m0l9rsty0rn1b9-1727935186073.jpg?v=1727935190377', N'Gói 42g'),
 (N'Nước mắm Chin-su cá cơm 500ml',            'nuoc-mam-chinsu-500',    'nuoc-mam-tuong',    'chin-su',   N'Chai',   38000,  31000,  70, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/masan-va-dinh-huong-nganh-hang-tieu-dung-2.jpg?v=1668303884943', N'Chai 500ml'),
 (N'Tương ớt Chin-su 250g',                    'tuong-ot-chinsu-250',    'nuoc-mam-tuong',    'chin-su',   N'Chai',   17000,  13500,  85, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/masan-va-dinh-huong-nganh-hang-tieu-dung-2.jpg?v=1668303884943', N'Chai 250g'),
 (N'Dầu ăn Neptune 1 lít',                     'dau-an-neptune-1l',      'dau-an-duong-muoi', 'neptune',   N'Chai',   52000,  44000,  60, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lzrcc0vppvm578-1727936481482.jpg?v=1727936488937', N'Dầu ăn tinh luyện'),
 (N'Nước giặt Omo Matic 3.6kg',                'omo-matic-36kg',         'giat-giu',          'omo',       N'Túi',   165000, 138000,  40, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lz240emz8gwx83-1724566367182.jpg?v=1726906025793', N'Túi 3.6kg'),
 (N'Sữa chua Vinamilk có đường (lốc 4 hộp)',   'sua-chua-vinamilk-loc4', 'sua-ca-phe',        'vinamilk',  N'Lốc',    27000,  22000,  60, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo.png?v=1668498529110', N'Lốc 4 hộp x 100g'),
 (N'Bánh quy Oishi bơ sữa 90g',                'banh-quy-oishi-90',      'snack',             'oishi',     N'Gói',    12000,   9000,  75, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lxz95r09vheh35-1724566469384.jpg?v=1726905782583', N'Gói 90g'),
 (N'Đường tinh luyện Biên Hòa 1kg',            'duong-bien-hoa-1kg',     'dau-an-duong-muoi', 'ong-tho',   N'Gói',    26000,  21500,  95, 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo-duong-bien-hoa-moi.png?v=1668305561690', N'Gói 1kg')
) v(Name, Slug, CatSlug, BrandSlug, Unit, Price, Cost, Stock, Thumb, Short)
JOIN Categories c ON c.Slug = v.CatSlug
JOIN Brands     b ON b.Slug = v.BrandSlug;

-- Mỗi sản phẩm 1 lô nhập; sản phẩm có ProductId chia hết cho 4 -> HSD ~20 ngày (cận date)
INSERT INTO ProductBatches(ProductId, BatchCode, ImportPrice, QuantityImported, QuantityRemaining,
                           ManufactureDate, ExpiryDate, ImportedBy)
SELECT p.ProductId, CONCAT('LOT', FORMAT(p.ProductId, '000'), '-2611'), p.CostPrice,
       p.StockQuantity, p.StockQuantity,
       DATEADD(DAY, -60, CAST(GETDATE() AS DATE)),
       DATEADD(DAY, CASE WHEN p.ProductId % 4 = 0 THEN 20 ELSE 180 END, CAST(GETDATE() AS DATE)),
       (SELECT UserId FROM Users WHERE Email = 'staff@grocery.vn')
FROM Products p;

-- Flash Sale đang chạy (24h) cho hàng cận date
INSERT INTO FlashSales(Title, StartTime, EndTime, IsActive, CreatedBy)
VALUES (N'Flash Sale cuối tuần',
        DATEADD(HOUR, -1, SYSDATETIME()), DATEADD(HOUR, 23, SYSDATETIME()), 1,
        (SELECT UserId FROM Users WHERE Email = 'admin@grocery.vn'));

INSERT INTO FlashSaleItems(FlashSaleId, ProductId, BatchId, SalePrice, Quantity, SoldQuantity)
SELECT (SELECT TOP 1 FlashSaleId FROM FlashSales), nb.ProductId, nb.BatchId,
       CAST(ROUND(p.Price * 0.7 / 100, 0) * 100 AS DECIMAL(18,0)),    -- giảm 30%, làm tròn trăm
       CASE WHEN nb.QuantityRemaining > 30 THEN 30 ELSE nb.QuantityRemaining END, 0
FROM vw_NearExpiryBatches nb
JOIN Products p ON p.ProductId = nb.ProductId;

-- Voucher
INSERT INTO Vouchers(Code, Description, DiscountType, DiscountValue, MaxDiscount, MinOrderAmount, UsageLimit, StartDate, EndDate) VALUES
 ('WELCOME10', N'Giảm 10% cho đơn đầu, tối đa 30.000đ', 'PERCENT', 10, 30000, 100000, 1000,
    DATEADD(DAY,-1,SYSDATETIME()), DATEADD(MONTH,3,SYSDATETIME())),
 ('GIAM20K',   N'Giảm 20.000đ cho đơn từ 200.000đ',     'FIXED',   20000, NULL, 200000, 500,
    DATEADD(DAY,-1,SYSDATETIME()), DATEADD(MONTH,1,SYSDATETIME()));

-- Nội dung CMS
INSERT INTO Banners(Title, ImageUrl, LinkUrl, SortOrder) VALUES
 (N'Siêu sale cuối tuần', '/images/banners/banner1.jpg', '/collections/all', 1),
 (N'Thực phẩm tươi mỗi ngày', '/images/banners/banner2.jpg', '/collections/thuc-pham-kho', 2);

INSERT INTO News(Title, Slug, Summary, Content, AuthorId)
VALUES (N'Mẹo chọn gạo ngon cho gia đình', 'meo-chon-gao-ngon',
        N'Vài lưu ý nhỏ khi chọn gạo.', N'Nội dung bài viết mẫu...',
        (SELECT UserId FROM Users WHERE Email = 'admin@grocery.vn'));

INSERT INTO StaticPages(Slug, Title, Content) VALUES
 ('gioi-thieu',           N'Giới thiệu',            N'Nội dung giới thiệu cửa hàng...'),
 ('chinh-sach-doi-tra',   N'Chính sách đổi trả',    N'Nội dung chính sách đổi trả...'),
 ('chinh-sach-van-chuyen',N'Chính sách vận chuyển', N'Nội dung chính sách vận chuyển...');
GO

/* =====================================================================
   9. KIỂM TRA NHANH
   ===================================================================== */
SELECT 'GroceryStore đã tạo xong' AS Result,
       (SELECT COUNT(*) FROM Products)   AS Products,
       (SELECT COUNT(*) FROM Categories) AS Categories,
       (SELECT COUNT(*) FROM ProductBatches) AS Batches,
       (SELECT COUNT(*) FROM FlashSaleItems) AS FlashSaleItems;
GO
