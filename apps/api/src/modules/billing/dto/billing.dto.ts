import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { SubscriptionStatus } from '../entities/organization-subscription.entity.js';

export class SubscribeOrganizationDto {
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @IsInt()
  @Min(1)
  @Max(36)
  @IsOptional()
  totalCount?: number;
}

export class VerifySubscriptionCheckoutDto {
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @IsString()
  @IsNotEmpty()
  razorpaySubscriptionId: string;

  @IsString()
  @IsOptional()
  razorpayPaymentId?: string;

  @IsString()
  @IsOptional()
  razorpaySignature?: string;

  @IsString()
  @IsOptional()
  @IsIn(['razorpay', 'sandbox'])
  mode?: 'razorpay' | 'sandbox';
}

export class PurchaseTopUpDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['pack_100', 'pack_300', 'pack_1000'])
  packCode: 'pack_100' | 'pack_300' | 'pack_1000';
}

export class VerifyTopUpOrderDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['pack_100', 'pack_300', 'pack_1000'])
  packCode: 'pack_100' | 'pack_300' | 'pack_1000';

  @IsString()
  @IsNotEmpty()
  razorpayOrderId: string;

  @IsString()
  @IsOptional()
  razorpayPaymentId?: string;

  @IsString()
  @IsOptional()
  razorpaySignature?: string;

  @IsString()
  @IsOptional()
  @IsIn(['razorpay', 'sandbox'])
  mode?: 'razorpay' | 'sandbox';
}

export class AdminOverridePlanDto {
  @IsString()
  @IsNotEmpty()
  planCode: string;

  @IsString()
  @IsOptional()
  @IsIn(['trialing', 'active', 'past_due', 'halted', 'cancelled'])
  status?: SubscriptionStatus;

  @IsInt()
  @Min(1)
  @Max(365)
  @IsOptional()
  durationDays?: number;

  @IsInt()
  @Min(1)
  @Max(100000)
  @IsOptional()
  customMonthlyAiGenerations?: number | null;

  @IsInt()
  @Min(1)
  @Max(500000)
  @IsOptional()
  customMaxStudents?: number | null;

  @IsInt()
  @Min(1)
  @Max(10000)
  @IsOptional()
  customMaxTeachers?: number | null;

  @IsInt()
  @Min(0)
  @Max(100000)
  @IsOptional()
  grantBonusAiCredits?: number;

  @IsString()
  @IsOptional()
  reason?: string;
}
