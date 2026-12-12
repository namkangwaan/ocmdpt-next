# Design Spec: Document Category, Required Order Date, 13 Official Order Types, and Dual Relational + JSONB Storage

**Date:** 2026-12-04
**Status:** Approved (Approach 1 + JSONB Dual Storage)

## Overview
Update the Order Intake workflow (`/orders/new`), Order Detail view (`/orders/[id]`), and Go/PostgreSQL backend for the OTEPC (`ocmdpt-next`) platform:

1. **Document Category Selection (`documentCategory`)**
   - Placed at the very top of the `รายละเอียดเนื้อหาคำสั่ง` card as an accessible Button Radio group (`คำสั่ง`, `คำขอ`, `อื่น ๆ`).
   - Starts unselected so users explicitly pick a category before submitting.
   - Only when `คำสั่ง` (`ORDER`) is selected does the 13-item `ประเภทของคำสั่ง` radio group appear (and `เลขที่คำสั่ง` + `ประเภทของคำสั่ง` become required).
   - When `คำขอ` (`REQUEST`) or `อื่น ๆ` (`OTHER`) is selected, the 13-item sub-type list stays hidden, `orderType` defaults to `"คำขอ"` or `"อื่นๆ"`, `orderTypeId` is cleared, and `เลขที่คำสั่ง` is optional.

2. **Required Order Date (`วันที่ลงคำสั่ง *`)**
   - Added inside the `รายละเอียดเนื้อหาคำสั่ง` card using the shared `<ThaiDatePicker />` component (`src/components/ui/thai-date-picker.tsx`).
   - Required on every non-draft submission.

3. **13 Official Order Types (`order_types`)**
   - Seeded in exact order (`sort_order` 1–13) and sorted by `sort_order ASC, created_at ASC`:
     1. บรรจุแต่งตั้ง
     2. บรรจุกลับเข้ารับราชการ
     3. แต่งตั้งครูผู้ช่วยให้ดำรงตำแหน่งครู
     4. เลื่อนเงินเดือน
     5. ปรับอัตราเงินเดือน
     6. เปลี่ยนตำแหน่ง
     7. ย้ายและแต่งตั้ง
     8. การโอน
     9. วิทยฐานะ
     10. ตัดโอนตำแหน่งและอัตราเงินเดือน
     11. ปรับปรุงการกำหนดตำแหน่ง
     12. ออกจากราชการ
     13. อื่นๆ
   - Obsolete mock types (`บรรจุและแต่งตั้ง`, `ย้ายและโอน`, `วินัยและอุทธรณ์`) are deactivated (`is_active = false`).

4. **Dual Relational + PostgreSQL `JSONB` Persistence**
   - Relational columns on `orders`: `document_category`, `order_no`, `order_date`.
   - Mirrored inside `orders.data` (`JSONB`) via `OrderDataSchema` (`documentCategory`, `documentCategoryLabel`, `orderNo`, `orderYear`, `orderDate`, `orderType`, `orderTypeId`, plus book/date/attached items) for flexible PostgreSQL JSONB queries.
   - Fixes `"YYYY-MM-DD"` date parsing from `<ThaiDatePicker />` and persists `mainFileToken` and `attachmentTokens`.
