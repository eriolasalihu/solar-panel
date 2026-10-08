import { PartialType } from '@nestjs/mapped-types';
import { CreateLeadDto } from './create-lead.dto';

// Same fields as CreateLeadDto, all optional (for PATCH).
export class UpdateLeadDto extends PartialType(CreateLeadDto, {
  skipNullProperties: false,
}) {}
