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
    it('creates sheet with UUID and initial piece', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'STAINLESS',
          thickness: 2,
          width: 100,
          height: 200,
        })
        .expect(201);

      expect(res.body.uuid).toBeDefined();
      expect(res.body.width).toBe(100);
      expect(res.body.height).toBe(200);
      expect(res.body.initialPieceId).toBeDefined();

      const sheet = await prisma.sheet.findUnique({
        where: { id: res.body.id },
      });
      expect(Number(sheet?.width)).toBe(100);
      expect(Number(sheet?.height)).toBe(200);
    });

    it('employee can create sheet', async () => {
      const res = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({
          type: 'GALVANIZED',
          thickness: 1.5,
          width: 80,
          height: 120,
        })
        .expect(201);

      expect(res.body.uuid).toBeDefined();
      expect(res.body.initialPieceId).toBeDefined();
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
          type: 'STAINLESS',
          thickness: 2,
          width: 100,
          height: 200,
        });

      sheetId = sheetRes.body.id;
      pieceId = sheetRes.body.initialPieceId;
    });

    it('100x200 withdraw 50x50 creates 50x200 and 50x150', async () => {
      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 50, height: 50 })
        .expect(201);

      const dims = res.body.remainingPieces.map(
        (p: { width: number; height: number }) => ({
          width: p.width,
          height: p.height,
        }),
      );

      expect(dims).toEqual(
        expect.arrayContaining([
          { width: 50, height: 200 },
          { width: 50, height: 150 },
        ]),
      );

      const sheet = await prisma.sheet.findUnique({ where: { id: sheetId } });
      expect(Number(sheet?.width)).toBe(100);
      expect(Number(sheet?.height)).toBe(200);
    });

    it('50x150 withdraw 20x30 creates 30x150 and 20x120', async () => {
      const first = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 50, height: 50 });

      const pieceC = first.body.remainingPieces.find(
        (p: { width: number; height: number }) =>
          p.width === 50 && p.height === 150,
      );

      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceC.id}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 20, height: 30 })
        .expect(201);

      const dims = res.body.remainingPieces.map(
        (p: { width: number; height: number }) => ({
          width: p.width,
          height: p.height,
        }),
      );

      expect(dims).toEqual(
        expect.arrayContaining([
          { width: 30, height: 150 },
          { width: 20, height: 120 },
        ]),
      );
    });

    it('child pieces retain original sheetId', async () => {
      const res = await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 50, height: 50 });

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
          type: 'STAINLESS',
          thickness: 2,
          width: 30,
          height: 20,
        });

      const res = await request(app.getHttpServer())
        .post(`/pieces/${smallSheet.body.initialPieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 20, height: 30, allowRotation: true })
        .expect(201);

      expect(res.body.withdrawal.rotated).toBe(true);
    });

    it('rejects invalid dimensions', async () => {
      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 200, height: 200 })
        .expect(400);
    });

    it('USED piece cannot be withdrawn', async () => {
      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 50, height: 50 });

      await request(app.getHttpServer())
        .post(`/pieces/${pieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 10, height: 10 })
        .expect(409);
    });

    it('search returns matching available pieces', async () => {
      const res = await request(app.getHttpServer())
        .get('/pieces/search')
        .query({
          thickness: 2,
          width: 50,
          height: 50,
          allowRotation: false,
          sheetType: 'STAINLESS',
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
  });

  describe('Transaction rollback', () => {
    it('rolls back when withdrawal fails validation', async () => {
      const sheetRes = await request(app.getHttpServer())
        .post('/sheets')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          type: 'STAINLESS',
          thickness: 2,
          width: 100,
          height: 200,
        });

      const id = sheetRes.body.initialPieceId;

      await request(app.getHttpServer())
        .post(`/pieces/${id}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 150, height: 150 })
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
          type: 'STAINLESS',
          thickness: 2,
          width: 100,
          height: 200,
        });

      const id = sheetRes.body.initialPieceId;

      const [first, second] = await Promise.all([
        request(app.getHttpServer())
          .post(`/pieces/${id}/withdraw`)
          .set('Authorization', `Bearer ${employeeToken}`)
          .send({ width: 50, height: 50 }),
        request(app.getHttpServer())
          .post(`/pieces/${id}/withdraw`)
          .set('Authorization', `Bearer ${employeeToken}`)
          .send({ width: 40, height: 40 }),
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
          type: 'STAINLESS',
          thickness: 2,
          width: 100,
          height: 200,
        });

      await request(app.getHttpServer())
        .post(`/pieces/${sheetRes.body.initialPieceId}/withdraw`)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ width: 10, height: 10 });

      const history = await request(app.getHttpServer())
        .get(`/sheets/${sheetRes.body.id}/history`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const actions = history.body.map((h: { action: string }) => h.action);
      expect(actions).toContain(AuditAction.SHEET_CREATED);
      expect(actions).toContain(AuditAction.WITHDRAWAL_CREATED);
    });
  });
});
