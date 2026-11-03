import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { UndoService } from './undo.service';

// Undo ("Zhbëj"): the user's recent actions, and undoing one.
@ApiTags('Undo')
@Controller('undo')
export class UndoController {
  constructor(private readonly undo: UndoService) {}

  /**
   * List recent actions that can be undone
   *
   * The last 20 actions of the last 7 days, newest first.
   */
  @Get()
  list(@CurrentUserId() userId: number) {
    return this.undo.list(userId);
  }

  /**
   * Undo an action
   *
   * All or nothing; 409 with the reason when it can't be done.
   */
  @Post(':id')
  @HttpCode(200)
  undoAction(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.undo.undo(id, userId);
  }
}
