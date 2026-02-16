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

@Entity("roles")
@Index("IDX_roles_name_org", ["name", "organizationId"], { unique: true })
@Index("IDX_roles_organization_id", ["organizationId"])
export class RoleEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ type: "varchar", length: 255, name: "display_name", nullable: true })
  displayName!: string | null;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId!: string;

  @Column({ type: "boolean", name: "is_built_in", default: false })
  isBuiltIn!: boolean;

  @Column({ type: "int", name: "user_count", default: 0 })
  userCount!: number;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}

@Entity("permissions")
@Index("IDX_permissions_name", ["name"], { unique: true })
export class PermissionEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name!: string;

  @Column({ type: "varchar", length: 255, name: "display_name", nullable: true })
  displayName!: string | null;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "varchar", length: 100 })
  resource!: string;

  @Column({ type: "varchar", length: 50 })
  action!: string;

  @Column({ type: "boolean", name: "is_deprecated", default: false })
  isDeprecated!: boolean;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}

@Entity("role_permissions")
@Index("IDX_role_permissions_role_perm", ["roleId", "permissionId"], { unique: true })
export class RolePermissionEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "role_id" })
  roleId!: string;

  @Column({ type: "uuid", name: "permission_id" })
  permissionId!: string;

  @Column({ type: "uuid", name: "assigned_by", nullable: true })
  assignedBy!: string | null;

  @Column({ type: "jsonb", nullable: true })
  conditions!: Record<string, string> | null;

  @CreateDateColumn({ type: "timestamptz", name: "assigned_at" })
  assignedAt!: Date;

  @ManyToOne(() => RoleEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "role_id" })
  role!: RoleEntity;

  @ManyToOne(() => PermissionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "permission_id" })
  permission!: PermissionEntity;
}

/**
 * User-to-role assignment entity.
 */
@Entity("user_roles")
@Index("IDX_user_roles_user_role", ["userId", "roleId"], { unique: true })
export class UserRoleEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "user_id" })
  userId!: string;

  @Column({ type: "uuid", name: "role_id" })
  roleId!: string;

  @Column({ type: "uuid", name: "assigned_by", nullable: true })
  assignedBy!: string | null;

  @Column({ type: "timestamptz", name: "expires_at", nullable: true })
  expiresAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "assigned_at" })
  assignedAt!: Date;

  @ManyToOne(() => RoleEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "role_id" })
  role!: RoleEntity;
}
