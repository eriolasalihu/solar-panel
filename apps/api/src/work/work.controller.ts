import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseBoolean, parseWholeNumber } from '../common/query';
import {
  CreateDependencyDto,
  CreateFollowUpDto,
  UpdateDependencyDto,
} from './dto/dependency.dto';
import {
  CreateMeetingDto,
  DraftMeetingDto,
  UpdateMeetingDto,
} from './dto/meeting.dto';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { WorkService } from './work.service';

// Day-to-day work: /tasks, /dependencies ("Waiting on"), /meetings.
@Controller()
export class WorkController {
  constructor(private readonly work: WorkService) {}

  // ---------- Tasks ----------

  // Optional filters: /tasks?open=true&assigneeId=2&projectId=5
  @Get('tasks')
  findTasks(
    @Query('open') open?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.work.findTasks({
      open: parseBoolean('open', open),
      assigneeId: parseWholeNumber('assigneeId', assigneeId),
      projectId: parseWholeNumber('projectId', projectId),
    });
  }

  // "Detyrat e mia" on Sot: given to the signed-in person.
  @Get('tasks/mine')
  myTasks(@CurrentUserId() userId: number) {
    return this.work.myTasks(userId);
  }

  // "Detyrat që keni dhënë": what the signed-in owner gave to others.
  @Get('tasks/given')
  givenTasks(@CurrentUserId() userId: number) {
    return this.work.givenTasks(userId);
  }

  // Who a task can be given to (everyone with a login but the owners).
  // Only those who may give tasks (owners, admins) see the list: 403 else.
  @Get('tasks/assignees')
  async assignees(@CurrentUserId() userId: number) {
    await this.work.assertCanAssign(userId);
    return this.work.assignees();
  }

  // Only the owners (Edon, Vigan) may give a task to someone else.
  @Post('tasks')
  createTask(@Body() dto: CreateTaskDto, @CurrentUserId() userId: number) {
    return this.work.createTask(dto, userId);
  }

  @Patch('tasks/:id')
  updateTask(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.updateTask(id, dto, userId);
  }

  // Its giver or the owners (see taskDeleteDecision).
  @Delete('tasks/:id')
  removeTask(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.removeTask(id, userId);
  }

  // ---------- Waiting on ----------

  // /dependencies?open=true (longest wait first)
  @Get('dependencies')
  findDependencies(@Query('open') open?: string) {
    return this.work.findDependencies(parseBoolean('open', open));
  }

  @Post('dependencies')
  createDependency(@Body() dto: CreateDependencyDto) {
    return this.work.createDependency(dto);
  }

  @Patch('dependencies/:id')
  updateDependency(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDependencyDto,
  ) {
    return this.work.updateDependency(id, dto);
  }

  @Delete('dependencies/:id')
  removeDependency(@Param('id', ParseIntPipe) id: number) {
    return this.work.removeDependency(id);
  }

  // A filled-in follow-up message to copy and send. Nothing is saved.
  @Get('dependencies/:id/follow-up-draft')
  followUpDraft(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.followUpDraft(id, userId);
  }

  // "I followed up": updates Last follow-up.
  @Post('dependencies/:id/follow-ups')
  logFollowUp(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFollowUpDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.logFollowUp(id, dto, userId);
  }

  // ---------- Meetings ----------

  @Get('meetings')
  findMeetings() {
    return this.work.findMeetings();
  }

  // Notes -> suggested record. 200, nothing is created.
  @Post('meetings/draft')
  @HttpCode(200)
  draftMeeting(@Body() dto: DraftMeetingDto) {
    return this.work.draftMeeting(dto.notes);
  }

  @Get('meetings/:id')
  findMeeting(@Param('id', ParseIntPipe) id: number) {
    return this.work.findMeeting(id);
  }

  // The confirmed record (+ its action items as tasks).
  @Post('meetings')
  createMeeting(
    @Body() dto: CreateMeetingDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.createMeeting(dto, userId);
  }

  @Patch('meetings/:id')
  updateMeeting(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMeetingDto,
  ) {
    return this.work.updateMeeting(id, dto);
  }

  @Delete('meetings/:id')
  removeMeeting(@Param('id', ParseIntPipe) id: number) {
    return this.work.removeMeeting(id);
  }
}
