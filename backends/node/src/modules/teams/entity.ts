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
import type { TeamRole } from "../../shared/constants.js";
import { OrganizationEntity } from "../organizations/entity.js";

@Entity("teams")
@Index("IDX_teams_organization_id", ["organizationId"])
@Index("IDX_teams_slug_org", ["slug", "organizationId"], { unique: true })
export class TeamEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 255 })
  name!: string;

  @Column({ type: "varchar", length: 255 })
  slug!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId!: string;

  @Column({ type: "int", name: "member_count", default: 0 })
  memberCount!: number;

  @Column({ type: "jsonb", nullable: true })
  metadata!: Record<string, string> | null;

  @Column({ type: "boolean", name: "is_deleted", default: false })
  isDeleted!: boolean;

  @Column({ type: "timestamptz", name: "deleted_at", nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;

  @ManyToOne(() => OrganizationEntity, (org) => org.teams, { onDelete: "CASCADE" })
  @JoinColumn({ name: "organization_id" })
  organization!: OrganizationEntity;
}

@Entity("team_members")
@Index("IDX_team_members_team_user", ["teamId", "userId"], { unique: true })
export class TeamMemberEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "team_id" })
  teamId!: string;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @Column({ type: "varchar", length: 20, default: "member" })
  role!: TeamRole;

  @CreateDateColumn({ type: "timestamptz", name: "joined_at" })
  joinedAt!: Date;

  @ManyToOne(() => TeamEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "team_id" })
  team!: TeamEntity;
}
