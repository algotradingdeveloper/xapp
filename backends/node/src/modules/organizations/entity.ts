import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
} from "typeorm";
import type { OrganizationStatus, OrganizationPlan } from "../../shared/constants.js";
import { UserEntity } from "../users/entity.js";
import { TeamEntity } from "../teams/entity.js";

@Entity("organizations")
@Index("IDX_organizations_slug", ["slug"], { unique: true })
@Index("IDX_organizations_status", ["status"])
export class OrganizationEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 255, unique: true })
  slug!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "varchar", length: 2048, name: "logo_url", nullable: true })
  logoUrl!: string | null;

  @Column({ type: "varchar", length: 20, default: "active" })
  status!: OrganizationStatus;

  @Column({ type: "varchar", length: 20, default: "free" })
  plan!: OrganizationPlan;

  @Column({ type: "uuid", name: "owner_id", nullable: true })
  ownerId!: string | null;

  @Column({ type: "jsonb", nullable: true })
  settings!: Record<string, unknown> | null;

  @Column({ type: "boolean", name: "is_deleted", default: false })
  isDeleted!: boolean;

  @Column({ type: "timestamptz", name: "deleted_at", nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;

  @OneToMany(() => UserEntity, (user) => user.organization)
  users!: UserEntity[];

  @OneToMany(() => TeamEntity, (team) => team.organization)
  teams!: TeamEntity[];
}
