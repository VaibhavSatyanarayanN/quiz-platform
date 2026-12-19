import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

@Entity('organization_usage_monthly')
@Unique(['organizationId', 'periodYm'])
export class OrganizationUsageMonthly {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'period_ym', type: 'varchar', length: 7 })
  periodYm: string;

  @Column({ name: 'ai_generations_used', type: 'integer', default: 0 })
  aiGenerationsUsed: number;

  @Column({ name: 'whatsapp_messages_sent', type: 'integer', default: 0 })
  whatsappMessagesSent: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
