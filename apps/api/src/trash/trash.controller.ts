import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { TrashService } from './trash.service';

// The trash ("Koshi"): what was deleted in the last 30 days, and putting it
// back. Not recorded as an action itself (see UNDO_SKIPPED_PATHS): the
// restore records its own ChangeSet (kind RESTORE).
@Controller('trash')
export class TrashController {
  constructor(private readonly trash: TrashService) {}

  // Own deletions; a stock ADMIN sees everyone's. Newest first.
  @Get()
  list(@CurrentUserId() userId: number) {
    return this.trash.list(userId);
  }

  // All or nothing; 409 with the reason when it can't be done.
  @Post(':id/restore')
  @HttpCode(200)
  restore(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.trash.restore(id, userId);
  }
}
