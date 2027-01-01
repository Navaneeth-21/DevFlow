import { Module } from '@nestjs/common';

import {
  UsersController,
  WorkspaceUsersController,
} from './controller/users.controller.js';
import { UsersService } from './service/users.service.js';

@Module({
  controllers: [UsersController, WorkspaceUsersController],
  providers: [UsersService],
})
export class UsersModule {}
