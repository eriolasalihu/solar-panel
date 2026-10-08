import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { FieldWorkerAllowed } from '../auth/field-worker.decorator';
import { NotificationsService } from './notifications.service';

// The logged-in user's own notifications (the bell). Any logged-in user,
// field workers included.
@FieldWorkerAllowed()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  // Latest 30 and how many are unread.
  @Get()
  list(@CurrentUserId() userId: number) {
    return this.notifications.list(userId);
  }

  // Declared before ":id/read" so "read-all" is never taken for an id.
  @Post('read-all')
  @HttpCode(200)
  readAll(@CurrentUserId() userId: number) {
    return this.notifications.markAllRead(userId);
  }

  @Post(':id/read')
  @HttpCode(200)
  read(@CurrentUserId() userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.notifications.markRead(userId, id);
  }
}
