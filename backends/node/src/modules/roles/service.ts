import { ConflictError, NotFoundError, ForbiddenError } from "../../core/errors.js";
import { paginatedResult, type PaginationParams, type PaginatedResponse } from "../../core/pagination.js";
import type { AuthenticatedUser } from "../../core/auth.js";
import {
  RoleRepository,
  PermissionRepository,
  RolePermissionRepository,
} from "./repository.js";
import { RoleEntity, PermissionEntity, RolePermissionEntity } from "./entity.js";
import type {
  CreateRoleInput,
  UpdateRoleInput,
  ListRolesQuery,
  AssignPermissionInput,
  ListPermissionsQuery,
} from "./schema.js";

export class RoleService {
  constructor(
    private readonly roleRepo: RoleRepository,
    private readonly permissionRepo: PermissionRepository,
    private readonly rolePermissionRepo: RolePermissionRepository,
  ) {}

  async create(
    input: CreateRoleInput,
    currentUser: AuthenticatedUser,
  ): Promise<RoleEntity> {
    if (await this.roleRepo.existsByNameInOrg(input.name, currentUser.organizationId)) {
      throw new ConflictError("A role with this name already exists in the organization");
    }

    const role = await this.roleRepo.create({
      name: input.name,
      displayName: input.displayName ?? null,
      description: input.description ?? null,
      organizationId: currentUser.organizationId,
      isBuiltIn: false,
      userCount: 0,
    });

    // Assign permissions if provided
    if (input.permissionIds?.length) {
      for (const permissionId of input.permissionIds) {
        await this.rolePermissionRepo.create({
          roleId: role.id,
          permissionId,
          assignedBy: currentUser.id,
        });
      }
    }

    return role;
  }

  async findById(id: string): Promise<RoleEntity> {
    const role = await this.roleRepo.findById(id);
    if (!role) {
      throw new NotFoundError("Role", id);
    }
    return role;
  }

  async findAll(
    currentUser: AuthenticatedUser,
    query: ListRolesQuery,
    params: PaginationParams,
  ): Promise<PaginatedResponse<RoleEntity>> {
    const [data, total] = await this.roleRepo.findAll(
      currentUser.organizationId,
      query,
      params,
    );
    return paginatedResult(data, total, params);
  }

  async update(
    id: string,
    input: UpdateRoleInput,
    currentUser: AuthenticatedUser,
  ): Promise<RoleEntity> {
    const role = await this.findById(id);
    if (role.isBuiltIn) {
      throw new ForbiddenError("Built-in roles cannot be modified");
    }

    if (input.name !== role.name) {
      if (await this.roleRepo.existsByNameInOrg(input.name, currentUser.organizationId, id)) {
        throw new ConflictError("A role with this name already exists in the organization");
      }
    }

    return this.roleRepo.update(id, {
      name: input.name,
      displayName: input.displayName ?? role.displayName,
      description: input.description ?? null,
    });
  }

  async delete(id: string): Promise<void> {
    const role = await this.findById(id);
    if (role.isBuiltIn) {
      throw new ForbiddenError("Built-in roles cannot be deleted");
    }
    if (role.userCount > 0) {
      throw new ConflictError(
        "Role is still assigned to one or more users. Remove all assignments before deleting.",
      );
    }
    await this.roleRepo.delete(id);
  }

  async getRolePermissions(roleId: string): Promise<RolePermissionEntity[]> {
    await this.findById(roleId);
    return this.rolePermissionRepo.findByRoleId(roleId);
  }

  async assignPermission(
    roleId: string,
    input: AssignPermissionInput,
    currentUser: AuthenticatedUser,
  ): Promise<RolePermissionEntity> {
    const role = await this.findById(roleId);
    if (role.isBuiltIn) {
      throw new ForbiddenError("Built-in roles cannot be modified");
    }

    const permission = await this.permissionRepo.findById(input.permissionId);
    if (!permission) {
      throw new NotFoundError("Permission", input.permissionId);
    }

    const existing = await this.rolePermissionRepo.findByRoleAndPermission(
      roleId,
      input.permissionId,
    );
    if (existing) {
      throw new ConflictError("The role already has this permission assigned");
    }

    return this.rolePermissionRepo.create({
      roleId,
      permissionId: input.permissionId,
      assignedBy: currentUser.id,
      conditions: input.conditions ?? null,
    });
  }

  async removePermission(roleId: string, permissionId: string): Promise<void> {
    const role = await this.findById(roleId);
    if (role.isBuiltIn) {
      throw new ForbiddenError("Built-in roles cannot be modified");
    }

    const deleted = await this.rolePermissionRepo.delete(roleId, permissionId);
    if (!deleted) {
      throw new NotFoundError("Permission assignment");
    }
  }

  async listPermissions(
    query: ListPermissionsQuery,
    params: PaginationParams,
  ): Promise<PaginatedResponse<PermissionEntity>> {
    const [data, total] = await this.permissionRepo.findAll(query, params);
    return paginatedResult(data, total, params);
  }
}
