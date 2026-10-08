import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

// Same fields as CreateProductDto, all optional (for PATCH).
// stockQuantity is accepted only if unchanged: stock moves through /stock.
export class UpdateProductDto extends PartialType(CreateProductDto, {
  skipNullProperties: false,
}) {}
