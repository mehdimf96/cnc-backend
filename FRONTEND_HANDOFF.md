# CNC Steel Inventory — Frontend Handoff

Use this document when starting a **new Cursor conversation** to build the frontend for this backend.

---

## Backend project

| Item | Value |
|------|-------|
| Repo path | `i:\Projects\cnc-backend` |
| Base URL | `http://localhost:3000` |
| Swagger UI | `http://localhost:3000/api` |
| OpenAPI JSON | `http://localhost:3000/api-json` |
| Stack | NestJS, TypeScript, PostgreSQL, Prisma, JWT |

> Swagger is generated at runtime — there is no static swagger file in the repo. Start the backend with `npm run start:dev` before using Swagger.

---

## What the app does

Warehouse system for managing **physical steel sheets**:

1. Register original sheets as they enter the warehouse
2. Track remaining material as **pieces** (SheetPiece)
3. Search available pieces by required dimensions
4. Withdraw/cut from a selected piece (no approval workflow)
5. Keep full audit history of all actions

**No frontend exists yet.** Build against the live REST API.

---

## User roles

| Role | Permissions |
|------|-------------|
| **ADMIN** | Full access: users, sheets, pieces, search, withdraw, history |
| **EMPLOYEE** | Sheets, pieces, search, withdraw, history — **cannot** manage users |

Route UI based on `user.role` from login response.

---

## Authentication

### Login

```
POST /auth/login
```

**Request:**
```json
{
  "username": "alimohamadi",
  "password": "AhmadAlimohamadi123"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "Ali Mohamadi",
    "username": "alimohamadi",
    "role": "ADMIN",
    "status": "ACTIVE"
  }
}
```

### Frontend auth requirements

1. Store `accessToken` (localStorage or sessionStorage)
2. Send on every protected request:
   ```
   Authorization: Bearer <accessToken>
   ```
3. On `401` → redirect to login
4. On `403` → show access denied (wrong role)
5. Never expect or display `passwordHash` — backend never returns it

---

## Core domain concepts

### Sheet (original record)

The sheet **as it entered the warehouse**. Original dimensions **never change** after cutting.

| Field | Description |
|-------|-------------|
| `id` | Database ID |
| `uuid` | Internal UUID (separate from barcode) |
| `barcode` | Auto-generated barcode string for label scanning |
| `type` | Steel type (e.g. `STAINLESS`, `GALVANIZED`) |
| `thickness` | mm |
| `width` | mm — original, immutable |
| `height` | mm (length) — original, immutable |
| `status` | `ACTIVE` / `INACTIVE` |
| `enteredAt` | Warehouse entry date (Jalali `YYYY/MM/DD`) |

### SheetPiece (inventory item)

Every physical remaining fragment. This is what operators search and cut from.

| Field | Description |
|-------|-------------|
| `id` | Database ID |
| `uuid` | For barcode/QR |
| `sheetId` | Always points to the **original** sheet |
| `parentPieceId` | Piece this was cut from (`null` for initial piece) |
| `width` | mm |
| `height` | mm |
| `status` | `AVAILABLE` (can use) or `USED` (already cut from) |

**Piece tree example** (sheet 1000×2000 mm, withdraw 500×500 mm):

```
Sheet A (1000×2000) — dimensions never change
└── Piece #1 (1000×2000) → USED after cut
    ├── Piece #2 (1000×1500) AVAILABLE
    └── Piece #3 (500×500) AVAILABLE
```

All child pieces keep `sheetId = Sheet A`.

### Withdrawal

Record of a cut. Includes requested vs actual dimensions and whether rotation was used.

### AuditLog / History

Immutable log. Actions: `SHEET_CREATED`, `PIECE_CREATED`, `WITHDRAWAL_CREATED`, `PIECE_MARKED_USED`, `USER_CREATED`, `USER_ACTIVATED`, `USER_DEACTIVATED`.

---

## Main user flows

### Flow 1 — Add a new sheet

**Who:** ADMIN or EMPLOYEE

```
POST /sheets
Authorization: Bearer <token>
```

**Request:**
```json
{
  "type": "STAINLESS",
  "thickness": 2,
  "width": 1000,
  "height": 2000,
  "enteredAt": "1405/05/25"
}
```

Optional: `enteredAt` (Jalali `YYYY/MM/DD`; defaults to today)

**Response:**
```json
{
  "id": 1,
  "uuid": "a1b2c3d4-...",
  "barcode": "14050525-2-2000-1000-001",
  "type": "STAINLESS",
  "thickness": 2,
  "width": 1000,
  "height": 2000,
  "enteredAt": "1405/05/25",
  "status": "ACTIVE",
  "createdAt": "...",
  "updatedAt": "...",
  "initialPieceId": 5
}
```

Backend automatically creates one `AVAILABLE` piece at full sheet size in the same transaction.

---

### Flow 2 — Search available pieces

**Who:** ADMIN or EMPLOYEE

```
GET /pieces/search?thickness=2&width=700&height=700&allowRotation=false&page=1&limit=20
Authorization: Bearer <token>
```

| Query param | Required | Description |
|-------------|----------|-------------|
| `thickness` | yes | Sheet thickness in mm |
| `width` | yes | Required cut width in mm |
| `height` | yes | Required cut height in mm |
| `allowRotation` | no | `true` = also match rotated fit (default `false`) |
| `sheetType` | no | Filter by sheet type |
| `page` | no | Default `1` |
| `limit` | no | Default `20`, max `100` |

**Matching logic:**
- No rotation: `piece.width >= width AND piece.height >= height`
- With rotation: also matches if `piece.width >= height AND piece.height >= width`
- Only `AVAILABLE` pieces returned

**Response:**
```json
{
  "data": [
    {
      "id": 12,
      "uuid": "...",
      "sheetId": 1,
      "parentPieceId": 5,
      "width": 1000,
      "height": 1500,
      "status": "AVAILABLE",
      "createdAt": "...",
      "updatedAt": "...",
      "sheet": {
        "id": 1,
        "uuid": "...",
        "type": "STAINLESS",
        "thickness": 2
      }
    }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 20,
    "totalPages": 1
  }
}
```

**UX:** Operator reviews results and **chooses which physical piece** to cut from.

---

### Flow 3 — Withdraw / cut from a piece

**Who:** ADMIN or EMPLOYEE

```
POST /pieces/:pieceId/withdraw
Authorization: Bearer <token>
```

**Request:**
```json
{
  "width": 500,
  "height": 500,
  "allowRotation": false
}
```

**What happens (single DB transaction):**
1. Locks piece row (prevents double withdrawal)
2. Verifies piece exists and is `AVAILABLE`
3. Validates requested size fits (re-validates on backend — never trust frontend)
4. Marks source piece `USED`
5. Creates remaining `AVAILABLE` pieces (corner-cut geometry)
6. Creates withdrawal record + audit logs

**Response:**
```json
{
  "withdrawal": {
    "id": 1,
    "uuid": "...",
    "sheetId": 1,
    "sourcePieceId": 5,
    "requestedWidth": 50,
    "requestedHeight": 50,
    "actualWidth": 50,
    "actualHeight": 50,
    "rotated": false,
    "userId": 2,
    "createdAt": "..."
  },
  "remainingPieces": [
    { "id": 6, "uuid": "...", "width": 1000, "height": 1500, "status": "AVAILABLE", "..." : "..." },
    { "id": 7, "uuid": "...", "width": 500, "height": 500, "status": "AVAILABLE", "..." : "..." }
  ]
}
```

**Errors:**
| Status | Meaning |
|--------|---------|
| `400` | Requested dimensions don't fit inside piece |
| `404` | Piece not found |
| `409` | Piece already `USED` or concurrent withdrawal won the lock |

---

### Flow 4 — View sheets and inventory

```
GET /sheets?page=1&limit=20          — list sheets (paginated)
GET /sheets/:id                      — sheet details (original dimensions)
GET /sheets/:id/pieces?page=1&limit=20  — all pieces for sheet (AVAILABLE + USED)
GET /sheets/:id/history              — audit log for sheet
```

After withdrawal, `GET /sheets/:id` still shows original `width`/`height`. Check `/pieces` for current inventory state.

---

### Flow 5 — View history

```
GET /history?page=1&limit=20       — global audit log (paginated)
GET /pieces/:id/history            — audit log for one piece
```

---

### Flow 6 — Admin user management (ADMIN only)

```
POST   /users                        — create user
GET    /users                        — list users
GET    /users/:id                    — get user
PATCH  /users/:id                    — update user (name, username, password, role)
PATCH  /users/:id/status             — activate/deactivate
```

**Create user request:**
```json
{
  "name": "Jane Doe",
  "username": "jane",
  "password": "Password1!",
  "role": "EMPLOYEE"
}
```

**Update status request:**
```json
{
  "status": "INACTIVE"
}
```

---

## Cutting geometry (current backend behavior)

**Corner cut from top-left**, released with the guillotine orientation that leaves the largest single rectangle.

Example: piece `100×200`, withdraw `50×50`:
- Source piece → `USED`
- Remaining: `100×150` + `50×50`

Example: piece `1000×6000`, withdraw `500×500`:
- Remaining: `1000×5500` + `500×500`

**Rotation:** If `allowRotation: true`, a `20×30` request can fit a `30×20` piece. Response records `rotated: true`.

**Important for UI messaging:**
- Search only returns pieces that can physically fit the requested size
- If no piece fits, show empty state — do not imply pieces can be combined
- Operator must pick one physical piece; system does not auto-merge inventory

---

## Full API reference

### Auth (public)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/login` | Login, returns JWT |

### Users (ADMIN only)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/users` | Create user |
| GET | `/users` | List all users |
| GET | `/users/:id` | Get user by ID |
| PATCH | `/users/:id` | Update user |
| PATCH | `/users/:id/status` | Activate/deactivate |

### Sheets (ADMIN + EMPLOYEE)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/sheets` | Create sheet + initial piece |
| GET | `/sheets` | List sheets (paginated) |
| GET | `/sheets/:id` | Get sheet |
| GET | `/sheets/:id/pieces` | List pieces for sheet (paginated) |
| GET | `/sheets/:id/history` | Audit history for sheet |

### Pieces (ADMIN + EMPLOYEE)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/pieces/search` | Search available pieces by size |
| GET | `/pieces/:id` | Get piece with sheet info |
| POST | `/pieces/:id/withdraw` | Cut / withdraw from piece |
| GET | `/pieces/:id/history` | Audit history for piece |

### History (ADMIN + EMPLOYEE)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/history` | Global audit log (paginated) |

---

## Pagination pattern

List endpoints return:

```json
{
  "data": [ ... ],
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

`GET /users` returns a plain array (no pagination wrapper).

---

## Suggested frontend pages

| Page | Route (suggestion) | Access | API used |
|------|------------------|--------|----------|
| Login | `/login` | Public | `POST /auth/login` |
| Dashboard | `/` | Auth | Summary stats (compose from sheets/search) |
| Sheets list | `/sheets` | Auth | `GET /sheets` |
| Add sheet | `/sheets/new` | Auth | `POST /sheets` |
| Sheet detail | `/sheets/:id` | Auth | `GET /sheets/:id`, `/pieces`, `/history` |
| Piece search | `/search` | Auth | `GET /pieces/search` |
| Withdraw | `/pieces/:id/withdraw` or modal | Auth | `POST /pieces/:id/withdraw` |
| Global history | `/history` | Auth | `GET /history` |
| Users (admin) | `/users` | ADMIN | `GET/POST/PATCH /users` |

---

## Frontend architecture recommendations

```
src/
  api/           — axios/fetch client, interceptors for JWT
  auth/          — login, token storage, auth context/hook
  components/    — shared UI
  pages/         — route pages
  guards/        — RequireAuth, RequireAdmin
  types/         — TypeScript interfaces matching API responses
```

### API client

- Base URL: `http://localhost:3000` (env variable `VITE_API_URL` or `NEXT_PUBLIC_API_URL`)
- Request interceptor: attach `Authorization: Bearer <token>`
- Response interceptor: on `401` clear token and redirect to login

### Error handling

| Status | UI action |
|--------|-----------|
| 400 | Show validation message from `message` field |
| 401 | Redirect to login |
| 403 | "You don't have permission" |
| 404 | "Not found" |
| 409 | "Piece no longer available — refresh and try another" |

---

## Enums (for forms and displays)

```typescript
type UserRole = 'ADMIN' | 'EMPLOYEE';
type UserStatus = 'ACTIVE' | 'INACTIVE';
type SheetStatus = 'ACTIVE' | 'INACTIVE';
type PieceStatus = 'AVAILABLE' | 'USED';
type AuditAction =
  | 'SHEET_CREATED'
  | 'PIECE_CREATED'
  | 'WITHDRAWAL_CREATED'
  | 'PIECE_MARKED_USED'
  | 'USER_CREATED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED';
```

---

## Seed data (for testing)

After `npx prisma db seed`:

| User | Username | Password | Role | Status |
|------|----------|----------|------|--------|
| Admin | `alimohamadi` | `AhmadAlimohamadi123` | ADMIN | ACTIVE |
| Employee | `alice` | `Employee123!` | EMPLOYEE | ACTIVE |
| Employee | `bob` | `Employee123!` | EMPLOYEE | ACTIVE |
| Employee | `carol` | `Employee123!` | EMPLOYEE | INACTIVE |

Sample sheets and withdrawal history are also seeded.

---

## Cursor prompt (copy into new chat)

```text
Read @FRONTEND_HANDOFF.md and build a frontend for the existing NestJS backend.

Backend:
- Repo: i:\Projects\cnc-backend (already built, do NOT recreate backend)
- Base URL: http://localhost:3000
- Swagger: http://localhost:3000/api
- OpenAPI JSON: http://localhost:3000/api-json

Requirements:
- JWT auth (POST /auth/login, Bearer token on protected routes)
- Role-based UI: ADMIN vs EMPLOYEE
- Pages: Login, Dashboard, Sheets (list/create/detail), Piece Search, Withdraw flow, History, Users (admin only)
- Use real API — no mock data
- Handle 401/403/409/400 errors
- Pagination from API meta
- Display piece/sheet UUID for future barcode/QR

Inspect backend src/ controllers and DTOs if needed. Match API contracts exactly.
```

---

## Backend source files to reference

| Area | Path |
|------|------|
| Auth | `src/auth/` |
| Users | `src/users/` |
| Sheets | `src/sheets/` |
| Pieces | `src/pieces/` |
| History | `src/history/` |
| Cutting logic | `src/cutting/cutting-geometry.service.ts` |
| Response DTOs (Swagger) | `src/common/swagger/api-responses.dto.ts` |
| Prisma schema | `prisma/schema.prisma` |

---

## Running the backend (prerequisite)

```bash
cd i:\Projects\cnc-backend
npm install
cp .env.example .env   # configure DATABASE_URL, JWT_SECRET
npx prisma migrate dev
npx prisma db seed
npm run start:dev
```

Then open Swagger: **http://localhost:3000/api**
