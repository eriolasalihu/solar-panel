import { ArrayMaxSize, IsArray, IsBoolean, IsObject } from 'class-validator';

// POST /stock/import: rows read from an Excel sheet by the app.
// Rows are checked one by one in the service, so a bad row becomes an entry
// in `errors` (with its row number) instead of failing the whole upload.
export class StockImportDto {
  // true = only show what would happen; nothing is saved.
  @IsBoolean()
  dryRun: boolean;

  @IsArray()
  @ArrayMaxSize(1000, { message: 'Të shumtën 1000 rreshta për import' })
  @IsObject({ each: true })
  rows: Record<string, unknown>[];
}
