# Hướng dẫn kiểm thử API - Shoes Web Backend

Dự án: ASP.NET Core Web API (.NET 9)  
Thư mục source: `Backend/Source/src`  
Ngôn ngữ mô tả: Tiếng Việt (các thuật toán kỹ thuật giữ tiếng Anh)

---

## 1. Thông tin chung

### 1.1 Cách chạy dự án

**dotnet CLI**:
```bash
cd Backend/Source/src
dotnet run
```

**Docker**:
```bash
docker build -t shoes-backend ./Source/src
docker run -p 5293:8080 shoes-backend
```

Hồ sơ khởi chạy trong `Properties/launchSettings.json`:
- `http`: `http://localhost:5293` (môi trường Development)
- `https`: `https://localhost:7053;http://localhost:5293` (môi trường Development)

### 1.2 Swagger UI

Swagger (Swashbuckle/OpenAPI) **đã được cấu hình** trong `Program.cs:38-66`.

**URL Swagger UI:**
- HTTP: `http://localhost:5293/swagger`
- HTTPS: `https://localhost:7053/swagger`

Swagger JSON: `http://localhost:5293/openapi/v1.json`

**Nút Authorize (Bearer token):** Đã được cấu hình (`SecuritySchemeType.Http`, `Scheme = "bearer"`, `BearerFormat = "JWT"` tại `Program.cs:42-50`).

> **Cách nhập token trong Swagger UI (QUAN TRỌNG):** Vì security scheme là `Http/bearer`, Swagger UI sẽ **tự động thêm tiền tố `Bearer `** trước giá trị bạn dán. Bạn chỉ cần dán **thuần túy raw token** (không kèm `Bearer `) vào ô Authorization, rồi nhấn **Authorize**. Nếu bạn tự gõ thêm `Bearer ` ở đầu, token sẽ bị gửi dưới dạng `Bearer Bearer <token>` và gây lỗi 401.

### 1.3 Xác thực (Authentication) và phân quyền (Authorization)

- Dự án sử dụng **ASP.NET Core Identity** + **JWT Bearer** (`Program.cs:68-96`).
- Token được sinh trong `AuthService.GenerateAccessToken` (`Services/Customer/AuthService.cs:99-125`), thời hạn **1 giờ**.
- Vai trò: `Admin`, `Customer`.

**Các controller yêu cầu Admin (role `Admin`):**
`AdminBaseController` (`Controllers/Admin/AdminBaseController.cs:11`) gán `[Authorize(Roles = "Admin")]`. Tất cả controller kế thừa nó (Brand, Category, Product, Order, Dashboard) đều yêu cầu role **Admin**.

**Phân loại endpoint khách hàng:**
- `POST /api/Auth/register`, `POST /api/Auth/login`, `GET /api/products`, và `GET /api/products/{id}` là **Public**.
- Tất cả endpoint của `C_CartController` và `C_OrderController` yêu cầu JWT hợp lệ. Backend lấy ID người dùng từ claim `NameIdentifier`; `userId` còn xuất hiện trong URL để tương thích client hiện tại nhưng phải khớp với JWT và không được dùng làm nguồn danh tính. ID không khớp trả về HTTP 403.
- Các truy vấn dịch vụ giới hạn cart/order theo ID lấy từ JWT. Người dùng chỉ có thể xem hoặc thay đổi dữ liệu của chính mình.

**Cấu hình JWT bắt buộc:**
- Cần cấu hình `Jwt:Key` (ít nhất 32 byte UTF-8), `Jwt:Issuer`, và `Jwt:Audience` qua môi trường triển khai hoặc secret store. Ứng dụng dừng khởi động nếu thiếu cấu hình hoặc khóa quá ngắn.
- Không lưu signing key thật trong source control hoặc file cấu hình được commit.

### 1.4 Định dạng phản hồi lỗi (ExceptionMiddleware)

`Middleware/ExceptionMiddleware.cs:34-39` trả về:

```json
{
  "success": false,
  "message": "Nội dung thông báo lỗi",
  "statusCode": 400
}
```

Các loại lỗi tùy chỉnh (`Middleware/FatherError.cs`):
- `ValidationError` → HTTP 400
- `NotFoundError` → HTTP 404
- `UnauthorizedError` → HTTP 401
- `ForbiddenError` → HTTP 403
- `ConflictError` → HTTP 409
- Lỗi không được bắt khác → HTTP 500

Định dạng phản hồi thành công (`Controllers/BaseController.cs:9-17`):

```json
{
  "success": true,
  "message": "Thành công",
  "data": { ... }
}
```

### 1.5 Tài khoản kiểm thử đã seed (DbSeeder)

`Data/DbSeeder.cs` chỉ chạy trong môi trường **Development** hoặc **Testing** khi `Database:SeedSampleData=true`. Nó tạo dữ liệu identity phục vụ QA và thêm đúng 4 sản phẩm mẫu khi bảng Products đang trống. Production không chạy seeder.

`context.Database.Migrate()` chạy ở mọi môi trường để áp dụng EF Core migrations. Production từ chối cấu hình reset hoặc seed và không gọi `EnsureDeleted()` hay seeder. Development và Testing vẫn hỗ trợ reset có opt-in: database bị xóa khi `Database:ResetOnStartup=true`. Khi reset được bật, ứng dụng cũng yêu cầu:
- `Database:SeedSampleData=true`.
- Development phải dùng host loopback (`localhost`, `127.0.0.1`, hoặc `::1`). Testing chỉ được dùng host từ xa khi `Database:AllowRemoteTesting=true`.
- Tên database phải có hậu tố `_dev` trong Development hoặc `_test` trong Testing.
- `Database:ResetTarget:Host`, `Database:ResetTarget:Port`, và `Database:ResetTarget:Name` khớp chính xác với host, port, và database đã cấu hình.
- Reset trên Testing host từ xa cần thêm `Database:ResetTarget:AllowRemote=true`; tùy chọn này chỉ được chấp nhận trong môi trường Testing.

Nếu cấu hình reset không an toàn hoặc không nhất quán, ứng dụng dừng trước khi gọi `EnsureDeleted()`. Reset trên Testing host từ xa sẽ xóa toàn bộ database đã cấu hình mỗi lần ứng dụng khởi động trong khi cờ reset còn bật. Sau một lần reset, hãy tắt `Database:ResetOnStartup`; để false trong các lần deploy Render thông thường.

Mỗi môi trường phải có connection string riêng, cung cấp qua environment variables hoặc secret store; không commit connection string có credentials:

| Environment | Environment variable | Ví dụ tên database |
|---|---|---|
| Development | `ConnectionStrings__Development` | `shoes_dev` |
| Testing | `ConnectionStrings__Testing` | `shoes_test` |
| Production | `ConnectionStrings__Production` | Tên database production |

Development và Testing có thể bật `Database__ResetOnStartup=true` khi chạy QA trên database disposable phù hợp. Với database Testing từ xa trên Render, đặt `Database__AllowRemoteTesting=true`. Để reset database Testing từ xa có chủ ý, đặt thêm `Database__ResetTarget__AllowRemote=true` cùng với `Database__ResetTarget__Host`, `Database__ResetTarget__Port`, và `Database__ResetTarget__Name` khớp chính xác với connection string; không dùng thông tin kết nối Production. Mặc định reset tắt. Nếu không bật reset, migrations và seeding Development/Testing không xóa dữ liệu hiện có.

**Tài khoản Admin (luôn được tạo):**
| Trường | Giá trị |
|--------|---------|
| Email | `admin@example.com` |
| Mật khẩu | `Admin@123` |
| Vai trò | `Admin` |
| FirstName | `Admin` |
| LastName | `User` |
| ID (Identity) | `1` (người dùng đầu tiên được tạo) |

**Sản phẩm mẫu (4 sản phẩm, chỉ tạo nếu bảng Products trống):**

| Tên sản phẩm | Thương hiệu | Danh mục | Màu | Giá | Giá sale | Kích thước (SL) |
|--------------|-------------|----------|-----|-----|----------|-----------------|
| Classic Leather Loafer | Atelier | Shoes | Black | 420 | 380 | 39(10), 40(15), 41(8) |
| Minimal Leather Sneaker | Atelier | Shoes | Ivory | 360 | null | 40(20), 41(12), 42(6) |
| Structured Chelsea Boot | Nova | Shoes | Brown | 590 | 540 | 41(9), 42(5) |
| Signature Leather Bag | Atelier | Bags | Black | 680 | null | OS(25) |

**ID thực tế sau khi DbSeeder chạy (theo thứ tự chèn vào DB):**

| Bảng | Tên | ID |
|------|-----|-----|
| Size | 38 | 1 |
| Size | 39 | 2 |
| Size | 40 | 3 |
| Size | 41 | 4 |
| Size | 42 | 5 |
| Size | OS | 6 |
| Brand | Atelier | 1 |
| Brand | Nova | 2 |
| Category | Shoes | 1 |
| Category | Bags | 2 |
| Category | Accessories | 3 |
| Product | Classic Leather Loafer | 1 |
| Product | Minimal Leather Sneaker | 2 |
| Product | Structured Chelsea Boot | 3 |
| Product | Signature Leather Bag | 4 |
| ProductVariant | LOAFER-39 | 1 |
| ProductVariant | LOAFER-40 | 2 |
| ProductVariant | LOAFER-41 | 3 |
| ProductVariant | SNEAKER-40 | 4 |
| ProductVariant | SNEAKER-41 | 5 |
| ProductVariant | SNEAKER-42 | 6 |
| ProductVariant | BOOT-41 | 7 |
| ProductVariant | BOOT-42 | 8 |
| ProductVariant | BAG-OS | 9 |
| ProductImage | 1 ảnh/sản phẩm | 1-4 |

> ID của Cart, CartItem, Order, OrderItem, Payment, Address được tạo động trong quá trình kiểm thử, không thể dự trước.

> ⚠️ Mật khẩu admin ở trên là dữ liệu kiểm thử, không phải bí mật thực tế.

### 1.6 Quy tắc đặt tên JSON

Dự án dùng `builder.Services.AddControllers()` **không** cấu hình `AddJsonOptions` tùy chỉnh (`Program.cs:18`).  
Do đó ASP.NET Core áp dụng mặc định: **camelCase** cho tên trường JSON.

Ví dụ: `FirstName` → `firstName`, `ProductVariantId` → `productVariantId`, `IsActive` → `isActive`, `SalePrice` → `salePrice`.

Tất cả ví dụ JSON trong tài liệu này đã được viết theo **camelCase**.

---

## 2. Kịch bản kiểm thử nhanh (POST / PUT / DELETE trong Swagger UI)

### POST
1. Nhấn **Try it out**.
2. Nếu có route param (ví dụ `{id}`), điền vào ô tương ứng.
3. Nếu có request body, dán JSON vào ô "request body".
4. Nếu là upload file (multipart/form-data), chọn file bằng file picker trong ô `file`, điền các trường text còn lại.
5. Nhấn **Execute**.

### PUT
1. Nhấn **Try it out**.
2. Điền route param (ví dụ `{id}`).
3. Dán JSON vào ô "request body" (đối với `[FromBody] int quantity` chỉ cần dán số nguyên thô, ví dụ `3`).
4. Nhấn **Execute**.

### DELETE
1. Nhấn **Try it out**.
2. Điền route param (ví dụ `{id}`).
3. Nhấn **Execute**.

---

## 3. Luồng kiểm thử khuyến nghị

### 3.1 Luồng kiểm thử cho Khách hàng (Customer)

Không gọi endpoint Admin. Đăng nhập và duyệt sản phẩm không cần token. Sau khi đăng nhập, nhấn **Authorize** với raw JWT trước khi gọi endpoint cart/order.

| Bước | Endpoint | Mục đích | Giá trị cần sao chép từ phản hồi trước |
|------|----------|----------|----------------------------------------|
| 1 | `POST /api/Auth/register` | Đăng ký khách hàng mới | - |
| 2 | `POST /api/Auth/login` | Đăng nhập, lấy JWT và `userId` | `token` và `id` (từ `data.token`, `data.id`); nhấn **Authorize** bằng raw token |
| 3 | `GET /api/products` | Xem danh sách sản phẩm | - |
| 4 | `GET /api/products/{id}` | Xem chi tiết sản phẩm, lấy `productVariantId` | `id` (từ bước 3), `productVariantId` (từ `data.variants[].id`) |
| 5 | `POST /api/cart/{userId}/add` | Thêm vào giỏ (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `productVariantId` (từ bước 4) |
| 6 | `GET /api/cart/{userId}` | Xem giỏ hàng, lấy `cartItemId` (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `cartItemId` (từ `data.items[].id`) |
| 7 | `PUT /api/cart/{userId}/items/{cartItemId}` | Cập nhật số lượng (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `cartItemId` |
| 8 | `POST /api/orders/{userId}` | Tạo đơn hàng/checkout (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id` |
| 9 | `GET /api/orders/user/{userId}` | Xem lịch sử đơn hàng cá nhân (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `orderId` từ `data[].id` |
| 10 | `GET /api/orders/{orderId}/user/{userId}` | Xem chi tiết đơn hàng (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `orderId` |
| 11 | `POST /api/orders/{orderId}/cancel/user/{userId}` | Hủy đơn hàng (JWT bắt buộc) | JWT từ bước 2; `userId` phải bằng `data.id`; `orderId` |

### 3.2 Luồng kiểm thử cho Admin (yêu cầu Authorize)

1. `POST /api/Auth/login` với `admin@example.com` / `Admin@123` → sao chép `data.token`.
2. Nhấn **Authorize** trong Swagger UI, dán **raw token** (không kèm `Bearer `), nhấn Authorize.
3. Gọi các endpoint Admin theo thứ tự: brands → categories → products → variants → images → orders.

---

## 4. Chi tiết API, nhóm theo tính năng

Mỗi endpoint sử dụng mẫu nhất quán:
- Feature, Auth, Swagger UI steps
- Route/Query params (bảng)
- Request body (bảng trường + ví dụ JSON)
- Success response (JSON hoàn chỉnh, các trường có kiểu dữ liệu, ID cần cho bước sau được đánh dấu)
- Error responses (mã trạng thái + điều kiện kích hoạt + thông báo chính xác từ mã nguồn)

Tất cả tên trường JSON viết theo **camelCase**. Các trường chứa ID cần sao chép cho bước tiếp theo được đánh dấu **🔑 ID cần coppy**.

---

### 4.1 Xác thực (Authentication)

#### POST /api/Auth/register
- **Feature:** Đăng ký tài khoản khách hàng mới
- **Auth:** Public (không cần token)
- **Swagger UI steps:** Nhấn "Try it out", dán JSON vào ô "request body", nhấn "Execute".

**Route/Query params:** Không có.

**Request body:**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| firstName | string | Có | StringLength 2-100 (từ `[Required]` + `[StringLength]`) | Họ |
| lastName | string | Có | StringLength 2-100 | Tên |
| email | string | Có | EmailAddress | Địa chỉ email |
| password | string | Có | StringLength tối thiểu 6 | Mật khẩu |
| confirmPassword | string | Có | Phải khớp với `password` (từ `[Compare("Password")]`) | Xác nhận mật khẩu |

**Ví dụ JSON:**
```json
{
  "firstName": "Nguyen Van",
  "lastName": "An",
  "email": "khachhang@example.com",
  "password": "MatKhau@123",
  "confirmPassword": "MatKhau@123"
}
```

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Đăng ký thành công",
  "data": {
    "message": "string",
    "email": "string"
  }
}
```

**Error responses:**
- 409 `Email đã tồn tại.` — nếu email đã được dùng (`AuthService.cs:39`).
- 400 `Họ và tên là bắt buộc.` — nếu FirstName/LastName trống (`AuthService.cs:33`).
- 400 Lỗi từ Identity (ví dụ mật khẩu quá yếu) — các mô tả từ `result.Errors` được nối bằng ` | ` (`AuthService.cs:54-55`).

---

#### POST /api/Auth/login
- **Feature:** Đăng nhập, nhận JWT token
- **Auth:** Public (không cần token)
- **Swagger UI steps:** Nhấn "Try it out", dán JSON, nhấn "Execute". Sao chép `data.token` và dán (thuần raw token) vào nút **Authorize** trên Swagger UI.

**Route/Query params:** Không có.

**Request body:**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| email | string | Có | EmailAddress | Địa chỉ email |
| password | string | Có | - | Mật khẩu |

**Ví dụ JSON:**
```json
{
  "email": "admin@example.com",
  "password": "Admin@123"
}
```

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Đăng nhập thành công",
  "data": {
    "id": 1,
    "userName": "admin@example.com",
    "email": "admin@example.com",
    "token": "eyJhbG...",
    "role": "Admin"
  }
}
```
**🔑 Giá trị cần dùng:** `data.token` là JWT gửi qua header `Authorization: Bearer <token>`. `data.id` chỉ dùng cho segment `userId` còn giữ trong URL; backend xác minh segment này khớp với JWT và lấy danh tính từ claim.

**Error responses:**
- 401 `Email hoặc mật khẩu không đúng.` — nếu email không tồn tại hoặc sai mật khẩu (`AuthService.cs:70,76`).
- 401 `Tài khoản đã bị khóa.` — nếu `IsActive = false` (`AuthService.cs:81`).

---

### 4.2 Khách hàng - Sản phẩm (C_ProductController)

#### GET /api/products
- **Feature:** Lấy danh sách sản phẩm công khai (lọc, tìm kiếm, phân trang, sắp xếp)
- **Auth:** Public (không cần token)
- **Swagger UI steps:** Nhấn "Try it out", điền query params muốn lọc, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| category | string | Không | Lọc theo tên danh mục (bỏ qua nếu "All") | - |
| sortBy | string | Không | `"Price: low to high"` hoặc `"Price: high to low"` | Sắp xếp mới nhất trước |
| q | string | Không | Từ khóa tìm kiếm trên tên, thương hiệu, danh mục | - |
| categoryId | int | Không | Lọc theo ID danh mục | - |
| brandId | int | Không | Lọc theo ID thương hiệu | - |
| page | int | Không | Trang hiện tại | 1 |
| pageSize | int | Không | Số sản phẩm mỗi trang | 12 |

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `ProductPublicDto`)
```json
{
  "success": true,
  "message": "Get Product Success",
  "data": [
    {
      "id": 1,
      "name": "Classic Leather Loafer",
      "slug": "classic-leather-loafer",
      "description": "A considered loafer defined by a clean silhouette...",
      "price": 420,
      "salePrice": 380,
      "brandName": "Atelier",
      "categoryName": "Shoes",
      "primaryImageUrl": "http://localhost:5293/images/products/...",
      "primaryImageAlt": "Classic Leather Loafer",
      "totalStock": 33,
      "isActive": true,
      "createdAt": "2026-08-10T12:25:38Z",
      "brand": "Atelier",
      "category": "Shoes",
      "priceDisplay": "$420",
      "color": "Black",
      "image": "http://localhost:5293/images/products/...",
      "sizes": ["39", "40", "41"],
      "gallery": ["http://localhost:5293/images/products/..."]
    }
  ]
}
```
**🔑 ID cần copy:** `data[].id` (productId), `data[].variants[].id` nếu có (nhưng ProductPublicDto không có variants; lấy variantId từ chi tiết sản phẩm ở endpoint dưới).

**Error responses:** Không có lỗi cụ thể từ service (trả về danh sách trắng nếu không có sản phẩm).

---

#### GET /api/products/{id}
- **Feature:** Lấy chi tiết một sản phẩm (bao gồm hình ảnh, biến thể, đánh giá)
- **Auth:** Public (không cần token)
- **Swagger UI steps:** Nhấn "Try it out", điền `id` vào ô "id", nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| id | int | Có | ID sản phẩm | - |

**Request body:** Không có.

**Success response:** HTTP 200 (`ProductDetailDto`)
```json
{
  "success": true,
  "message": "Get product success",
  "data": {
    "id": 1,
    "name": "Classic Leather Loafer",
    "slug": "classic-leather-loafer",
    "description": "A considered loafer defined by a clean silhouette...",
    "price": 420,
    "salePrice": 380,
    "brandName": "Atelier",
    "categoryName": "Shoes",
    "totalStock": 33,
    "isActive": true,
    "createdAt": "2026-08-10T12:25:38Z",
    "images": [
      {
        "id": 1,
        "imageUrl": "http://localhost:5293/images/products/...",
        "altText": "Classic Leather Loafer",
        "isPrimary": true,
        "createdAt": "2026-08-10T12:25:38Z"
      }
    ],
    "variants": [
      {
        "id": 1,
        "productId": 1,
        "sizeId": 2,
        "sizeName": "39",
        "sku": "LOAFER-39",
        "stockQuantity": 10,
        "price": 420,
        "salePrice": 380
      },
      {
        "id": 2,
        "productId": 1,
        "sizeId": 3,
        "sizeName": "40",
        "sku": "LOAFER-40",
        "stockQuantity": 15,
        "price": 420,
        "salePrice": 380
      },
      {
        "id": 3,
        "productId": 1,
        "sizeId": 4,
        "sizeName": "41",
        "sku": "LOAFER-41",
        "stockQuantity": 8,
        "price": 420,
        "salePrice": 380
      }
    ],
    "reviews": [],
    "averageRating": 0,
    "brand": "Atelier",
    "category": "Shoes",
    "priceDisplay": "$420",
    "color": "Black",
    "image": "http://localhost:5293/images/products/...",
    "sizes": ["39", "40", "41"],
    "gallery": ["http://localhost:5293/images/products/..."]
  }
}
```
**🔑 ID cần copy:** `data.id` (productId), `data.variants[].id` (productVariantId) → dùng cho `POST /api/cart/{userId}/add`.

**Error responses:**
- 404 `NotFound` — nếu sản phẩm không tìm thấy hoặc `IsActive = false` (`C_ProductController.cs:38`, `C_ProductService.cs:128`).

---

### 4.3 Khách hàng - Giỏ hàng (C_CartController)

Tất cả endpoint giỏ hàng yêu cầu JWT. Đăng nhập và nhấn **Authorize** trước khi gọi. Segment `{userId}` phải bằng `data.id` của tài khoản đã đăng nhập; backend dùng `NameIdentifier` trong JWT làm danh tính và từ chối ID không khớp bằng HTTP 403.

#### GET /api/cart/{userId}
- **Feature:** Xem giỏ hàng của người dùng
- **Auth:** Authenticated customer (JWT; chỉ giỏ hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, nhấn "Try it out", điền `userId` khớp với tài khoản đã đăng nhập, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT | - |

**Request body:** Không có.

**Success response:** HTTP 200 (`CartDto`)
```json
{
  "success": true,
  "message": "Lấy giỏ hàng thành công",
  "data": {
    "id": 1,
    "totalItems": 2,
    "totalPrice": 840,
    "items": [
      {
        "id": 1,
        "productVariantId": 1,
        "productName": "Classic Leather Loafer",
        "productImage": "http://localhost:5293/images/products/...",
        "sizeName": "39",
        "brand": "Atelier",
        "color": "Black",
        "unitPrice": 380,
        "quantity": 2,
        "totalPrice": 760
      }
    ]
  }
}
```
**🔑 ID cần copy:** `data.items[].id` (cartItemId) → dùng cho `PUT`/`DELETE` item. `data.items[].productVariantId` (productVariantId).

**Error responses:** Không có lỗi (trả về giỏ trống nếu chưa có) (`C_CartService.cs:27-36`).

---

#### POST /api/cart/{userId}/add
- **Feature:** Thêm sản phẩm vào giỏ hàng
- **Auth:** Authenticated customer (JWT; chỉ giỏ hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, nhấn "Try it out", điền `userId` khớp với tài khoản đã đăng nhập, dán JSON vào ô "request body", nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT | - |

**Request body:**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| productVariantId | int | Có | - | ID biến thể sản phẩm (lấy từ chi tiết sản phẩm) |
| quantity | int | Có | Phải lớn hơn 0 | Số lượng muốn mua |

**Ví dụ JSON:**
```json
{
  "productVariantId": 1,
  "quantity": 2
}
```

**Success response:** HTTP 201 (`CartDto`)
```json
{
  "success": true,
  "message": "Thêm sản phẩm vào giỏ hàng thành công",
  "data": {
    "id": 1,
    "totalItems": 2,
    "totalPrice": 760,
    "items": [
      {
        "id": 1,
        "productVariantId": 1,
        "productName": "Classic Leather Loafer",
        "productImage": null,
        "sizeName": "39",
        "brand": "Atelier",
        "color": "Black",
        "unitPrice": 380,
        "quantity": 2,
        "totalPrice": 760
      }
    ]
  }
}
```

**Error responses:**
- 400 `Số lượng phải lớn hơn 0` — nếu `quantity <= 0` (`C_CartService.cs:45`).
- 404 `Không tìm thấy biến thể sản phẩm` — nếu variant không tồn tại (`C_CartService.cs:56`).
- 400 `Số lượng vượt quá tồn kho hiện có` — nếu yêu cầu quá tồn kho (`C_CartService.cs:60,74`).

---

#### PUT /api/cart/{userId}/items/{cartItemId}
- **Feature:** Cập nhật số lượng một mặt hàng trong giỏ
- **Auth:** Authenticated customer (JWT; chỉ giỏ hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `userId` khớp với tài khoản đã đăng nhập và `cartItemId`, dán số nguyên thô (ví dụ `3`) vào request body, nhấn "Execute".

> ⚠️ Endpoint này nhận **số nguyên thô** trong request body (không phải đối tượng JSON), do tham số là `[FromBody] int quantity`.

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT | - |
| cartItemId | int | Có | ID dòng hàng trong giỏ (CartItemId) | - |

**Request body:** Số nguyên thô, ví dụ:
```
3
```

**Success response:** HTTP 200 (`CartDto`)
```json
{
  "success": true,
  "message": "Cập nhật giỏ hàng thành công",
  "data": {
    "id": 1,
    "totalItems": 3,
    "totalPrice": 1140,
    "items": [
      {
        "id": 1,
        "productVariantId": 1,
        "productName": "Classic Leather Loafer",
        "productImage": null,
        "sizeName": "39",
        "brand": "Atelier",
        "color": "Black",
        "unitPrice": 380,
        "quantity": 3,
        "totalPrice": 1140
      }
    ]
  }
}
```

**Error responses:**
- 404 `Không tìm thấy giỏ hàng` — nếu user chưa có giỏ (`C_CartService.cs:112`).
- 404 `Không tìm thấy sản phẩm trong giỏ hàng` — nếu cartItem không thuộc giỏ của user (`C_CartService.cs:120`).
- 400 `Số lượng vượt quá tồn kho hiện có` — nếu số lượng mới vượt quá tồn kho (`C_CartService.cs:129`).

> Lưu ý: nếu `quantity <= 0`, dòng hàng sẽ bị xóa (`C_CartService.cs:121-125`).

---

#### DELETE /api/cart/{userId}/items/{cartItemId}
- **Feature:** Xóa một mặt hàng khỏi giỏ hàng
- **Auth:** Authenticated customer (JWT; chỉ giỏ hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `userId` khớp với tài khoản đã đăng nhập và `cartItemId`, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |
| cartItemId | int | Có | ID dòng hàng trong giỏ |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa sản phẩm khỏi giỏ hàng thành công",
  "data": {}
}
```

**Error responses:**
- 404 `Không tìm thấy giỏ hàng` (`C_CartService.cs:150`).
- 404 `Không tìm thấy sản phẩm trong giỏ hàng` (`C_CartService.cs:157`).

---

#### DELETE /api/cart/{userId}/clear
- **Feature:** Xóa toàn bộ giỏ hàng
- **Auth:** Authenticated customer (JWT; chỉ giỏ hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `userId` khớp với tài khoản đã đăng nhập, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa toàn bộ giỏ hàng thành công",
  "data": {}
}
```

**Error responses:** Không có lỗi cụ thể (`C_CartService.cs:168-191` trả về thành công ngay cả khi giỏ trống).

---

### 4.4 Khách hàng - Đơn hàng / Thanh toán (C_OrderController)

Tất cả endpoint đơn hàng yêu cầu JWT. Backend dùng claim `NameIdentifier` làm chủ sở hữu; `userId` còn trong URL phải khớp với JWT, nếu không trả về HTTP 403. Checkout luôn lấy cart và địa chỉ của người dùng đã xác thực.

#### POST /api/orders/{userId}
- **Feature:** Tạo đơn hàng từ giỏ hàng (checkout)
- **Auth:** Authenticated customer (JWT; checkout cart của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `userId` khớp với tài khoản đã đăng nhập, dán JSON `CheckoutDto`, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |

**Request body (`CheckoutDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| addressId | int? | Không | - | ID địa chỉ đã lưu. Nếu null, hệ thống tạo địa chỉ mới từ các trường dưới |
| recipientName | string | Không | - | Tên người nhận |
| phoneNumber | string | Không | - | Số điện thoại |
| street | string | Không | - | Địa chỉ cụ thể |
| city | string | Không | - | Thành phố (bắt buộc nếu tạo địa chỉ mới) |
| state | string | Không | - | Tiểu bang/quận |
| postalCode | string | Không | - | Mã bưu chính |
| country | string | Không | - | Quốc gia (bắt buộc nếu tạo địa chỉ mới) |
| paymentMethod | string | Không | Mặc định `"COD"` | Phương thức thanh toán |
| firstName | string | Không | - | Họ (gộp vào recipientName nếu không có recipientName) |
| lastName | string | Không | - | Tên (gộp vào recipientName nếu không có recipientName) |
| email | string | Không | - | Email (chỉ thu thập, không lưu vào Address) |
| address | string | Không | - | Địa chỉ đơn giản (map sang `street`) |
| payment | string | Không | - | Phương thức từ frontend (`"card"`, `"paypal"`...), ưu tiên cao hơn `paymentMethod` |

**Ví dụ JSON (tạo địa chỉ mới, thanh toán COD):**
```json
{
  "recipientName": "Nguyen Van An",
  "phoneNumber": "0901234567",
  "street": "123 Nguyen Hue",
  "city": "Ho Chi Minh",
  "state": "Quan 1",
  "postalCode": "700000",
  "country": "Viet Nam",
  "paymentMethod": "COD"
}
```

**Success response:** HTTP 201 (`OrderDto`)
```json
{
  "success": true,
  "message": "Tạo đơn hàng thành công",
  "data": {
    "id": 1,
    "orderNumber": "ORD-20260810122538-123",
    "status": "Pending",
    "paymentStatus": "Pending",
    "subtotal": 760,
    "shippingFee": 30000,
    "totalAmount": 30760,
    "createdAt": "2026-08-10T12:25:38Z",
    "address": {
      "recipientName": "Nguyen Van An",
      "phoneNumber": "0901234567",
      "street": "123 Nguyen Hue",
      "city": "Ho Chi Minh",
      "state": "Quan 1",
      "postalCode": "700000",
      "country": "Viet Nam",
      "email": null
    },
    "items": [
      {
        "productId": 1,
        "productVariantId": 1,
        "productName": "Classic Leather Loafer",
        "sizeName": "39",
        "color": "Black",
        "imageUrl": "/images/products/...",
        "quantity": 2,
        "unitPrice": 380,
        "totalPrice": 760
      }
    ]
  }
}
```
**🔑 ID cần copy:** `data.id` (orderId) → dùng cho `GET /api/orders/{orderId}/user/{userId}` và `POST /api/orders/{orderId}/cancel/user/{userId}`.

**Error responses:**
- 400 `Giỏ hàng của bạn đang trống` — nếu giỏ trống hoặc không có sản phẩm (`C_OrderService.cs:46`).
- 404 `Không tìm thấy địa chỉ giao hàng` — nếu AddressId không tồn tại hoặc không thuộc user (`C_OrderService.cs:60`).
- 400 `Vui lòng nhập tên người nhận` / `Vui lòng nhập địa chỉ cụ thể` / `Vui lòng nhập thành phố` / `Vui lòng nhập quốc gia` — nếu tạo địa chỉ mới thiếu thông tin (`C_OrderService.cs:303-309`).
- 400 `Sản phẩm "..." không đủ hàng. Con {n} trong kho.` — nếu tồn kho không đủ (`C_OrderService.cs:126`).

> Phí giao hàng cố định là `30000` (`C_OrderService.cs:18`). Mã đơn hàng có dạng `ORD-yyyyMMddHHmmss-xxx` (`C_OrderService.cs:319`).

---

#### GET /api/orders/{orderId}/user/{userId}
- **Feature:** Xem chi tiết một đơn hàng (chỉ đơn hàng của chính user đó)
- **Auth:** Authenticated customer (JWT; chỉ đơn hàng của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `orderId` và `userId` khớp với tài khoản đã đăng nhập, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| orderId | int | Có | ID đơn hàng |
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |

**Request body:** Không có.

**Success response:** HTTP 200 (`OrderDto`)
```json
{
  "success": true,
  "message": "Lấy chi tiết đơn hàng thành công",
  "data": {
    "id": 1,
    "orderNumber": "ORD-20260810122538-123",
    "status": "Pending",
    "paymentStatus": "Pending",
    "subtotal": 760,
    "shippingFee": 30000,
    "totalAmount": 30760,
    "createdAt": "2026-08-10T12:25:38Z",
    "address": {
      "recipientName": "Nguyen Van An",
      "phoneNumber": "0901234567",
      "street": "123 Nguyen Hue",
      "city": "Ho Chi Minh",
      "state": "Quan 1",
      "postalCode": "700000",
      "country": "Viet Nam",
      "email": null
    },
    "items": [
      {
        "productId": 1,
        "productVariantId": 1,
        "productName": "Classic Leather Loafer",
        "sizeName": "39",
        "color": "Black",
        "imageUrl": "/images/products/...",
        "quantity": 2,
        "unitPrice": 380,
        "totalPrice": 760
      }
    ]
  }
}
```

**Error responses:**
- 404 `Không tìm thấy đơn hàng` — nếu đơn không tồn tại hoặc không thuộc user (`C_OrderService.cs:212`).

---

#### GET /api/orders/user/{userId}
- **Feature:** Lấy danh sách đơn hàng của một người dùng
- **Auth:** Authenticated customer (JWT; chỉ lịch sử của chính mình)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `userId` khớp với tài khoản đã đăng nhập, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `OrderDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách đơn hàng thành công",
  "data": [
    {
      "id": 1,
      "orderNumber": "ORD-20260810122538-123",
      "status": "Pending",
      "paymentStatus": "Pending",
      "subtotal": 760,
      "shippingFee": 30000,
      "totalAmount": 30760,
      "createdAt": "2026-08-10T12:25:38Z",
      "address": { ... },
      "items": [ ... ]
    }
  ]
}
```

**Error responses:** Không có lỗi cụ thể (trả về danh sách trắng nếu user chưa có đơn hàng).

---

#### POST /api/orders/{orderId}/cancel/user/{userId}
- **Feature:** Hủy đơn hàng (hoàn lại tồn kho)
- **Auth:** Authenticated customer (JWT; chỉ hủy đơn hàng của chính mình nếu trạng thái cho phép)
- **Swagger UI steps:** Authorize bằng raw JWT, điền `orderId` và `userId` khớp với tài khoản đã đăng nhập, nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| orderId | int | Có | ID đơn hàng cần hủy |
| userId | int | Có | ID tài khoản đã đăng nhập; phải khớp với JWT |

**Request body:** Không có.

**Success response:** HTTP 200 (`OrderDto`)
```json
{
  "success": true,
  "message": "Hủy đơn hàng thành công",
  "data": {
    "id": 1,
    "orderNumber": "ORD-20260810122538-123",
    "status": "Cancelled",
    "paymentStatus": "Refunded",
    "subtotal": 760,
    "shippingFee": 30000,
    "totalAmount": 30760,
    "createdAt": "2026-08-10T12:25:38Z",
    "address": { ... },
    "items": [ ... ]
  }
}
```

**Error responses:**
- 404 `Không tìm thấy đơn hàng` — nếu đơn không tồn tại hoặc không thuộc user (`C_OrderService.cs:254`).
- 400 `Đơn hàng này không thể hủy do đã giao hoặc đã kết thúc` — nếu Status là `Shipped`, `Completed`, hoặc `Cancelled` (`C_OrderService.cs:258`).

---

### 4.5 Admin - Dashboard (AdminDashboardController)

#### GET /api/admin/dashboard/stats
- **Feature:** Lấy thống kê tổng quan cho trang quản trị
- **Auth:** Admin only (role `Admin`, qua `AdminBaseController`)
- **Swagger UI steps:** Nhấn **Authorize** với token Admin, rồi nhấn "Try it out" và "Execute". Không có tham số.

**Route/Query params:** Không có.

**Request body:** Không có.

**Success response:** HTTP 200 (`DashboardStatsDto`)
```json
{
  "success": true,
  "message": "Lấy thống kê dashboard thành công",
  "data": {
    "totalOrders": 0,
    "totalProducts": 4,
    "totalUsers": 1,
    "totalRevenue": 0,
    "pendingOrders": 0,
    "recentOrders": []
  }
}
```
Tất cả trường trong `DashboardStatsDto`:
| Trường | Kiểu | Mô tả |
|--------|------|-------|
| totalOrders | int | Tổng số đơn hàng |
| totalProducts | int | Tổng số sản phẩm |
| totalUsers | int | Tổng số người dùng |
| totalRevenue | decimal | Tổng doanh thu (từ Payment có Status = "Paid") |
| pendingOrders | int | Số đơn hàng có Status = "Pending" |
| recentOrders | list | 5 đơn hàng gần nhất (`RecentOrderDto`) |

`RecentOrderDto` fields: `id` (int), `orderNumber` (string), `customerName` (string), `totalAmount` (decimal), `status` (string), `createdAt` (DateTime).

**Error responses:** Không có lỗi cụ thể từ service.

---

### 4.6 Admin - Thương hiệu (AdminBrandController)

#### GET /api/admin/brands
- **Feature:** Lấy danh sách tất cả thương hiệu
- **Auth:** Admin only
- **Swagger UI steps:** Authorize (Admin), "Try it out", "Execute".

**Route/Query params:** Không có.

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `BrandDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách thương hiệu thành công",
  "data": [
    {
      "id": 1,
      "name": "Atelier",
      "description": null,
      "logoUrl": null,
      "createdAt": "2026-08-10T12:25:38Z"
    },
    {
      "id": 2,
      "name": "Nova",
      "description": null,
      "logoUrl": null,
      "createdAt": "2026-08-10T12:25:38Z"
    }
  ]
}
```
`BrandDto` fields: `id` (int), `name` (string), `description` (string?), `logoUrl` (string?), `createdAt` (DateTime).

**🔑 ID cần copy:** `data[].id` (brandId) → dùng cho `POST /api/admin/products`.

**Error responses:** Không có lỗi cụ thể.

---

#### GET /api/admin/brands/{id}
- **Feature:** Lấy chi tiết thương hiệu theo ID
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID thương hiệu |

**Request body:** Không có.

**Success response:** HTTP 200 (`BrandDto`)
```json
{
  "success": true,
  "message": "Lấy thương hiệu thành công",
  "data": {
    "id": 1,
    "name": "Atelier",
    "description": null,
    "logoUrl": null,
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy thương hiệu` (`AdminBrandController.cs:32`).

---

#### POST /api/admin/brands
- **Feature:** Tạo thương hiệu mới
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", dán JSON, "Execute".

**Route/Query params:** Không có.

**Request body (`CreateBrandDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| name | string | Có | Service ném `ValidationError("Tên thương hiệu là bắt buộc.")` nếu trống (`BrandService.cs:55`) | Tên thương hiệu |
| description | string | Không | - | Mô tả |
| logoUrl | string | Không | - | URL logo |

**Ví dụ JSON:**
```json
{
  "name": "Nike",
  "description": "Thương hiệu giày thể thao nổi tiếng",
  "logoUrl": "https://example.com/logo.png"
}
```

**Success response:** HTTP 201 (`BrandDto`)
```json
{
  "success": true,
  "message": "Tạo thương hiệu thành công",
  "data": {
    "id": 3,
    "name": "Nike",
    "description": "Thương hiệu giày thể thao nổi tiếng",
    "logoUrl": "https://example.com/logo.png",
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 400 `Tên thương hiệu là bắt buộc.` (`BrandService.cs:55`).

---

#### PUT /api/admin/brands/{id}
- **Feature:** Cập nhật thương hiệu
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id` (route), dán JSON `BrandDto`, "Execute".

> **ID trong body vs URL:** URL `id` là thẩm quyền. Controller tìm thương hiệu theo URL `id`, sau đó gán `dto.Id = brand.Id` (`BrandService.cs:92`). Trường `id` trong body nếu có sẽ bị ghi đè, không cần khớp với URL.

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID thương hiệu |

**Request body (`BrandDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| id | int | Có (trong DTO) | Bị ghi đè bằng URL `id` | ID thương hiệu |
| name | string | Có | Service ném `ValidationError("Tên thương hiệu là bắt buộc.")` nếu trống (`BrandService.cs:84`) | Tên thương hiệu |
| description | string | Không | - | Mô tả |
| logoUrl | string | Không | - | URL logo |
| createdAt | datetime | Không | - | Ngày tạo |

**Ví dụ JSON:**
```json
{
  "id": 1,
  "name": "Atelier Updated",
  "description": "Mô tả mới cho Atelier",
  "logoUrl": "https://example.com/atelier.png",
  "createdAt": "2026-08-10T12:25:38Z"
}
```

**Success response:** HTTP 200 (`BrandDto`)
```json
{
  "success": true,
  "message": "Cập nhật thương hiệu thành công",
  "data": {
    "id": 1,
    "name": "Atelier Updated",
    "description": "Mô tả mới cho Atelier",
    "logoUrl": "https://example.com/atelier.png",
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy thương hiệu` (`AdminBrandController.cs:51`).
- 400 `Tên thương hiệu là bắt buộc.` (`BrandService.cs:84`).

---

#### DELETE /api/admin/brands/{id}
- **Feature:** Xóa thương hiệu
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID thương hiệu |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa thương hiệu thành công",
  "data": "Xóa thương hiệu thành công"
}
```

**Error responses:**
- 404 `Không tìm thấy thương hiệu` (`AdminBrandController.cs:63`).
- 400 `Không thể xóa thương hiệu vì vẫn còn sản phẩm đang thuộc về thương hiệu này.` (`BrandService.cs:105`).

---

### 4.7 Admin - Danh mục (AdminCategoryController)

#### GET /api/admin/categories
- **Feature:** Lấy danh sách tất cả danh mục
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", "Execute".

**Route/Query params:** Không có.

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `CategoryDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách danh mục thành công",
  "data": [
    {
      "id": 1,
      "name": "Shoes",
      "slug": "shoes",
      "description": null,
      "createdAt": "2026-08-10T12:25:38Z"
    },
    {
      "id": 2,
      "name": "Bags",
      "slug": "bags",
      "description": null,
      "createdAt": "2026-08-10T12:25:38Z"
    },
    {
      "id": 3,
      "name": "Accessories",
      "slug": "accessories",
      "description": null,
      "createdAt": "2026-08-10T12:25:38Z"
    }
  ]
}
```
`CategoryDto` fields: `id` (int), `name` (string), `slug` (string), `description` (string?), `createdAt` (DateTime).

**🔑 ID cần copy:** `data[].id` (categoryId) → dùng cho `POST /api/admin/products`.

**Error responses:** Không có lỗi cụ thể.

---

#### GET /api/admin/categories/{id}
- **Feature:** Lấy chi tiết danh mục theo ID
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID danh mục |

**Request body:** Không có.

**Success response:** HTTP 200 (`CategoryDto`)
```json
{
  "success": true,
  "message": "Lấy danh mục thành công",
  "data": {
    "id": 1,
    "name": "Shoes",
    "slug": "shoes",
    "description": null,
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy danh mục` (`AdminCategoryController.cs:31`).

---

#### POST /api/admin/categories
- **Feature:** Tạo danh mục mới
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", dán JSON, "Execute".

**Route/Query params:** Không có.

**Request body (`CreateCategoryDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| name | string | Có | Service ném `ValidationError("Tên danh mục là bắt buộc.")` nếu trống (`CategoryService.cs:55`) | Tên danh mục |
| slug | string | Không | Nếu trống, hệ thống sinh từ `name.ToLower().Replace(" ", "-")` (`CategoryService.cs:60`) | Slug danh mục |
| description | string | Không | - | Mô tả |

**Ví dụ JSON:**
```json
{
  "name": "Giay the thao",
  "slug": "giay-the-thao",
  "description": "Danh mục giày thể thao"
}
```

**Success response:** HTTP 201 (`CategoryDto`)
```json
{
  "success": true,
  "message": "Tạo danh mục thành công",
  "data": {
    "id": 4,
    "name": "Giay the thao",
    "slug": "giay-the-thao",
    "description": "Danh mục giày thể thao",
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 400 `Tên danh mục là bắt buộc.` (`CategoryService.cs:55`).

---

#### PUT /api/admin/categories/{id}
- **Feature:** Cập nhật danh mục
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id` (route), dán JSON `CategoryDto`, "Execute".

> **ID trong body vs URL:** URL `id` là thẩm quyền. Controller tìm danh mục theo URL `id`, sau đó gán `dto.Id = category.Id` (`CategoryService.cs:92`). Trường `id` trong body sẽ bị ghi đè, không cần khớp với URL.

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID danh mục |

**Request body (`CategoryDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| id | int | Có (trong DTO) | Bị ghi đè bằng URL `id` | ID danh mục |
| name | string | Có | Service ném `ValidationError("Tên danh mục là bắt buộc.")` nếu trống (`CategoryService.cs:84`) | Tên danh mục |
| slug | string | Không | - | Slug danh mục |
| description | string | Không | - | Mô tả |
| createdAt | datetime | Không | - | Ngày tạo |

**Ví dụ JSON:**
```json
{
  "id": 1,
  "name": "Giay the thao Cap nhat",
  "slug": "giay-the-thao",
  "description": "Mô tả mới",
  "createdAt": "2026-08-10T12:25:38Z"
}
```

**Success response:** HTTP 200 (`CategoryDto`)
```json
{
  "success": true,
  "message": "Cập nhật danh mục thành công",
  "data": {
    "id": 1,
    "name": "Giay the thao Cap nhat",
    "slug": "giay-the-thao",
    "description": "Mô tả mới",
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy danh mục` (`AdminCategoryController.cs:49`).
- 400 `Tên danh mục là bắt buộc.` (`CategoryService.cs:84`).

---

#### DELETE /api/admin/categories/{id}
- **Feature:** Xóa danh mục
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID danh mục |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa danh mục thành công",
  "data": "Xóa danh mục thành công"
}
```

**Error responses:**
- 404 `Không tìm thấy danh mục` (`AdminCategoryController.cs:62`).
- 400 `Không thể xóa danh mục vì vẫn còn sản phẩm đang thuộc về danh mục này.` (`CategoryService.cs:105`).

---

### 4.8 Admin - Sản phẩm (AdminProductController)

#### GET /api/admin/products
- **Feature:** Lấy danh sách tất cả sản phẩm (dành cho admin)
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", "Execute".

**Route/Query params:** Không có.

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `ProductDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách sản phẩm thành công",
  "data": [
    {
      "id": 1,
      "name": "Classic Leather Loafer",
      "slug": "classic-leather-loafer",
      "description": "A considered loafer defined by a clean silhouette...",
      "price": 420,
      "salePrice": 380,
      "color": "Black",
      "isActive": true,
      "brandId": 1,
      "categoryId": 1,
      "createdAt": "2026-08-10T12:25:38Z",
      "primaryImageUrl": "http://localhost:5293/images/products/..."
    }
  ]
}
```
`ProductDto` fields: `id` (int), `name` (string), `slug` (string), `description` (string?), `price` (decimal), `salePrice` (decimal?), `color` (string?), `isActive` (bool), `brandId` (int), `categoryId` (int), `createdAt` (DateTime), `primaryImageUrl` (string?).

**🔑 ID cần copy:** `data[].id` (productId), `data[].brandId`, `data[].categoryId`.

**Error responses:** Không có lỗi cụ thể.

---

#### GET /api/admin/products/{id}
- **Feature:** Lấy chi tiết sản phẩm theo ID
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID sản phẩm |

**Request body:** Không có.

**Success response:** HTTP 200 (`ProductDto`)
```json
{
  "success": true,
  "message": "Lấy sản phẩm thành công",
  "data": {
    "id": 1,
    "name": "Classic Leather Loafer",
    "slug": "classic-leather-loafer",
    "description": "A considered loafer defined by a clean silhouette...",
    "price": 420,
    "salePrice": 380,
    "color": "Black",
    "isActive": true,
    "brandId": 1,
    "categoryId": 1,
    "createdAt": "2026-08-10T12:25:38Z",
    "primaryImageUrl": "http://localhost:5293/images/products/..."
  }
}
```

**Error responses:**
- 404 `Không tìm thấy sản phẩm` (`AdminProductController.cs:34`).

---

#### POST /api/admin/products
- **Feature:** Tạo sản phẩm mới
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", dán JSON, "Execute".

**Route/Query params:** Không có.

**Request body (`CreateProductDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| name | string | Có | Service ném `ValidationError("Tên sản phẩm là bắt buộc.")` nếu trống (`ProductService.cs:107`) | Tên sản phẩm |
| slug | string | Không | Nếu trống, sinh từ `name.ToLower().Replace(" ", "-")` (`ProductService.cs:115`) | Slug sản phẩm |
| description | string | Không | - | Mô tả |
| price | decimal | Có | Service ném `ValidationError("Giá sản phẩm không hợp lệ.")` nếu `< 0` (`ProductService.cs:110`) | Giá sản phẩm |
| salePrice | decimal? | Không | - | Giá khuyến mãi |
| color | string | Không | - | Màu sắc |
| brandId | int | Có | - | ID thương hiệu (lấy từ `GET /api/admin/brands`) |
| categoryId | int | Có | - | ID danh mục (lấy từ `GET /api/admin/categories`) |

**Ví dụ JSON:**
```json
{
  "name": "Classic Leather Loafer",
  "slug": "classic-leather-loafer",
  "description": "A considered loafer defined by a clean silhouette.",
  "price": 420,
  "salePrice": 380,
  "color": "Black",
  "brandId": 1,
  "categoryId": 1
}
```

**Success response:** HTTP 201 (`ProductDto`)
```json
{
  "success": true,
  "message": "Tạo sản phẩm thành công",
  "data": {
    "id": 5,
    "name": "Classic Leather Loafer",
    "description": "A considered loafer defined by a clean silhouette.",
    "price": 420,
    "salePrice": 380,
    "color": "Black",
    "brandId": 1,
    "categoryId": 1,
    "isActive": true,
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 400 `Tên sản phẩm là bắt buộc.` (`ProductService.cs:107`).
- 400 `Giá sản phẩm không hợp lệ.` — nếu `price < 0` (`ProductService.cs:110`).

---

#### PUT /api/admin/products/{id}
- **Feature:** Cập nhật sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id` (route), dán JSON `ProductDto`, "Execute".

> **ID trong body vs URL:** URL `id` là thẩm quyền. Controller tìm sản phẩm theo URL `id`, sau đó gán `dto.Id = product.Id` (`ProductService.cs:167`). Trường `id` trong body sẽ bị ghi đè, không cần khớp với URL.

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID sản phẩm |

**Request body (`ProductDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| id | int | Có (trong DTO) | Bị ghi đè bằng URL `id` | ID sản phẩm |
| name | string | Có | Service ném `ValidationError("Tên sản phẩm là bắt buộc.")` nếu trống (`ProductService.cs:150`) | Tên sản phẩm |
| slug | string | Không | - | Slug sản phẩm |
| description | string | Không | - | Mô tả |
| price | decimal | Có | Service ném `ValidationError("Giá sản phẩm không hợp lệ.")` nếu `< 0` (`ProductService.cs:153`) | Giá sản phẩm |
| salePrice | decimal? | Không | - | Giá khuyến mãi |
| color | string | Không | - | Màu sắc |
| isActive | bool | Không | - | Có kích hoạt hay không |
| brandId | int | Có | - | ID thương hiệu |
| categoryId | int | Có | - | ID danh mục |
| createdAt | datetime | Không | - | Ngày tạo |
| primaryImageUrl | string? | Không | - | URL ảnh chính |

**Ví dụ JSON:**
```json
{
  "id": 1,
  "name": "Classic Leather Loafer Updated",
  "slug": "classic-leather-loafer",
  "description": "Mô tả mới",
  "price": 450,
  "salePrice": 400,
  "color": "Brown",
  "isActive": true,
  "brandId": 1,
  "categoryId": 1,
  "createdAt": "2026-08-10T12:25:38Z",
  "primaryImageUrl": null
}
```

**Success response:** HTTP 200 (`ProductDto`)
```json
{
  "success": true,
  "message": "Cập nhật sản phẩm thành công",
  "data": {
    "id": 1,
    "name": "Classic Leather Loafer Updated",
    "slug": "classic-leather-loafer",
    "description": "Mô tả mới",
    "price": 450,
    "salePrice": 400,
    "color": "Brown",
    "isActive": true,
    "brandId": 1,
    "categoryId": 1,
    "createdAt": "2026-08-10T12:25:38Z",
    "primaryImageUrl": null
  }
}
```

**Error responses:**
- 404 `Không tìm thấy sản phẩm` (`AdminProductController.cs:53`).
- 400 `Tên sản phẩm là bắt buộc.` (`ProductService.cs:150`).
- 400 `Giá sản phẩm không hợp lệ.` (`ProductService.cs:153`).

---

#### DELETE /api/admin/products/{id}
- **Feature:** Xóa sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID sản phẩm |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa sản phẩm thành công",
  "data": "Xóa sản phẩm thành công"
}
```

**Error responses:**
- 404 `Không tìm thấy sản phẩm` (`AdminProductController.cs:65`).

---

#### GET /api/admin/products/{productId}/variants
- **Feature:** Lấy danh sách biến thể của sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `productId`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| productId | int | Có | ID sản phẩm |

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `ProductVariantDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách biến thể thành công",
  "data": [
    {
      "id": 1,
      "productId": 1,
      "sizeId": 2,
      "sizeName": "39",
      "sku": "LOAFER-39",
      "stockQuantity": 10,
      "price": 420,
      "salePrice": 380
    },
    {
      "id": 2,
      "productId": 1,
      "sizeId": 3,
      "sizeName": "40",
      "sku": "LOAFER-40",
      "stockQuantity": 15,
      "price": 420,
      "salePrice": 380
    },
    {
      "id": 3,
      "productId": 1,
      "sizeId": 4,
      "sizeName": "41",
      "sku": "LOAFER-41",
      "stockQuantity": 8,
      "price": 420,
      "salePrice": 380
    }
  ]
}
```
`ProductVariantDto` fields: `id` (int), `productId` (int), `sizeId` (int), `sizeName` (string), `sku` (string), `stockQuantity` (int), `price` (decimal), `salePrice` (decimal?).

**🔑 ID cần copy:** `data[].id` (variantId), `data[].sizeId` → dùng cho variant CRUD.

**Error responses:** Không có lỗi cụ thể (trả về danh sách trắng nếu không có variant).

---

#### POST /api/admin/products/{productId}/variants
- **Feature:** Tạo biến thể mới cho sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `productId` (route), dán JSON, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| productId | int | Có | ID sản phẩm |

**Request body (`CreateProductVariantDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| sizeId | int | Có | - | ID kích thước (lấy từ `GET /api/admin/products/sizes`) |
| sku | string | Có | - | Mã SKU |
| stockQuantity | int | Có | - | Số lượng tồn kho |
| price | decimal | Có | - | Giá |
| salePrice | decimal? | Không | - | Giá khuyến mãi |

**Ví dụ JSON:**
```json
{
  "sizeId": 2,
  "sku": "LOAFER-39",
  "stockQuantity": 10,
  "price": 420,
  "salePrice": 380
}
```

**Success response:** HTTP 201 (`ProductVariantDto`)
```json
{
  "success": true,
  "message": "Tạo biến thể thành công",
  "data": {
    "id": 10,
    "productId": 1,
    "sizeId": 2,
    "sizeName": "39",
    "sku": "LOAFER-39",
    "stockQuantity": 10,
    "price": 420,
    "salePrice": 380
  }
}
```

**Error responses:**
- 404 `Không tìm thấy sản phẩm.` (`ProductService.cs:225`).

---

#### PUT /api/admin/products/variants/{variantId}
- **Feature:** Cập nhật biến thể sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `variantId` (route), dán JSON, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| variantId | int | Có | ID biến thể |

**Request body (`UpdateProductVariantDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| sizeId | int | Có | - | ID kích thước |
| sku | string | Có | - | Mã SKU |
| stockQuantity | int | Có | - | Số lượng tồn kho |
| price | decimal | Có | - | Giá |
| salePrice | decimal? | Không | - | Giá khuyến mãi |

**Ví dụ JSON:**
```json
{
  "sizeId": 2,
  "sku": "LOAFER-39-UPDATED",
  "stockQuantity": 15,
  "price": 430,
  "salePrice": 390
}
```

**Success response:** HTTP 200 (`ProductVariantDto`)
```json
{
  "success": true,
  "message": "Cập nhật biến thể thành công",
  "data": {
    "id": 10,
    "productId": 1,
    "sizeId": 2,
    "sizeName": "39",
    "sku": "LOAFER-39-UPDATED",
    "stockQuantity": 15,
    "price": 430,
    "salePrice": 390
  }
}
```

**Error responses:**
- 404 `Không tìm thấy biến thể` (`AdminProductController.cs:91`).

---

#### DELETE /api/admin/products/variants/{variantId}
- **Feature:** Xóa biến thể sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `variantId`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| variantId | int | Có | ID biến thể |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa biến thể thành công",
  "data": "Xóa biến thể thành công"
}
```

**Error responses:**
- 404 `Không tìm thấy biến thể` (`AdminProductController.cs:103`).

---

#### GET /api/admin/products/sizes
- **Feature:** Lấy danh sách tất cả kích thước
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", "Execute". Không có tham số.

**Route/Query params:** Không có.

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `Size`)
```json
{
  "success": true,
  "message": "Lấy danh sách size thành công",
  "data": [
    { "id": 1, "name": "38", "description": null },
    { "id": 2, "name": "39", "description": null },
    { "id": 3, "name": "40", "description": null },
    { "id": 4, "name": "41", "description": null },
    { "id": 5, "name": "42", "description": null },
    { "id": 6, "name": "OS", "description": null }
  ]
}
```
`Size` fields: `id` (int), `name` (string), `description` (string?).

**🔑 ID cần copy:** `data[].id` (sizeId) → dùng cho `POST /api/admin/products/{productId}/variants`.

**Error responses:** Không có lỗi cụ thể.

> **Kiểm tra trùng route:** `GET /api/admin/products/sizes` và `GET /api/admin/products/{id:int}` — **không xung đột**. Vì `{id:int}` có ràng buộc int, chuỗi `"sizes"` không khớp ràng buộc này, nên ASP.NET Core sẽ route `/sizes` đến action `GetSizes()` và chỉ route các giá trị số đến `GetById(int id)`.

---

#### GET /api/admin/products/{productId}/images
- **Feature:** Lấy danh sách ảnh của sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `productId`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| productId | int | Có | ID sản phẩm |

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `ProductImageDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách ảnh thành công",
  "data": [
    {
      "id": 1,
      "imageUrl": "http://localhost:5293/images/products/...",
      "altText": "Classic Leather Loafer",
      "isPrimary": true,
      "createdAt": "2026-08-10T12:25:38Z"
    }
  ]
}
```
`ProductImageDto` fields: `id` (int), `imageUrl` (string), `altText` (string?), `isPrimary` (bool), `createdAt` (DateTime).

**🔑 ID cần copy:** `data[].id` (imageId) → dùng cho `DELETE`/`PUT primary` ảnh.

**Error responses:**
- 404 `Không tìm thấy sản phẩm.` (`ProductService.cs:301`).

---

#### POST /api/admin/products/{productId}/images
- **Feature:** Tải lên ảnh sản phẩm (multipart/form-data)
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", điền `productId`, chọn file bằng file picker trong ô `file`, điền `altText` (tùy chọn), nhấn "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| productId | int | Có | ID sản phẩm |

**Form-data fields:**
| Tên trường | Kiểu | Bắt buộc? | Mô tả |
|------------|------|-----------|-------|
| file | file (IFormFile) | Có | File ảnh |
| altText | string | Không | Mô tả thay thế cho ảnh |

**Loại file chấp nhận:** `.jpg`, `.jpeg`, `.png`, `.webp` (`ProductService.cs:329`).  
**Giới hạn kích thước:** Tối đa 5MB (`ProductService.cs:334-335`).

**Success response:** HTTP 201 (`ProductImageDto`)
```json
{
  "success": true,
  "message": "Tải ảnh lên thành công",
  "data": {
    "id": 5,
    "imageUrl": "/images/products/002e6cc1-73ac-430e-bb84-b9c1ca1a685e.jpeg",
    "altText": "Product photo",
    "isPrimary": false,
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy sản phẩm.` (`ProductService.cs:324`).
- 400 `File ảnh không hợp lệ.` — nếu file null hoặc rỗng (`ProductService.cs:327`).
- 400 `Định dạng ảnh không hợp lệ. Chỉ cho phép JPG, JPEG, PNG, WEBP.` (`ProductService.cs:332`).
- 400 `Kích thước ảnh không được vượt quá 5MB.` (`ProductService.cs:335`).

---

#### DELETE /api/admin/products/images/{imageId}
- **Feature:** Xóa ảnh sản phẩm
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `imageId`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| imageId | int | Có | ID ảnh |

**Request body:** Không có.

**Success response:** HTTP 200
```json
{
  "success": true,
  "message": "Xóa ảnh thành công",
  "data": "Xóa ảnh thành công"
}
```

**Error responses:**
- 404 `Không tìm thấy ảnh` (`AdminProductController.cs:136`).

---

#### PUT /api/admin/products/images/{imageId}/primary
- **Feature:** Đặt ảnh làm ảnh chính (primary)
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `imageId`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| imageId | int | Có | ID ảnh |

**Request body:** Không có.

**Success response:** HTTP 200 (`ProductImageDto`)
```json
{
  "success": true,
  "message": "Đặt ảnh chính thành công",
  "data": {
    "id": 5,
    "imageUrl": "/images/products/...",
    "altText": "Product photo",
    "isPrimary": true,
    "createdAt": "2026-08-10T12:25:38Z"
  }
}
```

**Error responses:**
- 404 `Không tìm thấy ảnh` (`AdminProductController.cs:149`).

---

### 4.9 Admin - Đơn hàng (AdminOrderController)

#### GET /api/admin/orders
- **Feature:** Lấy danh sách tất cả đơn hàng (có thể lọc theo trạng thái)
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, "Try it out", điền `status` (tùy chọn), "Execute".

**Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả | Giá trị mặc định |
|-----|------|-----------|-------|------------------|
| status | string | Không | Lọc đơn hàng theo trạng thái (ví dụ "Pending") | - |

**Request body:** Không có.

**Success response:** HTTP 200 (danh sách `AdminOrderDto`)
```json
{
  "success": true,
  "message": "Lấy danh sách đơn hàng thành công",
  "data": [
    {
      "id": 1,
      "orderNumber": "ORD-20260810122538-123",
      "status": "Pending",
      "paymentStatus": "Pending",
      "totalAmount": 30760,
      "createdAt": "2026-08-10T12:25:38Z",
      "customerName": "Admin User",
      "customerEmail": "admin@example.com",
      "itemCount": 2
    }
  ]
}
```
`AdminOrderDto` fields: `id` (int), `orderNumber` (string), `status` (string), `paymentStatus` (string), `totalAmount` (decimal), `createdAt` (DateTime), `customerName` (string), `customerEmail` (string), `itemCount` (int).

**🔑 ID cần copy:** `data[].id` (orderId) → dùng cho `GET /api/admin/orders/{id}` và `PUT /api/admin/orders/{id}/status`.

**Error responses:** Không có lỗi cụ thể.

---

#### GET /api/admin/orders/{id}
- **Feature:** Lấy chi tiết đơn hàng theo ID (dành cho admin)
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id`, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID đơn hàng |

**Request body:** Không có.

**Success response:** HTTP 200 (`AdminOrderDetailDto`)
```json
{
  "success": true,
  "message": "Lấy chi tiết đơn hàng thành công",
  "data": {
    "id": 1,
    "orderNumber": "ORD-20260810122538-123",
    "status": "Pending",
    "paymentStatus": "Pending",
    "totalAmount": 30760,
    "createdAt": "2026-08-10T12:25:38Z",
    "customerName": "Admin User",
    "customerEmail": "admin@example.com",
    "itemCount": 2,
    "shippingAddress": {
      "recipientName": "Nguyen Van An",
      "phoneNumber": "0901234567",
      "street": "123 Nguyen Hue",
      "city": "Ho Chi Minh",
      "state": "Quan 1",
      "postalCode": "700000",
      "country": "Viet Nam",
      "email": "admin@example.com"
    },
    "items": [
      {
        "productId": 1,
        "productName": "Classic Leather Loafer",
        "sizeName": "39",
        "quantity": 2,
        "unitPrice": 380,
        "totalPrice": 760
      }
    ],
    "payment": {
      "id": 1,
      "paymentMethod": "COD",
      "status": "Pending",
      "amount": 30760,
      "transactionId": null,
      "createdAt": "2026-08-10T12:25:38Z"
    }
  }
}
```
`AdminOrderDetailDto` extends `AdminOrderDto` plus: `shippingAddress` (`AddressDto?`), `items` (list `AdminOrderItemDto`), `payment` (`PaymentInfoDto?`).

**Error responses:**
- 404 `Không tìm thấy đơn hàng` (`AdminOrderController.cs:33`).

---

#### PUT /api/admin/orders/{id}/status
- **Feature:** Cập nhật trạng thái đơn hàng
- **Auth:** Admin only
- **Swagger UI steps:** Authorize, điền `id` (route), dán JSON, "Execute".

**Route/Query params:**
| Tên | Kiểu | Bắt buộc? | Mô tả |
|-----|------|-----------|-------|
| id | int | Có | ID đơn hàng |

**Request body (`UpdateOrderStatusDto`):**
| Trường | Kiểu | Bắt buộc? | Ràng buộc | Ghi chú |
|--------|------|-----------|-----------|---------|
| status | string | Có | Controller ném `ValidationError("Trạng thái đơn hàng là bắt buộc.")` nếu trống/null (`AdminOrderController.cs:44`) | Trạng thái mới (ví dụ "Pending", "Processing", "Shipped", "Completed", "Cancelled") |

**Ví dụ JSON:**
```json
{
  "status": "Shipped"
}
```

**Success response:** HTTP 200 (`AdminOrderDetailDto`)
```json
{
  "success": true,
  "message": "Cập nhật trạng thái đơn hàng thành công",
  "data": {
    "id": 1,
    "orderNumber": "ORD-20260810122538-123",
    "status": "Shipped",
    "paymentStatus": "Pending",
    "totalAmount": 30760,
    "createdAt": "2026-08-10T12:25:38Z",
    "customerName": "Admin User",
    "customerEmail": "admin@example.com",
    "itemCount": 2,
    "shippingAddress": { ... },
    "items": [ ... ],
    "payment": { ... }
  }
}
```

**Error responses:**
- 400 `Trạng thái đơn hàng là bắt buộc.` — nếu `status` trống/null (`AdminOrderController.cs:44`).
- 404 `Không tìm thấy đơn hàng` (`AdminOrderController.cs:50`).
- 400 `Không thể thay đổi trạng thái đơn hàng đã giao hoặc đã kết thúc.` — nếu đơn đang `Shipped`, `Completed`, hoặc `Cancelled` (`AdminOrderService.cs:91`).

---

## 5. Phụ lục

### 5.1 Tất cả enums / các giá trị cố định

Dự án **không có enum type rõ ràng** trong mã nguồn (các trạng thái được lưu dưới dạng string). Dưới đây là các giá trị chuỗi được sử dụng thực tế:

**Vai trò (Role):**
- `Admin`
- `Customer` (mặc định khi đăng ký/đăng nhập)

**Trạng thái đơn hàng (`Order.Status`):**
- `Pending` (mặc định khi tạo)
- `Processing`
- `Shipped`
- `Completed`
- `Cancelled`

**Trạng thái thanh toán (`Order.PaymentStatus`, `Payment.Status`):**
- `Unpaid` (mặc định đơn hàng mới)
- `Pending` (COD)
- `Paid`
- `Refunded`

**Phương thức thanh toán (`CheckoutDto.PaymentMethod`, `Payment.PaymentMethod`):**
- `COD` (mặc định)
- `CreditCard`
- `BankTransfer`
- (hoặc các giá trị từ frontend như `card`, `paypal`)

**Kích thước (đã seed trong DbSeeder):**
- `38`, `39`, `40`, `41`, `42`, `OS`

**Danh mục (đã seed):**
- `Shoes` (slug: `shoes`)
- `Bags` (slug: `bags`)
- `Accessories` (slug: `accessories`)

**Thương hiệu (đã seed):**
- `Atelier`
- `Nova`

---

### 5.2 Bảng tóm tắt tất cả endpoints

| # | Method | URL | Tính năng | Auth | Mô tả |
|---|--------|-----|-----------|------|-------|
| 1 | POST | /api/Auth/register | Xác thực | Public | Đăng ký khách hàng |
| 2 | POST | /api/Auth/login | Xác thực | Public | Đăng nhập, lấy JWT token |
| 3 | GET | /api/products | Khách hàng - Sản phẩm | Public | Danh sách sản phẩm công khai |
| 4 | GET | /api/products/{id} | Khách hàng - Sản phẩm | Public | Chi tiết sản phẩm |
| 5 | GET | /api/cart/{userId} | Khách hàng - Giỏ hàng | Customer (JWT) | Xem giỏ hàng của chính mình |
| 6 | POST | /api/cart/{userId}/add | Khách hàng - Giỏ hàng | Customer (JWT) | Thêm vào giỏ hàng của chính mình |
| 7 | PUT | /api/cart/{userId}/items/{cartItemId} | Khách hàng - Giỏ hàng | Customer (JWT) | Cập nhật mặt hàng trong giỏ của mình |
| 8 | DELETE | /api/cart/{userId}/items/{cartItemId} | Khách hàng - Giỏ hàng | Customer (JWT) | Xóa mặt hàng trong giỏ của mình |
| 9 | DELETE | /api/cart/{userId}/clear | Khách hàng - Giỏ hàng | Customer (JWT) | Xóa giỏ hàng của mình |
| 10 | POST | /api/orders/{userId} | Khách hàng - Đơn hàng | Customer (JWT) | Tạo đơn hàng/checkout từ cart của mình |
| 11 | GET | /api/orders/{orderId}/user/{userId} | Khách hàng - Đơn hàng | Customer (JWT) | Chi tiết đơn hàng của mình |
| 12 | GET | /api/orders/user/{userId} | Khách hàng - Đơn hàng | Customer (JWT) | Lịch sử đơn hàng của mình |
| 13 | POST | /api/orders/{orderId}/cancel/user/{userId} | Khách hàng - Đơn hàng | Customer (JWT) | Hủy đơn hàng của mình nếu trạng thái cho phép |
| 14 | GET | /api/admin/dashboard/stats | Admin - Dashboard | Admin | Thống kê dashboard |
| 15 | GET | /api/admin/brands | Admin - Thương hiệu | Admin | Danh sách thương hiệu |
| 16 | GET | /api/admin/brands/{id} | Admin - Thương hiệu | Admin | Chi tiết thương hiệu |
| 17 | POST | /api/admin/brands | Admin - Thương hiệu | Admin | Tạo thương hiệu |
| 18 | PUT | /api/admin/brands/{id} | Admin - Thương hiệu | Admin | Cập nhật thương hiệu |
| 19 | DELETE | /api/admin/brands/{id} | Admin - Thương hiệu | Admin | Xóa thương hiệu |
| 20 | GET | /api/admin/categories | Admin - Danh mục | Admin | Danh sách danh mục |
| 21 | GET | /api/admin/categories/{id} | Admin - Danh mục | Admin | Chi tiết danh mục |
| 22 | POST | /api/admin/categories | Admin - Danh mục | Admin | Tạo danh mục |
| 23 | PUT | /api/admin/categories/{id} | Admin - Danh mục | Admin | Cập nhật danh mục |
| 24 | DELETE | /api/admin/categories/{id} | Admin - Danh mục | Admin | Xóa danh mục |
| 25 | GET | /api/admin/products | Admin - Sản phẩm | Admin | Danh sách sản phẩm |
| 26 | GET | /api/admin/products/{id} | Admin - Sản phẩm | Admin | Chi tiết sản phẩm |
| 27 | POST | /api/admin/products | Admin - Sản phẩm | Admin | Tạo sản phẩm |
| 28 | PUT | /api/admin/products/{id} | Admin - Sản phẩm | Admin | Cập nhật sản phẩm |
| 29 | DELETE | /api/admin/products/{id} | Admin - Sản phẩm | Admin | Xóa sản phẩm |
| 30 | GET | /api/admin/products/{productId}/variants | Admin - Sản phẩm | Admin | Danh sách biến thể |
| 31 | POST | /api/admin/products/{productId}/variants | Admin - Sản phẩm | Admin | Tạo biến thể |
| 32 | PUT | /api/admin/products/variants/{variantId} | Admin - Sản phẩm | Admin | Cập nhật biến thể |
| 33 | DELETE | /api/admin/products/variants/{variantId} | Admin - Sản phẩm | Admin | Xóa biến thể |
| 34 | GET | /api/admin/products/sizes | Admin - Sản phẩm | Admin | Danh sách kích thước |
| 35 | GET | /api/admin/products/{productId}/images | Admin - Sản phẩm | Admin | Danh sách ảnh sản phẩm |
| 36 | POST | /api/admin/products/{productId}/images | Admin - Sản phẩm | Admin | Tải lên ảnh (multipart) |
| 37 | DELETE | /api/admin/products/images/{imageId} | Admin - Sản phẩm | Admin | Xóa ảnh |
| 38 | PUT | /api/admin/products/images/{imageId}/primary | Admin - Sản phẩm | Admin | Đặt ảnh chính |
| 39 | GET | /api/admin/orders | Admin - Đơn hàng | Admin | Danh sách đơn hàng |
| 40 | GET | /api/admin/orders/{id} | Admin - Đơn hàng | Admin | Chi tiết đơn hàng |
| 41 | PUT | /api/admin/orders/{id}/status | Admin - Đơn hàng | Admin | Cập nhật trạng thái đơn hàng |

**Tổng cộng: 41 endpoints.** Auth, product browse/detail là Public; cart/order yêu cầu JWT Customer; các route Admin yêu cầu JWT role `Admin`.

---

### 5.3 ID trong body so với URL cho các endpoint PUT

| Endpoint | Body có trường id? | URL id là thẩm quyền? | Xử lý nếu body id khác URL id |
|----------|-------------------|----------------------|-------------------------------|
| PUT /api/admin/brands/{id} | Có (`BrandDto.id`) | Có | Controller gán `dto.Id = brand.Id`, ghi đè body id (`BrandService.cs:92`) |
| PUT /api/admin/categories/{id} | Có (`CategoryDto.id`) | Có | Controller gán `dto.Id = category.Id`, ghi đè body id (`CategoryService.cs:92`) |
| PUT /api/admin/products/{id} | Có (`ProductDto.id`) | Có | Controller gán `dto.Id = product.Id`, ghi đè body id (`ProductService.cs:167`) |
| PUT /api/admin/products/variants/{variantId} | Không (DTO không có id) | Có | URL `variantId` là duy nhất dùng để tìm entity |
| PUT /api/admin/orders/{id}/status | Không (DTO chỉ có `status`) | Có | URL `id` là duy nhất dùng để tìm entity |
| PUT /api/cart/{userId}/items/{cartItemId} | Không (body là `int` thô) | Có | URL `cartItemId` dùng để tìm entity |

**Kết luận:** Các endpoint PUT **không yêu cầu** trường `id` trong body phải khớp với `id` trong URL. URL `id` là thẩm quyền. Đối với Brand/Category/Product, nếu body chứa `id`, giá trị đó sẽ bị ghi đè bằng ID từ URL.

---

### 5.4 Lỗi phổ biến khi kiểm thử trong Swagger UI và cách khắc phục

| Lỗi | Nguyên nhân | Cách khắc phục |
|-----|-------------|----------------|
| 401 Unauthorized | Thiếu token, token không hợp lệ hoặc hết hạn (1 giờ) | Đăng nhập qua `POST /api/Auth/login`, sao chép `data.token`, nhấn **Authorize**, dán **raw token** (không kèm `Bearer `), nhấn Authorize lại |
| 403 Forbidden | Customer gọi Admin API, hoặc `userId` trong URL không khớp với JWT | Dùng token Admin cho API Admin; với cart/order, dùng ID của tài khoản gắn với JWT |
| 400 Bad Request | JSON sai định dạng, thiếu trường bắt buộc, hoặc sai kiểu dữ liệu | Kiểm tra lại JSON theo bảng trường ở trên, đảm bảo dùng **camelCase** (ví dụ `firstName`, `productVariantId`) |
| 400 Validation failed | Giá trị không thỏa mãn ràng buộc (ví dụ password < 6 ký tự, tên trống) | Đọc trường `message` trong phản hồi lỗi, sửa giá trị đầu vào |
| 404 Not Found | ID không tồn tại hoặc sai đường dẫn | Kiểm tra ID sản phẩm, đơn hàng, biến thể... đã được sao chép chính xác từ phản hồi trước |
| 415 Unsupported Media Type | Gửi JSON cho endpoint nhận form-data (hoặc ngược lại) | Endpoint upload ảnh (`POST /api/admin/products/{productId}/images`) dùng **multipart/form-data**, chọn file qua file picker trong Swagger |
| Giá trị trạng thái sai | Dự án không dùng enum, trạng thái là string | Gửi giá trị chuỗi chính xác: `"Pending"`, `"Shipped"`, `"COD"`, v.v. |
| Database được reset trong QA | Chỉ khi `Database:ResetOnStartup=true` trong Development/Testing và target host/name được xác nhận chính xác | Chỉ bật cho database disposable; Production từ chối reset và chỉ áp dụng migrations |

> `C_ProductController` và các endpoint đăng ký/đăng nhập là Public. `C_CartController` và `C_OrderController` yêu cầu JWT; các endpoint này không thể gọi thành công nếu thiếu token hợp lệ.

---

## ⚠️ Những nội dung không thể xác nhận (Needs confirmation)

1. **JWT deployment configuration:** `appsettings.json` không chứa JWT settings. Production/development cần cung cấp `Jwt:Key` (ít nhất 32 UTF-8 bytes), `Jwt:Issuer`, và `Jwt:Audience` qua environment variables hoặc secret store. Ứng dụng sẽ dừng khởi động nếu thiếu cấu hình; không commit signing key vào repository.
2. **Route sizes vs {id:int}:** Không xung đột (đã xác nhận do ràng buộc int), nhưng cần kiểm tra thực tế khi chạy Swagger UI.
3. **ID của Admin user:** Giả định là `1` (người dùng đầu tiên được tạo qua `UserManager.CreateAsync`), cần xác nhận sau khi chạy ứng dụng lần đầu.
4. **ID của Cart/Order:** Tạo động trong quá trình kiểm thử, không thể dự trước.
