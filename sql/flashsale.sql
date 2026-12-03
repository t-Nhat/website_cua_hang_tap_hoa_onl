USE GroceryStore;
GO

-- Cập nhật thời gian Flash Sale đang có để luôn sẵn sàng kiểm thử giao diện
UPDATE dbo.FlashSales
SET StartTime = DATEADD(HOUR, -2, SYSDATETIME()),
    EndTime   = DATEADD(HOUR, 24, SYSDATETIME()),
    IsActive  = 1
WHERE FlashSaleId = 1;

-- Bổ sung ảnh minh họa cho các sản phẩm đang NULL ThumbnailUrl (không ghi đè nếu đã có)
UPDATE dbo.Products
SET ThumbnailUrl = CASE ProductId
    WHEN 1  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo-aan.png?v=1668670831913'
    WHEN 2  THEN 'https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653'
    WHEN 3  THEN 'https://bizweb.dktcdn.net/thumb/medium/100/468/279/products/mi-hao-hao-vi-tom-chua-cay-goi-75g-202110110919568290-jfif-1667463961664.jpg?v=1667525958653'
    WHEN 4  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/coca-cola-logo.jpg?v=1668669570807'
    WHEN 5  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo.png?v=1668498529110'
    WHEN 6  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/nestle-logo-png-2015-now-2.png?v=1668758925707'
    WHEN 7  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7ras8-m0l9rsty0rn1b9-1727935186073.jpg?v=1727935190377'
    WHEN 8  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/masan-va-dinh-huong-nganh-hang-tieu-dung-2.jpg?v=1668303884943'
    WHEN 9  THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/masan-va-dinh-huong-nganh-hang-tieu-dung-2.jpg?v=1668303884943'
    WHEN 10 THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lzrcc0vppvm578-1727936481482.jpg?v=1727936488937'
    WHEN 11 THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lz240emz8gwx83-1724566367182.jpg?v=1726906025793'
    WHEN 12 THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo.png?v=1668498529110'
    WHEN 13 THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/products/vn-11134207-7r98o-lxz95r09vheh35-1724566469384.jpg?v=1726905782583'
    WHEN 14 THEN 'https://bizweb.dktcdn.net/thumb/large/100/468/279/collections/logo-duong-bien-hoa-moi.png?v=1668305561690'
    ELSE ThumbnailUrl
END
WHERE ThumbnailUrl IS NULL;
GO
