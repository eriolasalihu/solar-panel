import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const n = (label: string) => ({
  message: `${label} duhet të jetë numër`,
});
const range = (label: string, min: number, max: number) => [
  Min(min, { message: `${label} duhet të jetë nga ${min} deri në ${max}` }),
  Max(max, { message: `${label} duhet të jetë nga ${min} deri në ${max}` }),
];
const atLeast0 = (label: string) =>
  Min(0, { message: `${label} nuk mund të jetë negative` });

/** Applies several property decorators as one. */
const all =
  (...decorators: PropertyDecorator[]): PropertyDecorator =>
  (target, key) =>
    decorators.forEach((d) => d(target, key));

// The numbers the engineer sets once ("Cilësimet"), with the allowed ranges.
export class CalcParamsDto {
  // kWh per kWp a year; null = the city's value.
  @IsOptional()
  @IsNumber({}, n('Prodhimi specifik'))
  @all(...range('Prodhimi specifik', 500, 2500))
  specificYieldOverride: number | null;

  @IsNumber({}, n('Raporti DC/AC'))
  @all(...range('Raporti DC/AC', 1, 1.5))
  dcAcRatio: number;

  @IsNumber({}, n('Sipërfaqja e panelit'))
  @all(...range('Sipërfaqja e panelit', 0.5, 5))
  panelAreaM2: number;

  @IsNumber({}, n('Faktori i hapësirës'))
  @all(...range('Faktori i hapësirës', 0.5, 2))
  spaceFactor: number;

  @IsNumber({}, n('Faktori i të ftohtit'))
  @all(...range('Faktori i të ftohtit', 0.5, 2))
  coldFactor: number;

  @IsNumber({}, n('Rezerva e kabllos'))
  @all(...range('Rezerva e kabllos', 0.5, 2))
  cableReserve: number;

  @IsNumber({}, n('Çmimi i rrymës'))
  @atLeast0('Çmimi i rrymës')
  @Max(100)
  electricityPrice: number;

  @IsNumber({}, n('Marzha'))
  @all(...range('Marzha', 0, 100))
  marginPct: number;

  @IsNumber({}, n('Puna'))
  @atLeast0('Puna')
  @Max(1_000_000)
  labourPerKwp: number;

  @IsNumber({}, n('Transporti'))
  @atLeast0('Transporti')
  @Max(1_000_000)
  transportEur: number;

  @IsNumber({}, n('Konstruksioni'))
  @atLeast0('Konstruksioni')
  @Max(1_000_000)
  mountingPerPanel: number;

  @IsNumber({}, n('Kablloja DC'))
  @atLeast0('Kablloja DC')
  @Max(1_000_000)
  cablePerM: number;
}

export class CityYieldDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani emrin e qytetit' })
  @MaxLength(60)
  city: string;

  @IsNumber({}, n('Prodhimi i qytetit'))
  @all(...range('Prodhimi i qytetit', 500, 2500))
  yield: number;
}

// PUT /engineer/settings
export class UpdateCalcSettingsDto {
  @ValidateNested()
  @Type(() => CalcParamsDto)
  params: CalcParamsDto;

  @IsArray()
  @ArrayMinSize(1, { message: 'Shtoni të paktën një qytet' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CityYieldDto)
  cityYields: CityYieldDto[];

  // null = the first CABLE / MOUNTING product of the stock.
  @IsOptional()
  @IsInt()
  cableProductId: number | null;

  @IsOptional()
  @IsInt()
  mountingProductId: number | null;
}
