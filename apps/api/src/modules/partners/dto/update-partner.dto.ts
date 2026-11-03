import { PartialType } from '@nestjs/swagger';
import { CreatePartnerDto } from './create-partner.dto';

// Same fields as CreatePartnerDto, but all optional (for PATCH).
export class UpdatePartnerDto extends PartialType(CreatePartnerDto, {
  skipNullProperties: false,
}) {}
