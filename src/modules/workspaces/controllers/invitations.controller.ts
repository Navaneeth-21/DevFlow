import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface.js';
import { InvitationTokenDto } from '../dto/invitation-token.dto.js';
import { InvitationsService } from '../services/invitations.service.js';

/**
 * Routes for the invited person. The token is sent in the body so it does not
 * end up in server logs.
 */
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  /** Public, so someone without an account can see what they are joining. */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  preview(@Body() dto: InvitationTokenDto) {
    return this.invitationsService.preview(dto.token);
  }

  @Post('accept')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InvitationTokenDto,
  ) {
    return this.invitationsService.accept(dto.token, user);
  }
}
