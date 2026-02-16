import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import type { DeviceType } from "../../shared/constants.js";
import { UserEntity } from "../users/entity.js";

@Entity("devices")
@Index("IDX_devices_user_id", ["userId"])
@Index("IDX_devices_organization_id", ["organizationId"])
@Index("IDX_devices_fingerprint", ["fingerprint"], { unique: true })
export class DeviceEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 20, name: "device_type" })
  deviceType!: DeviceType;

  @Column({ type: "varchar", length: 512, unique: true })
  fingerprint!: string;

  @Column({ type: "text", name: "user_agent", nullable: true })
  userAgent!: string | null;

  @Column({ type: "varchar", length: 45, name: "ip_address", nullable: true })
  ipAddress!: string | null;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId!: string;

  @Column({ type: "boolean", default: false })
  trusted!: boolean;

  @Column({ type: "timestamptz", name: "trusted_at", nullable: true })
  trustedAt!: Date | null;

  @Column({ type: "uuid", name: "trusted_by", nullable: true })
  trustedBy!: string | null;

  @Column({ type: "timestamptz", name: "trust_expires_at", nullable: true })
  trustExpiresAt!: Date | null;

  @Column({ type: "timestamptz", name: "last_seen_at", nullable: true })
  lastSeenAt!: Date | null;

  @Column({ type: "jsonb", nullable: true })
  metadata!: Record<string, string> | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: UserEntity;
}
