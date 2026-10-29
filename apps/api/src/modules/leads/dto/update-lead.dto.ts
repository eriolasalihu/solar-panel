import { PartialType } from '@nestjs/swagger';
import { CreateLeadDto } from './create-lead.dto';

// Same fields as CreateLeadDto, all optional (for PATCH).
export class UpdateLeadDto extends PartialType(CreateLeadDto, {
  skipNullProperties: false,
}) {}
