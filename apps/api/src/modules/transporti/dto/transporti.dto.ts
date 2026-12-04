import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  TransportKind,
  TransportLineCondition,
  TransportMissingOutcome,
  TransportTruckAccess,
  TransportUnloading,
} from '@prisma/client';

// Request bodies of /transporti. These check the shape; TransportiService
// checks the meaning (states, who may, stock, the site).

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';
const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;
const HOUR_MESSAGE = 'Ora duhet të jetë në formatin HH:mm';
/** A signature drawn on the phone: a PNG data URL, small. */
const SIGNATURE = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;
const SIGNATURE_MAX = 80_000;
const MAX_CENTS = 10_000_000; // €100.000 for one trip is surely a typo

/** "Objekti: si pranohet materiali" */
export class SiteProfileDto {
  @IsEnum(TransportTruckAccess)
  truckAccess: TransportTruckAccess;

  @IsEnum(TransportUnloading)
  unloading: TransportUnloading;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  liftingNote?: string | null;

  @IsString()
  @MinLength(2, { message: 'Shkruani ku vendosen paletat.' })
  @MaxLength(300)
  palletPlace: string;

  @IsInt()
  receiverId: number;

  @IsOptional()
  @IsInt()
  backupReceiverId?: number | null;

  @IsString()
  @MinLength(2, { message: 'Shkruani orët e pranimit.' })
  @MaxLength(60)
  receivingHours: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxPalletsOnSite?: number | null;

  /** One way from the depot (ACE's own vehicle is priced per km). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  distanceKm?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class RequestLineDto {
  @IsInt()
  productId: number;

  /** Asked in pallets (the packing is known); otherwise null. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  pallets?: number | null;

  /** Pieces; with pallets, the server works it out again. */
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;
}

/** "Kërko transport" */
export class CreateRequestDto {
  /** Depot → site (default), or straight from customs. */
  @IsOptional()
  @IsEnum([TransportKind.DOREZIM_NE_OBJEKT, TransportKind.DIREKT_NGA_DOGANA])
  kind?: TransportKind;

  /** Straight from customs: the release (ZHD-…); its product and quantity are the line. */
  @ValidateIf(
    (o: CreateRequestDto) => o.kind === TransportKind.DIREKT_NGA_DOGANA,
  )
  @IsInt({ message: 'Zgjidhni zhdoganimin.' })
  customsReleaseId?: number;

  /** The Terreni phase the material is for. */
  @IsOptional()
  @IsInt()
  phaseId?: number | null;

  @ValidateIf(
    (o: CreateRequestDto) => o.kind !== TransportKind.DIREKT_NGA_DOGANA,
  )
  @IsArray()
  @ArrayMinSize(1, { message: 'Zgjidhni të paktën një material.' })
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => RequestLineDto)
  lines: RequestLineDto[] = [];

  @IsOptional()
  @IsInt()
  fromWarehouseId?: number | null;

  /** Straight from a Furnitor to the site: no depot stock is reserved. */
  @IsOptional()
  @IsInt()
  fromSupplierId?: number | null;

  @Matches(DAY, { message: DAY_MESSAGE })
  neededBy: string;

  /** Defaults to the site's. */
  @IsOptional()
  @IsEnum(TransportUnloading)
  unloading?: TransportUnloading;

  /** Defaults to the site's receiver. */
  @IsOptional()
  @IsInt()
  receiverId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  /** Sent by the form, so a repeated call makes no second request. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  clientKey?: string;
}

export class ReasonDto {
  @IsString()
  @MinLength(3, { message: 'Shkruani arsyen.' })
  @MaxLength(500)
  reason: string;
}

export class ReturnLineDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;

  @IsEnum(TransportLineCondition)
  condition: TransportLineCondition;
}

/** "Kthe material": leftovers or broken pieces back to a depot. */
export class ReturnDto {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ReturnLineDto)
  lines: ReturnLineDto[] = [];

  /** Empty pallets that go back too. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  emptyPallets?: number | null;

  @IsInt({ message: 'Zgjidhni depon ku kthehet.' })
  toWarehouseId: number;

  /** null: «Pa afat», it rides on a truck that goes there anyway. */
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  neededBy?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clientKey?: string;
}

/** Besi plans one or more requests of one site onto one trip. */
export class PlanDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  requestIds: number[];

  @Matches(DAY, { message: DAY_MESSAGE })
  day: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowFrom: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowTo: string;

  /** "Ngarkimi në depo": the loading hour. */
  @IsOptional()
  @Matches(HOUR, { message: HOUR_MESSAGE })
  loadAt?: string | null;

  /** A roof: the crane's hours beside the truck's window (rule 4). */
  @IsOptional()
  @Matches(HOUR, { message: HOUR_MESSAGE })
  craneFrom?: string | null;

  @IsOptional()
  @Matches(HOUR, { message: HOUR_MESSAGE })
  craneTo?: string | null;

  /** One way, for ACE's own vehicle priced per km. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  distanceKm?: number | null;

  /** One of «Automjetet»; or a vehicle typed by hand. */
  @IsOptional()
  @IsInt()
  vehicleId?: number | null;

  @ValidateIf((o: PlanDto) => !o.vehicleId)
  @IsString()
  @MinLength(2, { message: 'Zgjidhni automjetin.' })
  @MaxLength(120)
  vehicle?: string;

  /** «Çmimi i dakorduar», in cents. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  priceCents?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  carrier?: string | null;

  /** A typed vehicle's carrier as a Furnitor of type TRANSPORT. */
  @IsOptional()
  @IsInt()
  carrierSupplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  driverName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  plate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class ReadyDto {
  /** Besi marking it after a phone call: "U konfirmua me telefon". */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string | null;
}

/** "U ngarkua" at the depot. */
export class LoadDto {
  /** Every line of the trip, ticked one by one. */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  checkedLineIds: number[];

  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e shoferit.' })
  @MaxLength(120)
  driverName: string;

  @IsString()
  @MinLength(2, { message: 'Shkruani targën.' })
  @MaxLength(20)
  plate: string;

  /** The driver signs the fletëdërgesa on the phone. */
  @Matches(SIGNATURE, { message: 'Shoferi duhet të nënshkruajë.' })
  @MaxLength(SIGNATURE_MAX, { message: 'Nënshkrimi është shumë i madh.' })
  signature: string;
}

export class ReceiveLineDto {
  @IsInt()
  lineId: number;

  /** Arrived, broken ones included. */
  @IsInt()
  @Min(0)
  received: number;

  /** Of the received, broken. */
  @IsInt()
  @Min(0)
  damaged: number;
}

/** "U pranua" on site. */
export class ReceiveDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ReceiveLineDto)
  lines: ReceiveLineDto[];

  /** Needed when something is broken or missing. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  /** A return riding on this truck: what was put on it, per return line. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => HandOverLineDto)
  handedOver?: HandOverLineDto[];

  @Matches(SIGNATURE, { message: 'Marrësi duhet të nënshkruajë.' })
  @MaxLength(SIGNATURE_MAX, { message: 'Nënshkrimi është shumë i madh.' })
  signature: string;
}

export class HandOverLineDto {
  @IsInt()
  lineId: number;

  @IsInt()
  @Min(0)
  quantity: number;
}

/** "Kthimi u pranua në depo": counted back in, per return line. */
export class ReturnReceiveDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => HandOverLineDto)
  lines: HandOverLineDto[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

/** Step 6: Besi confirms the final price; an extra needs its reason. */
export class CloseDto {
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  priceCents: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  extraCents?: number | null;

  @ValidateIf((o: CloseDto) => (o.extraCents ?? 0) > 0)
  @IsString()
  @MinLength(3, { message: 'Shkruani arsyen e shtesës.' })
  @MaxLength(300)
  extraReason?: string | null;
}

/** The carrier's claim is settled. */
export class ClaimCloseDto {
  @IsString()
  @MinLength(3, { message: 'Shkruani si u zgjidh.' })
  @MaxLength(500)
  resolution: string;
}

/** One of «Automjetet». */
export class VehicleDto {
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e automjetit.' })
  @MaxLength(80)
  name: string;

  /** null: ACE's own. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  carrier?: string | null;

  @IsEnum(TransportTruckAccess)
  size: TransportTruckAccess;

  @IsInt()
  @Min(100)
  @Max(60_000)
  maxKg: number;

  @IsInt()
  @Min(1)
  @Max(40)
  palletPlaces: number;

  @IsBoolean()
  hasCrane: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  priceCents?: number | null;

  /** ACE's own: the rate per km, in cents. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  ratePerKmCents?: number | null;

  /** The carrier as a Furnitor (type TRANSPORT): its name becomes `carrier`. */
  @IsOptional()
  @IsInt()
  carrierSupplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /** The usual price of each route (depot → one site), §9 / §12. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => RoutePriceDto)
  routePrices?: RoutePriceDto[];
}

/** A vehicle's usual price to one site. */
export class RoutePriceDto {
  @IsInt()
  projectId: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  priceCents: number;
}

/** A product's packing list (blueprint §5.1). */
export class PackingDto {
  @IsInt()
  @Min(1)
  @Max(10_000)
  piecesPerPallet: number;

  @IsInt()
  @Min(1)
  @Max(5_000)
  palletWeightKg: number;

  @IsBoolean()
  palletStackable: boolean;

  /** Rule 7: three or four short lines from the maker's manual. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  handling?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Matches(/^https?:\/\//, { message: 'Linku duhet të fillojë me http.' })
  manualUrl?: string | null;
}

/** "Shto X panele te KR-…" */
export class AddToRequestDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;
}

/** «E kthyer»: the truck got there and could not unload. */
export class BounceDto {
  @IsString()
  @MinLength(3, { message: 'Shkruani pse nuk u shkarkua.' })
  @MaxLength(500)
  reason: string;

  /** The extra cost of the wasted trip, in cents (with the reason above). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  extraCents?: number | null;
}

/** Besi moves a held or bounced trip to another day. */
export class RescheduleDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  day: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowFrom: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowTo: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string | null;
}

/** What became of pieces that did not arrive. */
export class SettleMissingDto {
  @IsEnum(TransportMissingOutcome)
  outcome: TransportMissingOutcome;

  @IsString()
  @MinLength(3, { message: 'Shkruani çka ndodhi me copat.' })
  @MaxLength(300)
  note: string;
}

export class DepotLineDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;
}

/** A depot trip: into the depot (HYRJE_NE_DEPO) or between two (MES_DEPOVE). */
export class DepotTripDto {
  @IsEnum([TransportKind.HYRJE_NE_DEPO, TransportKind.MES_DEPOVE])
  kind: TransportKind;

  /** HYRJE_NE_DEPO: from a Furnitor, or a customs release. */
  @IsOptional()
  @IsInt()
  fromSupplierId?: number | null;

  @IsOptional()
  @IsInt()
  customsReleaseId?: number | null;

  /** MES_DEPOVE: from this depot. */
  @IsOptional()
  @IsInt()
  fromWarehouseId?: number | null;

  @IsInt()
  toWarehouseId: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DepotLineDto)
  lines: DepotLineDto[];

  @Matches(DAY, { message: DAY_MESSAGE })
  day: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowFrom: string;

  @Matches(HOUR, { message: HOUR_MESSAGE })
  windowTo: string;

  @IsOptional()
  @IsInt()
  vehicleId?: number | null;

  @ValidateIf((o: DepotTripDto) => !o.vehicleId)
  @IsString()
  @MinLength(2, { message: 'Zgjidhni automjetin.' })
  @MaxLength(120)
  vehicle?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  priceCents?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

/** Erza: these trips are paid by this carrier's bill. */
export class MatchBillDto {
  @IsInt()
  billId: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  transportIds: number[];
}
