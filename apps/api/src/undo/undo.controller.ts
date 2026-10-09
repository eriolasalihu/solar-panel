import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { UndoService } from './undo.service';

// Undo ("Zhbëj"): the user's recent actions, and undoing one.
@Controller('undo')
export class UndoController {
  constructor(private readonly undo: UndoService) {}

  // The last 20 actions of the last 7 days, newest first.
  @Get()
  list(@CurrentUserId() userId: number) {
    return this.undo.list(userId);
  }

  // All or nothing; 409 with the reason when it can't be done.
  @Post(':id')
  @HttpCode(200)
  undoAction(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.undo.undo(id, userId);
  }
}
