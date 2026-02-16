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
import type { UserStatus } from "../../shared/constants.js";
import { OrganizationEntity } from "../organizations/entity.js";

@Entity("users")
@Index("IDX_users_email", ["email"], { unique: true })
@Index("IDX_users_organization_id", ["organizationId"])
@Index("IDX_users_status", ["status"])
export class UserEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 255, name: "display_name" })
  displayName!: string;

  @Column({ type: "varchar", length: 2048, name: "avatar_url", nullable: true })
  avatarUrl!: string | null;

  @Column({ type: "varchar", length: 512, name: "password_hash" })
  passwordHash!: string;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId!: string;

  @Column({ type: "varchar", length: 20, default: "active" })
  status!: UserStatus;

  @Column({ type: "boolean", name: "mfa_enabled", default: false })
  mfaEnabled!: boolean;

  @Column({ type: "varchar", length: 512, name: "mfa_secret", nullable: true })
  mfaSecret!: string | null;

  @Column({ type: "jsonb", name: "mfa_recovery_codes", nullable: true })
  mfaRecoveryCodes!: string[] | null;

  @Column({ type: "boolean", name: "email_verified", default: false })
  emailVerified!: boolean;

  @Column({ type: "timestamptz", name: "last_login_at", nullable: true })
  lastLoginAt!: Date | null;

  @Column({ type: "boolean", name: "is_deleted", default: false })
  isDeleted!: boolean;

  @Column({ type: "timestamptz", name: "deleted_at", nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;

  @ManyToOne(() => OrganizationEntity, (org) => org.users, { onDelete: "CASCADE" })
  @JoinColumn({ name: "organization_id" })
  organization!: OrganizationEntity;
}
