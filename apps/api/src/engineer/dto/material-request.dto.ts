import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class MaterialLineDto {
  @IsInt()
  itemId: number;

  @IsInt({ message: 'Sasia duhet të jetë numër i plotë' })
  @Min(1, { message: 'Sasia duhet të jetë më e madhe se 0' })
  @Max(10_000_000)
  quantity: number;
}

// POST /engineer/stock/requests: one stock request per line, for a project.
export class CreateMaterialRequestDto {
  @IsInt({ message: 'Zgjidhni projektin' })
  projectId: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Shtoni të paktën një artikull' })
  @ArrayMaxSize(20, { message: 'Të shumtën 20 artikuj në një kërkesë' })
  @ValidateNested({ each: true })
  @Type(() => MaterialLineDto)
  lines: MaterialLineDto[];
}
