import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  AuditAction,
  PieceStatus,
  UserRole,
  UserStatus,
} from '../generated/prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

function withdrawPayload(overrides: Record<string, unknown> = {}) {
  return {
    customerName: 'Test Customer',
    orderId: 'ORD-TEST-1',
    ...overrides,
  };
}

describe('Steel Inventory (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let adminToken: string;
  let employeeToken: string;
  let adminId: number;
  let employeeId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    await resetDatabase();

    const adminHash = await bcrypt.hash('Admin123!', 10);
    const employeeHash = await bcrypt.hash('Employee123!', 10);

    const admin = await prisma.user.create({
      data: {
        name: 'Test Admin',
        username: 'testadmin',
        passwordHash: adminHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      },
    });

    const employee = await prisma.user.create({
      data: {
        name: 'Test Employee',
        username: 'testemployee',
        passwordHash: employeeHash,
        role: UserRole.EMPLOYEE,
        status: UserStatus.ACTIVE,
      },
    });

    adminId = admin.id;
    employeeId = employee.id;

    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'testadmin', password: 'Admin123!' });
    adminToken = adminLogin.body.accessToken;

    const employeeLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'testemployee', password: 'Employee123!' });
    employeeToken = employeeLogin.body.accessToken;
  });

  afterAll(async () => {
    await resetDatabase();
    await app.close();
  });

  async function resetDatabase() {
    await prisma.auditLog.deleteMany();
    await prisma.withdrawal.deleteMany();
    await prisma.sheetPiece.deleteMany();
    await prisma.sheet.deleteMany();
    await prisma.user.deleteMany();
  }

  describe('Auth', () => {
    it('POST /auth/login succeeds with valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'testadmin', password: 'Admin123!' })
        .expect(201);

      expect(res.body.accessToken).toBeDefined();
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.role).toBe(UserRole.ADMIN);
    });

    it('POST /auth/login fails with invalid password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'testadmin', password: 'wrong' })
        .expect(401);
    });

    it('rejects unauthorized requests', async () => {
      await request(app.getHttpServer()).get('/users').expect(401);
    });

    it('allows ADMIN role access', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });

    it('forbids EMPLOYEE from admin endpoints', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          name: 'New',
          username: 'newuser',
          password: 'Password1!',
          role: UserRole.EMPLOYEE,
        })
        .expect(403);
    });
  });

  describe('Users', () => {
    it('admin can create employee', async () => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Jane Doe',
          username: 'jane',
          password: 'Password1!',
          role: UserRole.EMPLOYEE,
        })
        .expect(201);

      expect(res.body.username).toBe('jane');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('admin can activate/deactivate user', async () => {
      const created = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Temp User',
          username: 'tempuser',
          password: 'Password1!',
          role: UserRole.EMPLOYEE,
        });

      await request(app.getHttpServer())
        .patch(`/users/${created.body.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: UserStatus.INACTIVE })
        .expect(200)
        .expect((res) => {
          expect(res.body.status).toBe(UserStatus.INACTIVE);
        });

      await request(app.getHttpServer())
        .patch(`/users/${created.body.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: UserStatus.ACTIVE })
        .expect(200);
    });
  });

  describe('Sheets', () => {
    it('creates sheet with UUID, barcode, and initial piece', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
          enteredAt: '1405/05/25',
        })
        .expect(201);

      expect(res.body.uuid).toBeDefined();
      expect(res.body.barcode).toBe('14050525-2-2000-1000-001');
      expect(res.body.enteredAt).toBe('1405/05/25');
      expect(res.body.width).toBe(1000);
      expect(res.body.height).toBe(2000);
      expect(res.body.initialPieceId).toBeDefined();

      const sheet = await prisma.sheet.findUnique({
        where: { id: res.body.id },
      });
      expect(Number(sheet?.width)).toBe(1000);
      expect(Number(sheet?.height)).toBe(2000);
      expect(sheet?.barcode).toBe('14050525-2-2000-1000-001');
    });

    it('employee can create sheet', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          type: 'ST52',
          thickness: 1.5,
          width: 800,
          height: 1200,
          enteredAt: '1405/05/25',
        })
        .expect(201);

      expect(res.body.uuid).toBeDefined();
      expect(res.body.barcode).toBe('14050525-1.5-1200-800-001');
      expect(res.body.initialPieceId).toBeDefined();
    });

    it('rejects client-provided barcode', async () => {
      await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
          enteredAt: '1405/05/25',
          barcode: 'custom-barcode',
        })
        .expect(400);
    });

    it('rejects invalid steel type', async () => {
      await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'STAINLESS',
          thickness: 2,
          width: 1000,
          height: 2000,
        })
        .expect(400);
    });
  });

  describe('Sheet barcode generation', () => {
    const sheetPayload = {
      type: 'ST37',
      thickness: 2,
      width: 1000,
      height: 2000,
      enteredAt: '1405/06/01',
    };

    it('increments sequence for identical sheets on the same Jalali date', async () => {
      const first = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sheetPayload)
        .expect(201);
      expect(first.body.barcode).toBe('14050601-2-2000-1000-001');

      const second = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sheetPayload)
        .expect(201);
      expect(second.body.barcode).toBe('14050601-2-2000-1000-002');

      const third = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sheetPayload)
        .expect(201);
      expect(third.body.barcode).toBe('14050601-2-2000-1000-003');
    });

    it('resets sequence when thickness changes', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sheetPayload, thickness: 3 })
        .expect(201);

      expect(res.body.barcode).toBe('14050601-3-2000-1000-001');
    });

    it('resets sequence when length (height) changes', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sheetPayload, height: 2500 })
        .expect(201);

      expect(res.body.barcode).toBe('14050601-2-2500-1000-001');
    });

    it('resets sequence when width changes', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sheetPayload, width: 1200 })
        .expect(201);

      expect(res.body.barcode).toBe('14050601-2-2000-1200-001');
    });

    it('resets sequence for a different Jalali date', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sheetPayload, enteredAt: '1405/06/02' })
        .expect(201);

      expect(res.body.barcode).toBe('14050602-2-2000-1000-001');
    });

    it('enforces unique barcode values in the database', async () => {
      await expect(
        prisma.sheet.create({
          data: {
            type: 'ST37',
            thickness: 2,
            width: 1000,
            height: 2000,
            jalaliEntryDate: '14050601',
            enteredAt: new Date('2026-08-16T12:00:00.000Z'),
            barcode: '14050601-2-2000-1000-001',
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('Pieces and cutting', () => {
    let pieceId: number;
    let sheetId: number;

    beforeEach(async () => {
      const sheetRes = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
        });

      sheetId = sheetRes.body.id;
      pieceId = sheetRes.body.initialPieceId;
    });

    it('1000x2000 withdraw 500x500 creates 1000x1500 and 500x500', async () => {
      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 500, height: 500 }))
        .expect(201);

      const dims = res.body.remainingPieces.map(
        (p: { width: number; height: number }) => ({
          width: p.width,
          height: p.height,
        }),
      );

      expect(dims).toEqual(
        expect.arrayContaining([
          { width: 1000, height: 1500 },
          { width: 500, height: 500 },
        ]),
      );

      const sheet = await prisma.sheet.findUnique({ where: { id: sheetId } });
      expect(Number(sheet?.width)).toBe(1000);
      expect(Number(sheet?.height)).toBe(2000);
    });

    it('1000x1500 withdraw 200x300 creates 1000x1200 and 800x300', async () => {
      const first = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 500, height: 500 }));

      const pieceC = first.body.remainingPieces.find(
        (p: { width: number; height: number }) =>
          p.width === 1000 && p.height === 1500,
      );

      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceC.id}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 200, height: 300 }))
        .expect(201);

      const dims = res.body.remainingPieces.map(
        (p: { width: number; height: number }) => ({
          width: p.width,
          height: p.height,
        }),
      );

      expect(dims).toEqual(
        expect.arrayContaining([
          { width: 300, height: 1500 },
          { width: 200, height: 1200 },
        ]),
      );
    });

    it('child pieces retain original sheetId', async () => {
      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 500, height: 500 }));

      for (const piece of res.body.remainingPieces) {
        const dbPiece = await prisma.sheetPiece.findUnique({
          where: { id: piece.id },
        });
        expect(dbPiece?.sheetId).toBe(sheetId);
        expect(dbPiece?.parentPieceId).toBe(pieceId);
      }
    });

    it('supports rotation on withdrawal', async () => {
      const smallSheet = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 300,
          height: 200,
        });

      const res = await request(app.getHttpServer())
        .post(`/pieces/${smallSheet.body.initialPieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 200, height: 300, allowRotation: true }))
        .expect(201);

      expect(res.body.withdrawal.rotated).toBe(true);
    });

    it('rejects invalid dimensions', async () => {
      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 2000, height: 2000 }))
        .expect(400);
    });

    it('USED piece cannot be withdrawn', async () => {
      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 500, height: 500 }));

      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 100, height: 100 }))
        .expect(409);
    });

    it('search returns matching available pieces', async () => {
      const res = await request(app.getHttpServer())
        .get('/pieces/search')
        .query({
          thickness: 2,
          width: 500,
          height: 500,
          allowRotation: false,
          sheetType: 'ST37',
        })
        .set('Authorization', `Bearer ${employeeToken}`)
        .expect(200);

      expect(res.body.data.length).toBeGreaterThan(0);
      expect(
        res.body.data.every(
          (p: { status: string }) => p.status === 'AVAILABLE',
        ),
      ).toBe(true);
    });

    it('search accepts a single dimension', async () => {
      const res = await request(app.getHttpServer())
        .get('/pieces/search')
        .query({ thickness: 2 })
        .set('Authorization', `Bearer ${employeeToken}`)
        .expect(200);

      expect(res.body.data.length).toBeGreaterThan(0);
      expect(
        res.body.data.every(
          (p: { sheet: { thickness: number } }) => p.sheet.thickness === 2,
        ),
      ).toBe(true);
    });

    it('search rejects empty criteria', async () => {
      await request(app.getHttpServer())
        .get('/pieces/search')
        .query({})
        .set('Authorization', `Bearer ${employeeToken}`)
        .expect(400);
    });

    it('search excludes fully consumed sheets', async () => {
      const consumedSheet = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'CK45',
          thickness: 4,
          width: 400,
          height: 600,
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/pieces/${consumedSheet.body.initialPieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 400, height: 600 }))
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/pieces/search')
        .query({ thickness: 4, sheetType: 'CK45' })
        .set('Authorization', `Bearer ${employeeToken}`)
        .expect(200);

      expect(res.body.data).toEqual([]);
    });
  });

  describe('Transaction rollback', () => {
    it('rolls back when withdrawal fails validation', async () => {
      const sheetRes = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
        });

      const id = sheetRes.body.initialPieceId;

      await request(app.getHttpServer())
        .post(`/pieces/${id}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 1500, height: 1500 }))
        .expect(400);

      const piece = await prisma.sheetPiece.findUnique({ where: { id } });
      expect(piece?.status).toBe(PieceStatus.AVAILABLE);

      const withdrawals = await prisma.withdrawal.count({
        where: { sourcePieceId: id },
      });
      expect(withdrawals).toBe(0);
    });
  });

  describe('Concurrency', () => {
    it('allows only one concurrent withdrawal on the same piece', async () => {
      const sheetRes = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
        });

      const id = sheetRes.body.initialPieceId;

      const [first, second] = await Promise.all([
        request(app.getHttpServer())
          .post(`/pieces/${id}/withdraw`)
          .set('Authorization', `Bearer ${employeeToken}`)
          .send(withdrawPayload({ width: 500, height: 500 })),
        request(app.getHttpServer())
          .post(`/pieces/${id}/withdraw`)
          .set('Authorization', `Bearer ${employeeToken}`)
          .send(withdrawPayload({ width: 400, height: 400 })),
      ]);

      const statuses = [first.status, second.status].sort();
      expect(statuses).toEqual([201, 409]);

      const withdrawals = await prisma.withdrawal.count({
        where: { sourcePieceId: id },
      });
      expect(withdrawals).toBe(1);

      const piece = await prisma.sheetPiece.findUnique({ where: { id } });
      expect(piece?.status).toBe(PieceStatus.USED);
    });
  });

  describe('History', () => {
    it('records audit logs for sheet creation and withdrawal', async () => {
      const sheetRes = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'ST37',
          thickness: 2,
          width: 1000,
          height: 2000,
        });

      await request(app.getHttpServer())
        .post(`/pieces/${sheetRes.body.initialPieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send(withdrawPayload({ width: 100, height: 100 }));

      const history = await request(app.getHttpServer())
        .get(`/sheets/${sheetRes.body.id}/history`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const actions = history.body.map((h: { action: string }) => h.action);
      expect(actions).toContain(AuditAction.SHEET_CREATED);
      expect(actions).toContain(AuditAction.WITHDRAWAL_CREATED);

      const withdrawalEntry = history.body.find(
        (h: { action: string }) => h.action === AuditAction.WITHDRAWAL_CREATED,
      );
      expect(withdrawalEntry.customerName).toBe('Test Customer');
      expect(withdrawalEntry.orderId).toBe('ORD-TEST-1');
    });
  });
});
