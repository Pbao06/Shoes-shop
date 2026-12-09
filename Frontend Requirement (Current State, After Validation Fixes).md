# Frontend Requirement: Current State (After Validation Fixes)

Source: frontend code only (Next.js App Router). Fixed items are removed; only the current behavior and the remaining gaps are listed. Updated December 9, 2026.

Status markers: ✅ Validated · 🟡 Partial · 🔴 Missing

## 1. Overview

**Tech stack**

- Next.js 16.3.1 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS v4
- No form library (no React Hook Form, Zod, Yup, Formik). Validation is custom: `checkoutValidation.ts`, `adminProductValidation.ts`, `adminCategoryValidation.ts`, `adminBrandValidation.ts`, and inline checks in the auth forms
- Native `fetch` client (`src/libs/apiClient.ts`) with an `ApiError` class
- `@tanstack/react-router` is installed but unused; routing is the Next.js file system
- State: React Context (`AuthContext`, `CartContext`, `ModalContext`, `OrderContext`) + custom hooks (`useAuth`, `useCartApi`, `useOrderApi`, `useAdmin*`); toasts via `ToastProvider`

**Route map**

| Group | Route | Page | Role |
| --- | --- | --- | --- |
| root | `/` | redirects to `/home` | all |
| (main) | `/home`, `/shop`, `/product/[id]`, `/search`, `/cart`, `/order-success` | customer pages | all |
| (main) | `/checkout`, `/orders`, `/orders/[id]` | checkout and order history | authenticated |
| (auth) | `/login`, `/register` | sign in / sign up | guest |
| (admin) | `/admin` | dashboard | admin |
| (admin) | `/admin/categories`, `/admin/brands` | CRUD with modal forms | admin |
| (admin) | `/admin/order`, `/admin/order/[id]` | order list and detail | admin |
| (admin) | `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` | product CRUD | admin |

**User roles:** guest, authenticated customer, admin (`role` value `"Admin"`).

**Cross-cutting behavior**

- **Admin guard:** `src/app/(admin)/layout.tsx` blocks `/admin/*`. While auth is loading it renders nothing (no flash). Not logged in → `/login`. Logged in but not `"Admin"` → `/home`. This is client-side only; the backend is still expected to enforce authorization.
- **Unauthorized handler:** `apiClient.ts` calls a handler on any 401/403 response except `/api/Auth/login`. The handler (set in `AuthProvider`) clears localStorage and context state, then redirects to `/login`. A 401 on login still shows the "wrong credentials" error.

## 2. Feature List

| Feature | Pages / Routes | Roles | Validation status |
| --- | --- | --- | --- |
| Auth: Login | `/login` | guest | ✅ |
| Auth: Register | `/register` | guest | 🟡 |
| Shop / Browse | `/home`, `/shop`, `/product/[id]` | all | ✅ (read-only) |
| Cart | `/cart` | all | ✅ |
| Checkout | `/checkout` | authenticated | 🟡 |
| Customer Orders | `/orders`, `/orders/[id]` | authenticated | ✅ (read-only) |
| Order Success | `/order-success` | all | ✅ (read-only) |
| Search | `/search` | all | 🟡 (not fully verified) |
| Admin Dashboard | `/admin` | admin | ✅ (read-only) |
| Admin Categories CRUD | `/admin/categories` | admin | ✅ |
| Admin Brands CRUD | `/admin/brands` | admin | ✅ |
| Admin Orders | `/admin/order`, `/admin/order/[id]` | admin | ✅ |
| Admin Products CRUD | `/admin/products`, `/new`, `/[id]/edit` | admin | ✅ |

## 3. Feature Details

### 3.1 Auth: Login

**Flow:** user enters email and password on `/login` and clicks Sign In. `useLogin().login()` → `AuthContext.login()` → `POST /api/Auth/login` (body `{ email, password }`; response `{ id, userName, email, token, role }`). On success the token and user are stored in localStorage and context, then the user goes to `/home`. On failure the API error shows below the form.

**UI:** `LoginFrom.tsx`: email and password inputs, "Forgot password?" link (`/forgot-password`), "Create an account" link, submit button disabled while loading, API error in `role="alert"`.

| ID | Field / Action | Rule | Trigger | Error message | Status |
| --- | --- | --- | --- | --- | --- |
| AUTH-V01 | Email | Required + email regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | Blur + submit | "Please enter a valid email address." | ✅ |
| AUTH-V02 | Password | Required + min 6 chars | Blur + submit | "Password must be at least 6 characters." | ✅ |
| AUTH-V03 | Submit | Disabled while loading | Submit | none | ✅ |
| AUTH-V04 | API error | Server message shown under form | API failure | message from `apiClient.getErrorMessage()` | ✅ |

| ID | Unhappy path | Current behavior | Status |
| --- | --- | --- | --- |
| AUTH-UP01 | Invalid email format | Blocked client-side with inline error | ✅ |
| AUTH-UP02 | Empty email / password | Blocked client-side | ✅ |
| AUTH-UP03 | Wrong credentials | API error shown; no redirect | ✅ |
| AUTH-UP04 | Network error | Error shown; no retry | 🔴 |
| AUTH-UP05 | "Forgot password?" clicked | Goes to `/forgot-password`, which does not exist | 🔴 |
| AUTH-UP06 | Double-click submit | Button disabled during loading | ✅ |

### 3.2 Auth: Register

**Flow:** user fills first name, last name, email, password, confirm password. Client validation runs on submit, then `useRegister().register()` → `POST /api/Auth/register` (body `{ firstName, lastName, email, password, confirmPassword }`; response `{ message, email }`). On success the user goes to `/login`. No token is stored.

| ID | Field / Action | Rule | Trigger | Error message | Status |
| --- | --- | --- | --- | --- | --- |
| AUTH-V05 | First name | Trimmed, min 2 | Submit | "First Name must be at least 2 characters." | ✅ |
| AUTH-V06 | Last name | Trimmed, min 2 | Submit | "Last Name must be at least 2 characters." | ✅ |
| AUTH-V07 | Email | Same regex as login | Submit | "Please enter a valid email address." | ✅ |
| AUTH-V08 | Password | Min 6 | Submit | "Password must be at least 6 characters." | ✅ |
| AUTH-V09 | Confirm password | Must equal password | Submit | "Password and Confirm Password do not match." | ✅ |
| AUTH-V10 | Submit | Disabled while loading | Submit | none | ✅ |

| ID | Unhappy path | Current behavior | Status |
| --- | --- | --- | --- |
| AUTH-UP07 | Weak password ("abc") | Blocked with message | ✅ |
| AUTH-UP08 | Password mismatch | Blocked | ✅ |
| AUTH-UP09 | Duplicate email | API error shown in the form | ✅ |
| AUTH-UP10 | Network error | Error shown; no retry | 🔴 |
| AUTH-UP11 | Double-click submit | Button disabled | ✅ |

**Remaining gaps**

- **AUTH-G11 🟡 No password strength rules** (`RegisterFrom.tsx`): only min length 6. Decide whether uppercase/digit/special rules are required. Severity: Low.
- **AUTH-G12 🟡 Duplicated error state** (`AuthContext.tsx`, `useAuth.ts`): `AuthContext.register()` sets a context error, but `useRegister()` keeps its own local error and calls `authService.register()` directly, so the context error is never populated for registration. Unify to one source of truth. Severity: Medium.

### 3.3 Checkout

**Flow:** an authenticated user fills the delivery form (first name, last name, email, address, city, postal code, country) and picks a payment method (card / PayPal). `validateCheckout()` runs on submit; then `POST /api/orders/{userId}`. On success the cart is cleared and the user goes to `/order-success?orderId=...`. Unauthenticated users see "Please log in to checkout".

| ID | Field / Action | Rule | Trigger | Status |
| --- | --- | --- | --- | --- |
| CHK-V01 | First name | Required, 2 to 50, pattern `[\p{L}\p{M} .'-]+` | Blur + submit | ✅ |
| CHK-V02 | Last name | Required, 2 to 50, pattern | Blur + submit | ✅ |
| CHK-V03 | Email | Required, max 254, regex | Blur + submit | ✅ |
| CHK-V04 | Address line 1 | Required, 5 to 200 | Blur + submit | ✅ |
| CHK-V05 | City | Required, 2 to 100, pattern | Blur + submit | ✅ |
| CHK-V06 | Postal code | Required, 3 to 20, pattern | Blur + submit | ✅ |
| CHK-V07 | Country | Required ("Please select a country.") | Blur + submit | ✅ |
| CHK-V08 | Cart not empty | Place-order button disabled when empty | Submit | ✅ |
| CHK-V09 | Double submit | Disabled while placing order | Submit | ✅ |
| CHK-V10 | Whitespace | All fields trimmed before the API call | Submit | ✅ |

| ID | Unhappy path | Current behavior | Status |
| --- | --- | --- | --- |
| CHK-UP01 | Invalid email | Field error; submit blocked | ✅ |
| CHK-UP02 | API 400/422 | Server message shown in a global banner | ✅ |
| CHK-UP03 | 401/403 (expired session) | Central handler clears auth and redirects to `/login` | ✅ |
| CHK-UP04 | Network error | Error shown in banner; no retry | 🔴 |
| CHK-UP05 | Empty cart | Button disabled | ✅ |

**Remaining gaps**

- **CHK-G11 🔴 No phone number field** (`Checkout-page.tsx`): `CheckoutRequest.phoneNumber` exists in the type but the form does not collect it. Needs a business decision (required or optional). Severity: Medium.
- **CHK-G12 🟡 No state/province field** (`CheckoutRequest.state` is optional, not in the form). Severity: Low.
- **CHK-UP04 🔴 No retry on network error.** Severity: Medium.

### 3.4 Cart

**Flow:** `/cart` uses `useCartApi` (API-backed). Users can decrease quantity (minimum 1), increase it, remove items, or go to checkout (shows a login modal if not authenticated). API: `GET /api/cart/{userId}`, `POST /api/cart/{userId}/items`, `PUT .../items/{id}`, `DELETE .../items/{id}`.

| ID | Field / Action | Rule | Status |
| --- | --- | --- | --- |
| CART-V01 | Decrease quantity | Disabled when quantity ≤ 1 | ✅ |
| CART-V02 | Remove item | Confirmation Modal; `removeItem` only runs on confirm | ✅ |

### 3.5 Customer Orders (read-only)

**Flow:** `/orders` lists orders with status filters; `/orders/[id]` shows detail. API: `GET /api/orders/{userId}`, `GET /api/orders/{userId}/{orderId}`, `DELETE /api/orders/{userId}/{orderId}` (cancel).

| ID | Case | Behavior | Status |
| --- | --- | --- | --- |
| ORD-V01 | Non-numeric or missing order ID | `notFound()` → 404 page | ✅ |
| ORD-V02 | Order not found | Error state with message | ✅ |
| ORD-V03 | Cancel order | API call; error shown on failure | ✅ |

### 3.6 Search (customer)

🟡 `/search` takes a free-text query with no rules (min/max length, special characters). An empty query returns all products. `search-page.tsx` was not fully read, so debounce behavior is unverified.

### 3.7 Admin Dashboard

✅ Read-only stats (orders, products, users, revenue, pending orders) and a recent-orders table, with loading and error-retry states. No forms.

### 3.8 Admin Categories CRUD

**Flow:** list with client-side search; add/edit in `CategoryFormModal`; delete via confirm Modal. API: `GET/POST /api/admin/categories`, `PUT/DELETE /api/admin/categories/{id}`. Validator: `src/libs/adminCategoryValidation.ts`. Errors are per field, shown on blur and on submit, plus a global API error.

| ID | Field / Action | Rule | Status |
| --- | --- | --- | --- |
| CAT-V01 | Name | Required, trimmed, 2 to 100, pattern `/^[\p{L}\p{N} .'\-&]+$/u` | ✅ |
| CAT-V02 | Slug | Optional, max 100, format `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` ("Slug may only contain lowercase letters, numbers, and hyphens.") | ✅ |
| CAT-V03 | Description | Optional, max 500 | ✅ |
| CAT-V04 | Duplicate name | Case-insensitive, trimmed, ignores the item being edited ("A category with this name already exists.") | ✅ |
| CAT-V05 | Submit | Disabled while saving | ✅ |
| CAT-V06 | Delete | Confirm Modal | ✅ |

| ID | Unhappy path | Current behavior | Status |
| --- | --- | --- | --- |
| CAT-UP01 | Empty name | Blocked with inline error | ✅ |
| CAT-UP02 | Duplicate name | Blocked client-side; API error also handled | ✅ |
| CAT-UP03 | Network error on save | Generic message "Failed to save category. Please try again."; no retry | 🔴 |
| CAT-UP04 | Delete fails | "Failed to delete category. It may contain products." | ✅ |

### 3.9 Admin Brands CRUD

**Flow:** same pattern as categories. Validator: `src/libs/adminBrandValidation.ts`.

| ID | Field / Action | Rule | Status |
| --- | --- | --- | --- |
| BRD-V01 | Name | Required, trimmed, 2 to 100 | ✅ |
| BRD-V02 | Description | Optional, max 500 | ✅ |
| BRD-V03 | Duplicate name | Case-insensitive, trimmed, ignores the item being edited | ✅ |
| BRD-V04 | Submit | Disabled while saving | ✅ |
| BRD-V05 | Delete | Confirm Modal | ✅ |

### 3.10 Admin Orders

**Flow:** `/admin/order` lists orders with search and a status filter. `/admin/order/[id]` shows customer info, items, payment, and summary, plus a status dropdown. API: `PATCH /api/admin/orders/{id}/status`.

| ID | Field / Action | Rule | Status |
| --- | --- | --- | --- |
| ADMORD-V01 | Status value | Limited to dropdown options (Pending / Processing / Shipped / Delivered / Cancelled) | ✅ |
| ADMORD-V02 | Status update | Only runs if the status changed | ✅ |
| ADMORD-V03 | Status change | Confirmation Modal; API call only after confirm | ✅ |
| ADMORD-V04 | Access | Admin role guard (see section 1) | ✅ |

### 3.11 Admin Products CRUD

**Flow:** list with search and delete; create at `/admin/products/new` (name, slug, description, price, sale price, color, brand, category, image upload); edit at `/admin/products/[id]/edit` (adds status and image management: upload, delete, set primary). Create and Edit both use `validateProductForm()` from `adminProductValidation.ts`, with per-field errors on blur and on submit.

| ID | Field / Action | Rule | Status |
| --- | --- | --- | --- |
| PROD-V01 | Name | Required, 3 to 100, pattern | ✅ |
| PROD-V02 | Slug | Optional, 3 to 100, format `^[a-z0-9]+(?:-[a-z0-9]+)*$` | ✅ |
| PROD-V03 | Description | Max 2000 | ✅ |
| PROD-V04 | Price | Required, non-negative, max 999999.99 | ✅ |
| PROD-V05 | Sale price | Non-negative, cannot exceed regular price ("Sale price cannot exceed the regular price.") | ✅ |
| PROD-V06 | Color | Optional, max 50, pattern | ✅ |
| PROD-V07 | Brand | Required ("Please select a brand.") | ✅ |
| PROD-V08 | Category | Required ("Please select a category.") | ✅ |
| PROD-V09 | Status (edit) | Required ("Please select a status.") | ✅ |
| PROD-V10 | Image file type | JPG / PNG / WEBP only | ✅ |
| PROD-V11 | Image file size | Max 5MB | ✅ |
| PROD-V12 | Image delete (edit) | Confirmation Modal | ✅ |
| PROD-V13 | Submit | Disabled while submitting or uploading | ✅ |

| ID | Unhappy path | Current behavior | Status |
| --- | --- | --- | --- |
| PROD-UP01 | Negative price | Blocked with message | ✅ |
| PROD-UP02 | Sale price > price | Blocked with message | ✅ |
| PROD-UP03 | Invalid image type or size | Blocked with message | ✅ |
| PROD-UP04 | Image upload fails after product created | Toast: "Product created, but image upload failed. You can add it later." | ✅ |
| PROD-UP05 | API error on save | API error message shown inline; button re-enabled | ✅ |
| PROD-UP06 | Network error on save | Error message shown; no retry | 🟡 |

## 4. Cross-Feature Consistency

| Area | Login | Register | Checkout | Categories / Brands | Products (Create + Edit) |
| --- | --- | --- | --- | --- | --- |
| Validation approach | Inline | Inline | `checkoutValidation.ts` | Dedicated validators | `adminProductValidation.ts` |
| Per-field errors | ✅ | ❌ (single message) | ✅ | ✅ | ✅ |
| Blur validation | ✅ | ❌ (submit only) | ✅ | ✅ | ✅ |
| Submit disabled while loading | ✅ | ✅ | ✅ | ✅ | ✅ |
| Confirmation on destructive action | N/A | N/A | N/A | ✅ | ✅ |

The admin forms now follow one standard. The only inconsistent form is Register: it shows a single error message and validates only on submit.

## 5. Remaining Gap Summary

| ID | Feature | Problem | Severity | Proposal | Priority (fill in) |
| --- | --- | --- | --- | --- | --- |
| AUTH-G12 | Register | Error state duplicated between `useAuth` and `useRegister` | Medium | Unify error handling |  |
| CHK-G11 | Checkout | No phone number field | Medium | Add phone input after a business decision |  |
| CHK-UP04 | Checkout | No retry on network error | Medium | Add retry |  |
| AUTH-UP04, AUTH-UP10, CAT-UP03, PROD-UP06 | Login, Register, Categories, Products | No retry on network error | Low | Add retry (shared solution in `apiClient`) |  |
| AUTH-UP05 | Login | `/forgot-password` link leads to a missing page | Low | Create the page or remove the link |  |
| AUTH-G11 | Register | No password strength rules | Low | Decide the password policy |  |
| CHK-G12 | Checkout | No state/province field | Low | Add a conditional state field |  |
| SEARCH-G01 | Search | Not verified (debounce, limits) | Low | Read `search-page.tsx` and re-audit |  |

## 6. Open Questions and Notes

1. **Forgot password:** create `/forgot-password` or remove the link?
2. **Password policy:** is min length 6 enough, or are strength rules required?
3. **Phone in checkout:** is a phone number required for delivery?
4. **Search:** does the search page debounce input? (not verified)
5. **Error boundary:** is there a global error boundary for unexpected crashes?
6. **Token refresh:** is there a refresh mechanism, or does every 401 require re-login?
7. **403 handling (new):** the unauthorized handler treats 403 the same as 401: it clears the session and redirects to `/login`. Confirm this is wanted, because a logged-in user who is merely forbidden from one action will also be signed out. The handler also applies to `/api/Auth/register` and any other non-login endpoint.
8. **Handler timing (new):** the handler is registered in an `AuthProvider` effect. A race with a child's first API call is unlikely because `fetch` is asynchronous, but it is worth one manual test.
9. **Assumed limits (new):** category and brand name max 100 and description max 500 are assumptions, not values taken from the backend. Confirm them.
