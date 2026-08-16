import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { CuttingModule } from './cutting/cutting.module';
import { HistoryModule } from './history/history.module';
import { PiecesModule } from './pieces/pieces.module';
import { PrismaModule } from './prisma/prisma.module';
import { SheetsModule } from './sheets/sheets.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    SheetsModule,
    PiecesModule,
    HistoryModule,
    CuttingModule,
  ],
})
export class AppModule {}
