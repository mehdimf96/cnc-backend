# CNC Backend — Steel Sheet Inventory Management

Production-ready NestJS backend for managing physical steel sheets in a warehouse. Tracks original sheets, remaining cut pieces, withdrawals, and a full audit history.

## Tech Stack

- **NestJS** + **TypeScript**
- **PostgreSQL** + **Prisma ORM 7** (driver adapter)
- **JWT** authentication + **bcrypt** password hashing
- **class-validator** / **class-transformer** for DTO validation
- **Jest** for unit and E2E tests

## Architecture

```
Controller → Service → Prisma
                ↓
      CuttingGeometryService (pure domain logic, unit tested)
```

Modules:

| Module | Responsibility |
|--------|----------------|
| `auth` | Login, JWT strategy, guards |
| `users` | Admin-only user management |
| `sheets` | Original sheet registration |
| `pieces` | Search, withdrawal, piece queries |
| `history` | Audit log queries |
| `cutting` | Corner-cut geometry calculations |

## Core Concepts

### Sheet vs SheetPiece

- **Sheet** — the original physical sheet as it entered the warehouse. Dimensions (`width`, `height`, `thickness`) **never change** after cutting.
- **SheetPiece** — every remaining physical fragment in inventory. When a sheet is created, one initial piece matching the full sheet size is created automatically.

### parentPieceId

Pieces form a **tree** linked to the original sheet:

```
Sheet A (100×200)
└── Piece A (100×200) [AVAILABLE]
    ├── withdraw 50×50
    ├── Piece B (100×150) [AVAILABLE]  parentPieceId = A
    └── Piece C (50×50) [AVAILABLE]    parentPieceId = A
```

All pieces always retain `sheetId = Sheet A`, regardless of depth.

### Cutting Logic (corner cut)

From top-left corner, removing `actualWidth × actualHeight` produces up to two remaining rectangles. Two guillotine orientations are possible and both keep the same total area:

1. Split along the width: `(pieceWidth - cutWidth) × pieceHeight` + `cutWidth × (pieceHeight - cutHeight)`
2. Split along the height: `pieceWidth × (pieceHeight - cutHeight)` + `(pieceWidth - cutWidth) × cutHeight`

The orientation that leaves the largest single rectangle wins, so the biggest offcut stays usable for future withdrawals. When both leave the same largest rectangle, the one with the wider narrow piece wins to avoid thin slivers.

Example: 100×200, withdraw 50×50 → **100×150** + **50×50**
Example: 1000×6000, withdraw 500×500 → **1000×5500** + **500×500**

### Rotation

When `allowRotation=true`, a request of 20×30 fits a 30×20 piece. The withdrawal records `rotated=true` and stores both requested and actual cut dimensions.

### Concurrency

Withdrawals use a PostgreSQL transaction with:

1. `SELECT … FOR UPDATE` row lock on the source piece
2. Re-check `status = AVAILABLE`
3. Conditional `updateMany` (fails if already used)

Only one concurrent withdrawal on the same piece can succeed.

## Installation

```bash
npm install
cp .env.example .env
# Edit DATABASE_URL, JWT_SECRET, seed credentials
```

### PostgreSQL

Example Docker setup:

```bash
docker run -d --name cnc-postgres \
  -e POSTGRES_DB=cnc_db \
  -e POSTGRES_USER=cnc_user \
  -e POSTGRES_PASSWORD=cnc_password \
  -p 5432:5432 postgres:16
```

### Prisma

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

### Run

```bash
npm run start:dev    # development
npm run build && npm run start:prod
```

### Tests

```bash
npm run test         # unit tests
npm run test:e2e     # integration/E2E tests
npm run lint
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing JWT tokens |
| `JWT_EXPIRES_IN` | Token expiry (e.g. `24h`) |
| `PORT` | HTTP port (default 3000) |
| `SEED_ADMIN_USERNAME` | Seed admin username |
| `SEED_ADMIN_PASSWORD` | Seed admin password |
| `SEED_EMPLOYEE_PASSWORD` | Password for seeded employees |

## API Overview

### Auth

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/auth/login` | Public | Login, returns JWT |

### Users (ADMIN only)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/users` | Create user |
| GET | `/users` | List users |
| GET | `/users/:id` | Get user |
| PATCH | `/users/:id` | Update user |
| PATCH | `/users/:id/status` | Activate/deactivate |

### Sheets (ADMIN + EMPLOYEE)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/sheets` | Create sheet + initial piece (ADMIN) |
| GET | `/sheets` | List sheets (paginated) |
| GET | `/sheets/:id` | Get sheet |
| GET | `/sheets/:id/pieces` | List pieces for sheet |
| GET | `/sheets/:id/history` | Audit history for sheet |

### Pieces (ADMIN + EMPLOYEE)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/pieces/search` | Search available pieces by size |
| GET | `/pieces/:id` | Get piece details |
| POST | `/pieces/:id/withdraw` | Cut / withdraw from piece |
| GET | `/pieces/:id/history` | Audit history for piece |

### History

| Method | Path | Description |
|--------|------|-------------|
| GET | `/history` | Global audit log (paginated) |

### Search query parameters

`thickness`, `width`, `height`, `allowRotation`, `sheetType`, `page`, `limit`

### Withdrawal body

```json
{
  "width": 20,
  "height": 20,
  "allowRotation": false
}
```

## Database Models

- **User** — `ADMIN` / `EMPLOYEE`, `ACTIVE` / `INACTIVE`
- **Sheet** — original sheet with immutable dimensions
- **SheetPiece** — inventory pieces (`AVAILABLE` / `USED`)
- **Withdrawal** — cut record with requested/actual dimensions and rotation flag
- **AuditLog** — immutable history of all important actions

## Seed Data

After `npx prisma db seed`:

- Admin user (credentials from env)
- Employees: `alice`, `bob` (active), `carol` (inactive)
- Sample sheets, pieces, withdrawal, and history records

## License

UNLICENSED
