# CNC Steel Inventory — Frontend Update Guide

Use this document when updating the **existing frontend** to match the latest backend API.

---

## Backend reference

| Item | Value |
|------|-------|
| Repo path | `i:\Projects\cnc-backend` |
| Base URL | `http://localhost:3000` |
| Swagger UI | `http://localhost:3000/api` |
| OpenAPI JSON | `http://localhost:3000/api-json` |
| Full handoff | `FRONTEND_HANDOFF.md` |

---

## What changed on the backend

1. **Auto-generated sheet barcodes** — backend creates and stores a unique barcode string on every new sheet
2. **Jalali/Persian warehouse entry dates** — `enteredAt` is a Jalali date string, not Gregorian ISO
3. **All length dimensions in millimeters (mm)** — no centimeters anywhere in the API

---

## Cursor prompt (copy into frontend project chat)

```text
Update the existing CNC steel inventory frontend to match the latest backend API contract.

## Context

The backend (NestJS at i:\Projects\cnc-backend) was updated with:
1. Auto-generated sheet barcodes
2. Jalali/Persian warehouse entry dates
3. All length dimensions in millimeters (mm) — no centimeters anywhere

Inspect the current frontend first. Find all sheet create forms, types, API clients, search/withdraw flows, labels, and any mock/assumed API shapes. Apply minimal, focused changes — do not rebuild unrelated UI.

Backend reference:
- Swagger: http://localhost:3000/api
- OpenAPI: http://localhost:3000/api-json
- Handoff doc: FRONTEND_HANDOFF.md (in backend repo)
- Update guide: edited-front.md (in backend repo)

---

## 1. Units — everything in mm

Breaking change: width and height are now mm on every endpoint (sheets, pieces, search, withdraw).

Update:
- TypeScript types/interfaces
- Form inputs, validation, placeholders, and field labels (show "mm", not "cm")
- Search query params (width, height in mm)
- Withdraw request body (width, height in mm)
- List/detail displays for sheets and pieces
- Any hardcoded example values

Scale examples (old cm → new mm):
- Sheet 100×200 cm → send/display width: 1000, height: 2000
- Withdraw 50×50 cm → send width: 500, height: 500
- Search 70×70 cm → query width=700&height=700

thickness was already mm — leave as-is.

---

## 2. Sheet barcode — backend only

On POST /sheets, the backend generates and stores the barcode. The frontend must NOT:
- Generate barcodes
- Send barcode or sequence in the request

After a successful create, read barcode from the response and show it in the UI (for display and future label printing).

Barcode format: JALALI_DATE-THICKNESS-LENGTH-WIDTH-SEQUENCE
Example: 14050525-2-2000-1000-001

Update Sheet type to include:
  barcode?: string | null;

UI changes:
- After "Add sheet", show the returned barcode prominently (not only uuid)
- On sheet list/detail, show barcode when present
- Treat uuid as internal ID; use barcode as the human-readable / scannable identifier
- Do not implement barcode image generation unless it already exists — string display is enough for now

---

## 3. Warehouse entry date — Jalali, not Gregorian ISO

enteredAt on sheet create is now a Jalali date string, not ISO Date.

Request (optional field):
{
  "type": "STAINLESS",
  "thickness": 2,
  "width": 1000,
  "height": 2000,
  "enteredAt": "1405/05/25"
}

- Format: YYYY/MM/DD (Persian/Jalali calendar)
- Optional — if omitted, backend uses today's Jalali date
- Do not send Gregorian ISO strings like "2025-01-15T00:00:00.000Z"

Response: enteredAt is returned as Jalali string, e.g. "1405/05/25" (not ISO).

UI changes:
- Replace Gregorian date picker on "Add sheet" with a Jalali date picker
- Display enteredAt as Jalali in lists/details
- Validate format before submit; let backend validate correctness

---

## 4. API contract summary

POST /sheets — request:
{
  "type": "STAINLESS",
  "thickness": 2,
  "width": 1000,
  "height": 2000,
  "enteredAt": "1405/05/25"
}

POST /sheets — response (relevant fields):
{
  "id": 1,
  "uuid": "...",
  "barcode": "14050525-2-2000-1000-001",
  "type": "STAINLESS",
  "thickness": 2,
  "width": 1000,
  "height": 2000,
  "enteredAt": "1405/05/25",
  "initialPieceId": 5
}

GET /pieces/search — query: thickness, width, height (all in mm)

POST /pieces/:id/withdraw — body: width, height (in mm)

---

## 5. What to search for in the frontend codebase

Find and update anything related to:
- enteredAt, entryDate, date pickers on sheet forms
- barcode, uuid used as barcode substitute
- cm, centimeter, conversion by 10 for display
- Sheet create API payload types
- Search/withdraw dimension inputs
- Example/seed values still using cm scale (100, 200, 50, etc.)

---

## 6. UX recommendations

- Add sheet form: Jalali date + thickness (mm) + width (mm) + height/length (mm) + type
- Success state: show generated barcode + dimensions + entry date; optional copy-to-clipboard
- Sheet list/detail: column/field for barcode
- All dimension labels: use mm consistently
- Search / withdraw: same mm units as storage

---

## 7. Do NOT change

- Auth flow (JWT Bearer)
- Role-based access (ADMIN vs EMPLOYEE)
- Withdraw/search business logic beyond unit and type fixes
- Backend code

---

## 8. Verification

After changes:
1. Create sheet with Jalali date 1405/05/25, thickness 2, width 1000, height 2000
2. Confirm response barcode: 14050525-2-2000-1000-001
3. Create identical sheet again → barcode ends with -002
4. Search with mm values returns expected pieces
5. Withdraw with mm values works
6. No barcode sent in create request
7. Build/lint/tests pass

Provide a short summary of files changed and any remaining follow-ups (e.g. barcode label printing).
```

---

## Quick checklist

| Area | Old (likely) | New |
|------|----------------|-----|
| Width / height | cm (100, 200) | **mm** (1000, 2000) |
| `enteredAt` | ISO date or `Date` | Jalali string `1405/05/25` |
| Barcode | missing or client-side | **Read from API** after create |
| Sheet identifier in UI | `uuid` | Show **`barcode`** for operators |

---

## Barcode format reference

```
JALALI_DATE-THICKNESS-LENGTH-WIDTH-SEQUENCE
```

| Segment | Meaning | Example |
|---------|---------|---------|
| `14050525` | Jalali date 1405/05/25 | `YYYYMMDD`, ASCII digits |
| `2` | Thickness in mm | |
| `2000` | Length (height) in mm | |
| `1000` | Width in mm | |
| `001` | Sequence for same date + dimensions | `002`, `003`, … |

The frontend must **never** generate or send the barcode. Only display the value returned by `POST /sheets`.

---

## TypeScript type updates (suggested)

```typescript
interface Sheet {
  id: number;
  uuid: string;
  barcode?: string | null;
  type: string;
  thickness: number;   // mm
  width: number;       // mm
  height: number;      // mm (length)
  enteredAt: string;   // Jalali "YYYY/MM/DD"
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

interface CreateSheetRequest {
  type: string;
  thickness: number;   // mm
  width: number;       // mm
  height: number;      // mm
  enteredAt?: string;  // Jalali "YYYY/MM/DD"
  // Do NOT include barcode or sequence
}
```

---

## Common mistakes to avoid

1. Sending `barcode` or `sequence` in the create-sheet request
2. Using Gregorian `Date` or ISO strings for `enteredAt`
3. Keeping cm labels or cm values in forms (100 instead of 1000)
4. Showing `uuid` as the barcode instead of the `barcode` field
5. Converting Jalali date to Gregorian before sending to the API

---

## Related backend files

| Area | Path |
|------|------|
| Sheet create DTO | `src/sheets/dto/create-sheet.dto.ts` |
| Barcode service | `src/sheets/steel-sheet-barcode.service.ts` |
| Jalali date utils | `src/common/jalali-date.ts` |
| Response DTOs | `src/common/swagger/api-responses.dto.ts` |
| Prisma schema | `prisma/schema.prisma` |
