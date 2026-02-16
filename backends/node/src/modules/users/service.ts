import crypto from "node:crypto";
import { hashPassword } from "../../core/auth.js";
import { ConflictError, NotFoundError, ValidationError } from "../../core/errors.js";
import { paginatedResult, type PaginationParams, type PaginatedResponse } from "../../core/pagination.js";
import type { AuthenticatedUser } from "../../core/auth.js";
import { UserRepository } from "./repository.js";
import { UserRoleRepository, RoleRepository } from "../roles/repository.js";
import { DeviceRepository } from "../devices/repository.js";
import { ApiKeyRepository } from "../api-keys/repository.js";
import { UserEntity } from "./entity.js";
import type { DeviceEntity } from "../devices/entity.js";
import type { ApiKeyEntity } from "../api-keys/entity.js";
import type {
  CreateUserInput,
  UpdateUserInput,
  PatchUserInput,
  ListUsersQuery,
  AssignRoleInput,
} from "./schema.js";

export class UserService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly userRoleRepo: UserRoleRepository,
    private readonly roleRepo: RoleRepository,
    private readonly deviceRepo?: DeviceRepository,
    private readonly apiKeyRepo?: ApiKeyRepository,
  ) {}

  async create(
    input: CreateUserInput,
    currentUser: AuthenticatedUser,
  ): Promise<UserEntity> {
    if (await this.userRepo.existsByEmail(input.email)) {
      throw new ConflictError("A user with this email already exists");
    }

    const passwordHash = input.password
      ? await hashPassword(input.password)
      : await hashPassword(crypto.randomUUID()); // Temporary password

    const user = await this.userRepo.create({
      email: input.email,
      displayName: input.displayName,
      passwordHash,
      organizationId: currentUser.organizationId,
      status: "active",
      emailVerified: false,
    });

    // Assign roles if provided
    if (input.roleIds?.length) {
      for (const roleId of input.roleIds) {
        await this.userRoleRepo.create({
          userId: user.id,
          roleId,
          assignedBy: currentUser.id,
        });
      }
    }

    return user;
  }

  async findById(id: string): Promise<UserEntity> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new NotFoundError("User", id);
    }
    return user;
  }

  async findAll(
    currentUser: AuthenticatedUser,
    query: ListUsersQuery,
    params: PaginationParams,
  ): Promise<PaginatedResponse<UserEntity>> {
    const [data, total] = await this.userRepo.findAll(
      currentUser.organizationId,
      query,
      params,
    );
    return paginatedResult(data, total, params);
  }

  async update(
    id: string,
    input: UpdateUserInput,
    _currentUser: AuthenticatedUser,
  ): Promise<UserEntity> {
    const user = await this.findById(id);

    return this.userRepo.update(user.id, {
      displayName: input.displayName,
      avatarUrl: input.avatarUrl ?? user.avatarUrl,
      status: input.status ?? user.status,
    });
  }

  async patch(
    id: string,
    input: PatchUserInput,
    _currentUser: AuthenticatedUser,
  ): Promise<UserEntity> {
    await this.findById(id);

    const updateData: Partial<UserEntity> = {};
    if (input.displayName !== undefined) updateData.displayName = input.displayName;
    if (input.avatarUrl !== undefined) updateData.avatarUrl = input.avatarUrl;
    if (input.status !== undefined) updateData.status = input.status;

    return this.userRepo.update(id, updateData);
  }

  async delete(id: string, _currentUser: AuthenticatedUser): Promise<void> {
    await this.findById(id);
    await this.userRepo.softDelete(id);
  }

  async activate(id: string): Promise<UserEntity> {
    const user = await this.findById(id);
    if (user.status === "active") {
      throw new ValidationError("User is already active");
    }
    return this.userRepo.update(id, { status: "active" });
  }

  async deactivate(id: string, _reason?: string): Promise<UserEntity> {
    const user = await this.findById(id);
    if (user.status === "inactive") {
      throw new ValidationError("User is already inactive");
    }
    return this.userRepo.update(id, { status: "inactive" });
  }

  async getUserRoles(userId: string): Promise<unknown[]> {
    await this.findById(userId);
    const assignments = await this.userRoleRepo.findByUserId(userId);
    return assignments.map((a) => ({
      id: a.id,
      roleId: a.role.id,
      roleName: a.role.name,
      userId: a.userId,
      assignedAt: a.assignedAt,
      assignedBy: a.assignedBy,
      expiresAt: a.expiresAt,
    }));
  }

  async assignRole(
    userId: string,
    input: AssignRoleInput,
    currentUser: AuthenticatedUser,
  ): Promise<unknown> {
    await this.findById(userId);

    const role = await this.roleRepo.findById(input.roleId);
    if (!role) {
      throw new NotFoundError("Role", input.roleId);
    }

    const existing = await this.userRoleRepo.findByUserAndRole(userId, input.roleId);
    if (existing) {
      throw new ConflictError("The user already has this role assigned");
    }

    const assignment = await this.userRoleRepo.create({
      userId,
      roleId: input.roleId,
      assignedBy: currentUser.id,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    });

    await this.roleRepo.incrementUserCount(input.roleId);

    return {
      id: assignment.id,
      roleId: role.id,
      roleName: role.name,
      userId,
      assignedAt: assignment.assignedAt,
      assignedBy: currentUser.id,
      expiresAt: assignment.expiresAt,
    };
  }

  async removeRole(userId: string, roleId: string): Promise<void> {
    await this.findById(userId);
    const deleted = await this.userRoleRepo.delete(userId, roleId);
    if (!deleted) {
      throw new NotFoundError("Role assignment");
    }
    await this.roleRepo.decrementUserCount(roleId);
  }

  async getUserDevices(
    userId: string,
    params: PaginationParams,
  ): Promise<PaginatedResponse<DeviceEntity>> {
    await this.findById(userId);
    if (!this.deviceRepo) {
      throw new Error("DeviceRepository is not configured");
    }
    const [data, total] = await this.deviceRepo.findByUser(userId, params);
    return paginatedResult(data, total, params);
  }

  async getUserApiKeys(
    userId: string,
    params: PaginationParams,
  ): Promise<PaginatedResponse<ApiKeyEntity>> {
    await this.findById(userId);
    if (!this.apiKeyRepo) {
      throw new Error("ApiKeyRepository is not configured");
    }
    const [data, total] = await this.apiKeyRepo.findByUser(userId, params);
    return paginatedResult(data, total, params);
  }
}
