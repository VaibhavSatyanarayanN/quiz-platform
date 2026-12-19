import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Organization } from '../../organizations/entities/organization.entity.js';
import { SubscriptionPlan } from './subscription-plan.entity.js';

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'halted'
  | 'cancelled';

@Entity('organization_subscriptions')
export class OrganizationSubscription {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid', unique: true })
  organizationId: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({ name: 'plan_id', type: 'uuid' })
  planId: string;

  @ManyToOne(() => SubscriptionPlan, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plan_id' })
  plan: SubscriptionPlan;

  @Column({ name: 'razorpay_customer_id', type: 'varchar', length: 100, nullable: true })
  razorpayCustomerId: string | null;

  @Column({
    name: 'razorpay_subscription_id',
    type: 'varchar',
    length: 100,
    unique: true,
    nullable: true,
  })
  razorpaySubscriptionId: string | null;

  @Column({ type: 'varchar', length: 24, default: 'trialing' })
  status: SubscriptionStatus;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt: Date | null;

  @Column({ name: 'current_period_start', type: 'timestamptz', nullable: true })
  currentPeriodStart: Date | null;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd: Date | null;

  @Column({ name: 'cancel_at_period_end', default: false })
  cancelAtPeriodEnd: boolean;

  @Column({ name: 'bonus_ai_credits', type: 'integer', default: 0 })
  bonusAiCredits: number;

  @Column({ name: 'custom_monthly_ai_generations', type: 'integer', nullable: true })
  customMonthlyAiGenerations: number | null;

  @Column({ name: 'custom_max_students', type: 'integer', nullable: true })
  customMaxStudents: number | null;

  @Column({ name: 'custom_max_teachers', type: 'integer', nullable: true })
  customMaxTeachers: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
