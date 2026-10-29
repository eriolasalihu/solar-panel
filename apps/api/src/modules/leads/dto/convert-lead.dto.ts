import { IsBoolean, IsString, MaxLength } from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// The body for POST /leads/:id/convert. Everything is optional.
export class ConvertLeadDto {
  // Also open a deal in the pipeline (stage LEAD). Default true.
  @IsOptionalNotNull()
  @IsBoolean()
  createProject?: boolean;

  // Title for that deal. Default: "<estimated kW> kW – <name>".
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(200)
  projectTitle?: string;
}
