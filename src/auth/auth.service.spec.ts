import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockUser = {
    id: 1,
    name: 'Admin',
    username: 'admin',
    passwordHash: '',
    role: 'ADMIN' as const,
    status: 'ACTIVE' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const prisma = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const jwtService = {
    sign: jest.fn().mockReturnValue('jwt-token'),
  };

  beforeEach(async () => {
    mockUser.passwordHash = await bcrypt.hash('Admin123!', 10);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get(AuthService);
    jest.clearAllMocks();
  });

  it('logs in with valid credentials', async () => {
    prisma.user.findUnique.mockResolvedValue(mockUser);

    const result = await service.login({
      username: 'admin',
      password: 'Admin123!',
    });

    expect(result.accessToken).toBe('jwt-token');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects invalid password', async () => {
    prisma.user.findUnique.mockResolvedValue(mockUser);

    await expect(
      service.login({ username: 'admin', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects inactive user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...mockUser,
      status: 'INACTIVE',
    });

    await expect(
      service.login({ username: 'admin', password: 'Admin123!' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
