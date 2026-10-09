import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// PUT /field/my/drafts: the phone's report draft (text values only).
export class SaveDraftDto {
  @IsString({ message: 'Çelësi i draftit mungon.' })
  @MaxLength(120, { message: 'Çelësi i draftit është shumë i gjatë.' })
  @Matches(/^[A-Za-z0-9:_-]+$/, {
    message: 'Çelësi i draftit nuk është i vlefshëm.',
  })
  key: string;

  @IsOptional()
  @IsInt({ message: 'projectId duhet të jetë numër i plotë.' })
  projectId?: number | null;

  @IsOptional()
  @IsInt({ message: 'reportId duhet të jetë numër i plotë.' })
  reportId?: number | null;

  @IsObject({ message: 'Drafti duhet të jetë një objekt.' })
  data: Record<string, unknown>;
}
