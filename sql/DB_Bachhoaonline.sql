IF DB_ID(N'GroceryStore') IS NULL
BEGIN
    CREATE DATABASE GroceryStore;
END
GO

USE GroceryStore;
GO


CREATE OR ALTER FUNCTION dbo.fn_RemoveAccent (@s NVARCHAR(500))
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

IF OBJECT_ID('dbo.Roles', 'U') IS NULL
CREATE TABLE dbo.Roles (
    RoleId      INT IDENTITY(1,1) PRIMARY KEY,
    RoleName    VARCHAR(20) NOT NULL UNIQUE,
    Description NVARCHAR(200) NULL
);

IF OBJECT_ID('dbo.Users', 'U') IS NULL
CREATE TABLE dbo.Users (
    UserId          INT IDENTITY(1,1) PRIMARY KEY,
    Email           VARCHAR(150) NOT NULL UNIQUE,
    PasswordHash    VARCHAR(100) NULL,
    FullName        NVARCHAR(100) NOT NULL,
    Phone           VARCHAR(15) NULL,
    AvatarUrl       VARCHAR(500) NULL,
    GoogleId        VARCHAR(100) NULL,
    RoleId          INT NOT NULL REFERENCES dbo.Roles(RoleId),
    IsEmailVerified BIT NOT NULL DEFAULT 0,
    IsLocked        BIT NOT NULL DEFAULT 0,
    LoyaltyPoints   INT NOT NULL DEFAULT 0,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt       DATETIME2 NULL
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Users_GoogleId' AND object_id = OBJECT_ID('dbo.Users'))
    CREATE UNIQUE INDEX UX_Users_GoogleId ON dbo.Users(GoogleId) WHERE GoogleId IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Users_RoleId' AND object_id = OBJECT_ID('dbo.Users'))
    CREATE INDEX IX_Users_RoleId ON dbo.Users(RoleId);

IF OBJECT_ID('dbo.EmailVerifications', 'U') IS NULL
CREATE TABLE dbo.EmailVerifications (
    VerificationId INT IDENTITY(1,1) PRIMARY KEY,
    UserId         INT NOT NULL REFERENCES dbo.Users(UserId),
    Code           VARCHAR(100) NOT NULL,
    Purpose        VARCHAR(20) NOT NULL DEFAULT 'VERIFY_EMAIL' CHECK (Purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD')),
    ExpiresAt      DATETIME2 NOT NULL,
    IsUsed         BIT NOT NULL DEFAULT 0,
    CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.Addresses', 'U') IS NULL
CREATE TABLE dbo.Addresses (
    AddressId     INT IDENTITY(1,1) PRIMARY KEY,
    UserId        INT NOT NULL REFERENCES dbo.Users(UserId),
    ReceiverName  NVARCHAR(100) NOT NULL,
    ReceiverPhone VARCHAR(15) NOT NULL,
    Province      NVARCHAR(100) NOT NULL,
    District      NVARCHAR(100) NOT NULL,
    Ward          NVARCHAR(100) NOT NULL,
    Street        NVARCHAR(200) NOT NULL,
    IsDefault     BIT NOT NULL DEFAULT 0,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.Categories', 'U') IS NULL
CREATE TABLE dbo.Categories (
    CategoryId   INT IDENTITY(1,1) PRIMARY KEY,
    ParentId     INT NULL REFERENCES dbo.Categories(CategoryId),
    CategoryName NVARCHAR(100) NOT NULL,
    Slug         VARCHAR(120) NOT NULL UNIQUE,
    ImageUrl     VARCHAR(500) NULL,
    SortOrder    INT NOT NULL DEFAULT 0,
    IsVisible    BIT NOT NULL DEFAULT 1,
    CreatedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.Brands', 'U') IS NULL
CREATE TABLE dbo.Brands (
    BrandId    INT IDENTITY(1,1) PRIMARY KEY,
    BrandName  NVARCHAR(100) NOT NULL,
    Slug       VARCHAR(120) NOT NULL UNIQUE,
    LogoUrl    VARCHAR(500) NULL,
    IsFeatured BIT NOT NULL DEFAULT 0,
    IsVisible  BIT NOT NULL DEFAULT 1
);

IF OBJECT_ID('dbo.Products', 'U') IS NULL
CREATE TABLE dbo.Products (
    ProductId     INT IDENTITY(1,1) PRIMARY KEY,
    CategoryId    INT NOT NULL REFERENCES dbo.Categories(CategoryId),
    BrandId       INT NULL REFERENCES dbo.Brands(BrandId),
    ProductName   NVARCHAR(200) NOT NULL,
    NameSearch    NVARCHAR(200) NOT NULL,
    Slug          VARCHAR(220) NOT NULL UNIQUE,
    Unit          NVARCHAR(30) NOT NULL,
    Price         DECIMAL(18,0) NOT NULL CHECK (Price >= 0),
    CostPrice     DECIMAL(18,0) NOT NULL DEFAULT 0 CHECK (CostPrice >= 0),
    StockQuantity INT NOT NULL DEFAULT 0 CHECK (StockQuantity >= 0),
    ThumbnailUrl  VARCHAR(500) NULL,
    ShortDesc     NVARCHAR(500) NULL,
    Description   NVARCHAR(MAX) NULL,
    IsVisible     BIT NOT NULL DEFAULT 1,
    IsDeleted     BIT NOT NULL DEFAULT 0,
    SoldCount     INT NOT NULL DEFAULT 0,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt     DATETIME2 NULL
);

IF OBJECT_ID('dbo.ProductImages', 'U') IS NULL
CREATE TABLE dbo.ProductImages (
    ImageId   INT IDENTITY(1,1) PRIMARY KEY,
    ProductId INT NOT NULL REFERENCES dbo.Products(ProductId),
    ImageUrl  VARCHAR(500) NOT NULL,
    SortOrder INT NOT NULL DEFAULT 0
);

IF OBJECT_ID('dbo.ProductBatches', 'U') IS NULL
CREATE TABLE dbo.ProductBatches (
    BatchId           INT IDENTITY(1,1) PRIMARY KEY,
    ProductId         INT NOT NULL REFERENCES dbo.Products(ProductId),
    BatchCode         VARCHAR(50) NOT NULL,
    ImportPrice       DECIMAL(18,0) NOT NULL CHECK (ImportPrice >= 0),
    QuantityImported  INT NOT NULL CHECK (QuantityImported > 0),
    QuantityRemaining INT NOT NULL CHECK (QuantityRemaining >= 0),
    ManufactureDate   DATE NULL,
    ExpiryDate        DATE NULL,
    ImportedAt        DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    ImportedBy        INT NULL REFERENCES dbo.Users(UserId),
    CONSTRAINT CK_Batch_Dates CHECK (ExpiryDate IS NULL OR ManufactureDate IS NULL OR ExpiryDate > ManufactureDate)
);


IF OBJECT_ID('dbo.FlashSales', 'U') IS NULL
CREATE TABLE dbo.FlashSales (
    FlashSaleId INT IDENTITY(1,1) PRIMARY KEY,
    Title       NVARCHAR(150) NOT NULL,
    StartTime   DATETIME2 NOT NULL,
    EndTime     DATETIME2 NOT NULL,
    IsActive    BIT NOT NULL DEFAULT 1,
    CreatedBy   INT NULL REFERENCES dbo.Users(UserId),
    CONSTRAINT CK_FlashSale_Time CHECK (EndTime > StartTime)
);

IF OBJECT_ID('dbo.FlashSaleItems', 'U') IS NULL
CREATE TABLE dbo.FlashSaleItems (
    FlashSaleItemId INT IDENTITY(1,1) PRIMARY KEY,
    FlashSaleId     INT NOT NULL REFERENCES dbo.FlashSales(FlashSaleId),
    ProductId       INT NOT NULL REFERENCES dbo.Products(ProductId),
    BatchId         INT NULL REFERENCES dbo.ProductBatches(BatchId),
    SalePrice       DECIMAL(18,0) NOT NULL CHECK (SalePrice >= 0),
    Quantity        INT NOT NULL CHECK (Quantity > 0),
    SoldQuantity    INT NOT NULL DEFAULT 0,
    CONSTRAINT UQ_FlashItem UNIQUE (FlashSaleId, ProductId),
    CONSTRAINT CK_FlashItem_Sold CHECK (SoldQuantity >= 0 AND SoldQuantity <= Quantity)
);

IF OBJECT_ID('dbo.Vouchers', 'U') IS NULL
CREATE TABLE dbo.Vouchers (
    VoucherId      INT IDENTITY(1,1) PRIMARY KEY,
    Code           VARCHAR(30) NOT NULL UNIQUE,
    Description    NVARCHAR(200) NULL,
    DiscountType   VARCHAR(10) NOT NULL CHECK (DiscountType IN ('PERCENT', 'FIXED')),
    DiscountValue  DECIMAL(18,0) NOT NULL CHECK (DiscountValue > 0),
    MaxDiscount    DECIMAL(18,0) NULL,
    MinOrderAmount DECIMAL(18,0) NOT NULL DEFAULT 0,
    UsageLimit     INT NULL,
    UsedCount      INT NOT NULL DEFAULT 0,
    StartDate      DATETIME2 NOT NULL,
    EndDate        DATETIME2 NOT NULL,
    IsActive       BIT NOT NULL DEFAULT 1,
    CreatedAt      DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT CK_Voucher_Date CHECK (EndDate > StartDate),
    CONSTRAINT CK_Voucher_Pct CHECK (DiscountType <> 'PERCENT' OR DiscountValue <= 100)
);

IF OBJECT_ID('dbo.Carts', 'U') IS NULL
CREATE TABLE dbo.Carts (
    CartId    INT IDENTITY(1,1) PRIMARY KEY,
    UserId    INT NULL REFERENCES dbo.Users(UserId),
    SessionId VARCHAR(100) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT CK_Cart_Owner CHECK (UserId IS NOT NULL OR SessionId IS NOT NULL)
);

IF OBJECT_ID('dbo.CartItems', 'U') IS NULL
CREATE TABLE dbo.CartItems (
    CartItemId INT IDENTITY(1,1) PRIMARY KEY,
    CartId     INT NOT NULL REFERENCES dbo.Carts(CartId),
    ProductId  INT NOT NULL REFERENCES dbo.Products(ProductId),
    Quantity   INT NOT NULL CHECK (Quantity > 0),
    AddedAt    DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT UQ_CartItem UNIQUE (CartId, ProductId)
);

IF OBJECT_ID('dbo.Orders', 'U') IS NULL
CREATE TABLE dbo.Orders (
    OrderId         INT IDENTITY(1,1) PRIMARY KEY,
    OrderCode       VARCHAR(20) NOT NULL UNIQUE,
    UserId          INT NULL REFERENCES dbo.Users(UserId),
    ReceiverName    NVARCHAR(100) NOT NULL,
    ReceiverPhone   VARCHAR(15) NOT NULL,
    ReceiverEmail   VARCHAR(150) NULL,
    ShippingAddress NVARCHAR(500) NOT NULL,
    Note            NVARCHAR(500) NULL,
    VoucherId       INT NULL REFERENCES dbo.Vouchers(VoucherId),
    Subtotal        DECIMAL(18,0) NOT NULL,
    ShippingFee     DECIMAL(18,0) NOT NULL DEFAULT 0,
    DiscountAmount  DECIMAL(18,0) NOT NULL DEFAULT 0,
    TotalAmount     DECIMAL(18,0) NOT NULL,
    PaymentMethod   VARCHAR(10) NOT NULL CHECK (PaymentMethod IN ('COD', 'VNPAY', 'MOMO', 'QR')),
    PaymentStatus   VARCHAR(10) NOT NULL DEFAULT 'Unpaid' CHECK (PaymentStatus IN ('Unpaid', 'Paid', 'Failed', 'Refunded')),
    OrderStatus     VARCHAR(10) NOT NULL DEFAULT 'Pending' CHECK (OrderStatus IN ('Pending', 'Picking', 'Shipping', 'Completed', 'Cancelled')),
    HandledBy       INT NULL REFERENCES dbo.Users(UserId),
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CompletedAt     DATETIME2 NULL,
    CONSTRAINT CK_Order_Total CHECK (TotalAmount = Subtotal + ShippingFee - DiscountAmount)
);

IF OBJECT_ID('dbo.OrderDetails', 'U') IS NULL
CREATE TABLE dbo.OrderDetails (
    OrderDetailId   INT IDENTITY(1,1) PRIMARY KEY,
    OrderId         INT NOT NULL REFERENCES dbo.Orders(OrderId),
    ProductId       INT NOT NULL REFERENCES dbo.Products(ProductId),
    ProductName     NVARCHAR(200) NOT NULL,
    Unit            NVARCHAR(30) NULL,
    UnitPrice       DECIMAL(18,0) NOT NULL,
    CostPrice       DECIMAL(18,0) NOT NULL DEFAULT 0,
    Quantity        INT NOT NULL CHECK (Quantity > 0),
    LineTotal       AS (UnitPrice * Quantity) PERSISTED,
    FlashSaleItemId INT NULL REFERENCES dbo.FlashSaleItems(FlashSaleItemId),
    BatchId         INT NULL REFERENCES dbo.ProductBatches(BatchId)
);

IF OBJECT_ID('dbo.OrderStatusHistory', 'U') IS NULL
CREATE TABLE dbo.OrderStatusHistory (
    HistoryId  INT IDENTITY(1,1) PRIMARY KEY,
    OrderId    INT NOT NULL REFERENCES dbo.Orders(OrderId),
    FromStatus VARCHAR(10) NULL,
    ToStatus   VARCHAR(10) NOT NULL,
    ChangedBy  INT NULL REFERENCES dbo.Users(UserId),
    Note       NVARCHAR(500) NULL,
    ChangedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.Payments', 'U') IS NULL
CREATE TABLE dbo.Payments (
    PaymentId       INT IDENTITY(1,1) PRIMARY KEY,
    OrderId         INT NOT NULL REFERENCES dbo.Orders(OrderId),
    Method          VARCHAR(10) NOT NULL CHECK (Method IN ('COD', 'VNPAY', 'MOMO', 'QR')),
    Amount          DECIMAL(18,0) NOT NULL,
    TransactionCode VARCHAR(100) NULL,
    Status          VARCHAR(10) NOT NULL DEFAULT 'Pending' CHECK (Status IN ('Pending', 'Success', 'Failed', 'Refunded')),
    GatewayResponse NVARCHAR(MAX) NULL,
    PaidAt          DATETIME2 NULL,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);


IF OBJECT_ID('dbo.Favorites', 'U') IS NULL
CREATE TABLE dbo.Favorites (
    UserId    INT NOT NULL REFERENCES dbo.Users(UserId),
    ProductId INT NOT NULL REFERENCES dbo.Products(ProductId),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    PRIMARY KEY (UserId, ProductId)
);

IF OBJECT_ID('dbo.RecentlyViewed', 'U') IS NULL
CREATE TABLE dbo.RecentlyViewed (
    UserId    INT NOT NULL REFERENCES dbo.Users(UserId),
    ProductId INT NOT NULL REFERENCES dbo.Products(ProductId),
    ViewedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    PRIMARY KEY (UserId, ProductId)
);

IF OBJECT_ID('dbo.LoyaltyTransactions', 'U') IS NULL
CREATE TABLE dbo.LoyaltyTransactions (
    TransactionId INT IDENTITY(1,1) PRIMARY KEY,
    UserId        INT NOT NULL REFERENCES dbo.Users(UserId),
    OrderId       INT NULL REFERENCES dbo.Orders(OrderId),
    Points        INT NOT NULL,
    Reason        NVARCHAR(200) NULL,
    CreatedAt     DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.News', 'U') IS NULL
CREATE TABLE dbo.News (
    NewsId       INT IDENTITY(1,1) PRIMARY KEY,
    Title        NVARCHAR(250) NOT NULL,
    Slug         VARCHAR(260) NOT NULL UNIQUE,
    Summary      NVARCHAR(500) NULL,
    Content      NVARCHAR(MAX) NOT NULL,
    ThumbnailUrl VARCHAR(500) NULL,
    IsPublished  BIT NOT NULL DEFAULT 1,
    AuthorId     INT NULL REFERENCES dbo.Users(UserId),
    PublishedAt  DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.Banners', 'U') IS NULL
CREATE TABLE dbo.Banners (
    BannerId  INT IDENTITY(1,1) PRIMARY KEY,
    Title     NVARCHAR(150) NULL,
    ImageUrl  VARCHAR(500) NOT NULL,
    LinkUrl   VARCHAR(500) NULL,
    SortOrder INT NOT NULL DEFAULT 0,
    IsActive  BIT NOT NULL DEFAULT 1,
    StartDate DATE NULL,
    EndDate   DATE NULL
);

IF OBJECT_ID('dbo.StaticPages', 'U') IS NULL
CREATE TABLE dbo.StaticPages (
    PageId    INT IDENTITY(1,1) PRIMARY KEY,
    Slug      VARCHAR(100) NOT NULL UNIQUE,
    Title     NVARCHAR(200) NOT NULL,
    Content   NVARCHAR(MAX) NOT NULL,
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.ContactMessages', 'U') IS NULL
CREATE TABLE dbo.ContactMessages (
    ContactId INT IDENTITY(1,1) PRIMARY KEY,
    FullName  NVARCHAR(100) NOT NULL,
    Email     VARCHAR(150) NOT NULL,
    Phone     VARCHAR(15) NULL,
    Subject   NVARCHAR(200) NULL,
    Message   NVARCHAR(MAX) NOT NULL,
    Status    VARCHAR(10) NOT NULL DEFAULT 'New' CHECK (Status IN ('New', 'Read', 'Replied')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);

IF OBJECT_ID('dbo.SystemSettings', 'U') IS NULL
CREATE TABLE dbo.SystemSettings (
    SettingKey   VARCHAR(50) PRIMARY KEY,
    SettingValue NVARCHAR(200) NOT NULL,
    Description  NVARCHAR(200) NULL
);
GO


CREATE OR ALTER VIEW dbo.vw_ActiveFlashSale AS
SELECT fs.FlashSaleId, fs.Title, fs.EndTime,
       fi.FlashSaleItemId, p.ProductId, p.ProductName, p.ThumbnailUrl,
       p.Price AS OriginalPrice, fi.SalePrice, fi.Quantity, fi.SoldQuantity,
       CAST(fi.SoldQuantity * 100.0 / fi.Quantity AS DECIMAL(5,1)) AS SoldPercent
FROM dbo.FlashSales fs
JOIN dbo.FlashSaleItems fi ON fi.FlashSaleId = fs.FlashSaleId
JOIN dbo.Products p        ON p.ProductId = fi.ProductId
WHERE fs.IsActive = 1
  AND SYSDATETIME() BETWEEN fs.StartTime AND fs.EndTime
  AND p.IsVisible = 1 AND p.IsDeleted = 0;
GO

CREATE OR ALTER VIEW dbo.vw_NearExpiryBatches AS
SELECT b.BatchId, b.ProductId, p.ProductName, b.BatchCode,
       b.QuantityRemaining, b.ExpiryDate,
       DATEDIFF(DAY, CAST(GETDATE() AS DATE), b.ExpiryDate) AS DaysLeft
FROM dbo.ProductBatches b
JOIN dbo.Products p ON p.ProductId = b.ProductId
WHERE b.QuantityRemaining > 0
  AND b.ExpiryDate IS NOT NULL
  AND b.ExpiryDate >= CAST(GETDATE() AS DATE)
  AND b.ExpiryDate <= DATEADD(DAY, 30, CAST(GETDATE() AS DATE));
GO

CREATE OR ALTER PROCEDURE dbo.sp_SearchProducts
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
        SELECT CategoryId FROM dbo.Categories WHERE CategoryId = @CategoryId
        UNION ALL
        SELECT c.CategoryId FROM dbo.Categories c JOIN CatTree t ON c.ParentId = t.CategoryId
    )
    SELECT TOP (@Top) p.ProductId, p.ProductName, p.Slug, p.Unit, p.Price,
           p.StockQuantity, p.ThumbnailUrl
    FROM dbo.Products p
    WHERE p.IsVisible = 1 AND p.IsDeleted = 0
      AND (@kw IS NULL OR @kw = '' OR p.NameSearch LIKE N'%' + @kw + N'%')
      AND (@CategoryId IS NULL OR p.CategoryId IN (SELECT CategoryId FROM CatTree))
      AND (@BrandId  IS NULL OR p.BrandId = @BrandId)
      AND (@MinPrice IS NULL OR p.Price >= @MinPrice)
      AND (@MaxPrice IS NULL OR p.Price <= @MaxPrice)
    ORDER BY CASE WHEN p.NameSearch LIKE @kw + N'%' THEN 0 ELSE 1 END, p.SoldCount DESC;
END
GO
