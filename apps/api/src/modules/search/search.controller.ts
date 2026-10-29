import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseWholeNumber } from '../../common/query';
import {
  SEARCH_MODULES,
  SearchModule,
  SearchPage,
  SearchPreview,
  SearchService,
} from './search.service';

const MIN_QUERY = 2;

const clamp = (value: number | undefined, fallback: number, max: number) =>
  Math.min(Math.max(value ?? fallback, 1), max);

const parseModule = (value: string): SearchModule => {
  const key = value.toUpperCase();
  if (!(SEARCH_MODULES as readonly string[]).includes(key)) {
    throw new BadRequestException(
      `Moduli duhet të jetë një nga: ${SEARCH_MODULES.join(', ')}`,
    );
  }
  return key as SearchModule;
};

// The header search ("Kërko", Ctrl+K). Under 2 characters nothing is
// searched: an empty answer, not an error.
@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /**
   * Search everything
   *
   * ?q=&limit=5&modules=PROJECT,REPORT → the groups that have hits.
   */
  @Get()
  async preview(
    @CurrentUserId() userId: number,
    @Query('q') q = '',
    @Query('limit') limit?: string,
    @Query('modules') modules?: string,
  ): Promise<SearchPreview> {
    const query = q.trim();
    if (query.length < MIN_QUERY) return { query, groups: [] };
    const only = modules
      ? modules.split(',').filter(Boolean).map(parseModule)
      : undefined;
    return this.search.preview(
      userId,
      query,
      clamp(parseWholeNumber('limit', limit), 5, 10),
      only,
    );
  }

  /**
   * Search within one module
   *
   * One module, paged: ?q=&page=1&pageSize=20.
   */
  @Get(':module')
  async module(
    @CurrentUserId() userId: number,
    @Param('module') module: string,
    @Query('q') q = '',
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ): Promise<SearchPage> {
    const key = parseModule(module);
    const query = q.trim();
    if (query.length < MIN_QUERY) {
      return { query, module: key, total: 0, results: [] };
    }
    return this.search.module(
      userId,
      key,
      query,
      clamp(parseWholeNumber('page', page), 1, 10_000),
      clamp(parseWholeNumber('pageSize', pageSize), 20, 50),
    );
  }
}
