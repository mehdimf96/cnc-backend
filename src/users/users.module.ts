import { Module } from '@nestjs/common';
import { HistoryModule } from '../history/history.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [HistoryModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
