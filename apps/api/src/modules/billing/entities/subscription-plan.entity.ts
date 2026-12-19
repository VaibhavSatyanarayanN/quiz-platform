import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('subscription_plans')
export class SubscriptionPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'price_inr_paise', type: 'integer', default: 0 })
  priceInrPaise: number;

  @Column({ name: 'billing_interval', type: 'varchar', length: 20, default: 'monthly' })
  billingInterval: 'monthly' | 'yearly';

  @Column({ name: 'razorpay_plan_id', type: 'varchar', length: 100, nullable: true })
  razorpayPlanId: string | null;

  @Column({ name: 'max_students', type: 'integer', default: 30 })
  maxStudents: number;

  @Column({ name: 'max_teachers', type: 'integer', default: 2 })
  maxTeachers: number;

  @Column({ name: 'monthly_ai_generations', type: 'integer', default: 10 })
  monthlyAiGenerations: number;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  features: Record<string, boolean>;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
