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
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseBoolean, parseWholeNumber } from '../../common/query';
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
@ApiTags('Work')
@Controller()
export class WorkController {
  constructor(private readonly work: WorkService) {}

  /**
   * List tasks
   *
   * Optional filters: /tasks?open=true&assigneeId=2&projectId=5
   */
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

  /**
   * List my tasks
   *
   * "Detyrat e mia" on Sot: given to the signed-in person.
   */
  @Get('tasks/mine')
  myTasks(@CurrentUserId() userId: number) {
    return this.work.myTasks(userId);
  }

  /**
   * List the tasks I gave to others
   *
   * "Detyrat që keni dhënë": what the signed-in owner gave to others.
   */
  @Get('tasks/given')
  givenTasks(@CurrentUserId() userId: number) {
    return this.work.givenTasks(userId);
  }

  /**
   * List who a task can be given to
   *
   * Everyone in Company structure but yourself, the other owner included;
   * `hasLogin` false: they won't see it until they get a login. Only those
   * who may give tasks (owners, admins) see the list: 403 else.
   */
  @Get('tasks/assignees')
  async assignees(@CurrentUserId() userId: number) {
    await this.work.assertCanAssign(userId);
    return this.work.assignees(userId);
  }

  /**
   * Add a task
   *
   * Only the owners (Edon, Vigan) may give a task to someone else.
   */
  @Post('tasks')
  createTask(@Body() dto: CreateTaskDto, @CurrentUserId() userId: number) {
    return this.work.createTask(dto, userId);
  }

  /** Update a task */
  @Patch('tasks/:id')
  updateTask(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.updateTask(id, dto, userId);
  }

  /**
   * Delete a task
   *
   * Its giver or the owners (see taskDeleteDecision).
   */
  @Delete('tasks/:id')
  removeTask(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.removeTask(id, userId);
  }

  /**
   * List dependencies
   *
   * /dependencies?open=true (longest wait first)
   */
  @Get('dependencies')
  findDependencies(@Query('open') open?: string) {
    return this.work.findDependencies(parseBoolean('open', open));
  }

  /** Add a dependency */
  @Post('dependencies')
  createDependency(@Body() dto: CreateDependencyDto) {
    return this.work.createDependency(dto);
  }

  /** Update a dependency */
  @Patch('dependencies/:id')
  updateDependency(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDependencyDto,
  ) {
    return this.work.updateDependency(id, dto);
  }

  /** Delete a dependency */
  @Delete('dependencies/:id')
  removeDependency(@Param('id', ParseIntPipe) id: number) {
    return this.work.removeDependency(id);
  }

  /**
   * Draft a follow-up message
   *
   * A filled-in follow-up message to copy and send. Nothing is saved.
   */
  @Get('dependencies/:id/follow-up-draft')
  followUpDraft(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.work.followUpDraft(id, userId);
  }

  /**
   * Log a follow-up
   *
   * "I followed up": updates Last follow-up.
   */
  @Post('dependencies/:id/follow-ups')
  logFollowUp(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFollowUpDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.logFollowUp(id, dto, userId);
  }

  /** List meetings */
  @Get('meetings')
  findMeetings() {
    return this.work.findMeetings();
  }

  /**
   * Draft a meeting record from notes
   *
   * Notes -> suggested record. 200, nothing is created.
   */
  @Post('meetings/draft')
  @HttpCode(200)
  draftMeeting(@Body() dto: DraftMeetingDto) {
    return this.work.draftMeeting(dto.notes);
  }

  /** Get a meeting */
  @Get('meetings/:id')
  findMeeting(@Param('id', ParseIntPipe) id: number) {
    return this.work.findMeeting(id);
  }

  /**
   * Save a meeting record
   *
   * The confirmed record (+ its action items as tasks).
   */
  @Post('meetings')
  createMeeting(
    @Body() dto: CreateMeetingDto,
    @CurrentUserId() userId: number,
  ) {
    return this.work.createMeeting(dto, userId);
  }

  /** Update a meeting */
  @Patch('meetings/:id')
  updateMeeting(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMeetingDto,
  ) {
    return this.work.updateMeeting(id, dto);
  }

  /** Delete a meeting */
  @Delete('meetings/:id')
  removeMeeting(@Param('id', ParseIntPipe) id: number) {
    return this.work.removeMeeting(id);
  }
}
