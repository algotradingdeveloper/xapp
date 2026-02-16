import { type Repository, ILike, type FindOptionsWhere } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { RoleEntity, PermissionEntity, RolePermissionEntity, UserRoleEntity } from "./entity.js";
import { type PaginationParams, calculateOffset } from "../../core/pagination.js";
import type { ListRolesQuery, ListPermissionsQuery } from "./schema.js";

export class RoleRepository {
  private get repo(): Repository<RoleEntity> {
    return getDataSource().getRepository(RoleEntity);
  }

  async create(data: Partial<RoleEntity>): Promise<RoleEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findById(id: string): Promise<RoleEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findAll(
    organizationId: string,
    query: ListRolesQuery,
    params: PaginationParams,
  ): Promise<[RoleEntity[], number]> {
    const where: FindOptionsWhere<RoleEntity> = { organizationId };

    if (query.search) {
      where.name = ILike(`%${query.search}%`);
    }
    if (query.isBuiltIn !== undefined) {
      where.isBuiltIn = query.isBuiltIn;
    }

    return this.repo.findAndCount({
      where,
      order: { [params.sortBy ?? "name"]: params.sortOrder ?? "ASC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async update(id: string, data: Partial<RoleEntity>): Promise<RoleEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Role ${id} not found after update`);
    }
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repo.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async existsByNameInOrg(name: string, organizationId: string, excludeId?: string): Promise<boolean> {
    const qb = this.repo
      .createQueryBuilder("role")
      .where("role.name = :name AND role.organization_id = :organizationId", {
        name,
        organizationId,
      });
    if (excludeId) {
      qb.andWhere("role.id != :excludeId", { excludeId });
    }
    const count = await qb.getCount();
    return count > 0;
  }

  async incrementUserCount(roleId: string): Promise<void> {
    await this.repo.increment({ id: roleId }, "userCount", 1);
  }

  async decrementUserCount(roleId: string): Promise<void> {
    await this.repo.decrement({ id: roleId }, "userCount", 1);
  }
}

export class PermissionRepository {
  private get repo(): Repository<PermissionEntity> {
    return getDataSource().getRepository(PermissionEntity);
  }

  async findById(id: string): Promise<PermissionEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findAll(
    query: ListPermissionsQuery,
    params: PaginationParams,
  ): Promise<[PermissionEntity[], number]> {
    const where: FindOptionsWhere<PermissionEntity> = {};

    if (query.resource) {
      where.resource = query.resource;
    }
    if (query.action) {
      where.action = query.action;
    }
    if (query.search) {
      where.name = ILike(`%${query.search}%`);
    }

    return this.repo.findAndCount({
      where,
      order: { name: "ASC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }
}

export class RolePermissionRepository {
  private get repo(): Repository<RolePermissionEntity> {
    return getDataSource().getRepository(RolePermissionEntity);
  }

  async create(data: Partial<RolePermissionEntity>): Promise<RolePermissionEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findByRoleId(roleId: string): Promise<RolePermissionEntity[]> {
    return this.repo.find({
      where: { roleId },
      relations: ["permission"],
    });
  }

  async findByRoleAndPermission(roleId: string, permissionId: string): Promise<RolePermissionEntity | null> {
    return this.repo.findOne({
      where: { roleId, permissionId },
    });
  }

  async delete(roleId: string, permissionId: string): Promise<boolean> {
    const result = await this.repo.delete({ roleId, permissionId });
    return (result.affected ?? 0) > 0;
  }

  async countByRoleId(roleId: string): Promise<number> {
    return this.repo.count({ where: { roleId } });
  }
}

export class UserRoleRepository {
  private get repo(): Repository<UserRoleEntity> {
    return getDataSource().getRepository(UserRoleEntity);
  }

  async create(data: Partial<UserRoleEntity>): Promise<UserRoleEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findByUserId(userId: string): Promise<UserRoleEntity[]> {
    return this.repo.find({
      where: { userId },
      relations: ["role"],
    });
  }

  async findByUserAndRole(userId: string, roleId: string): Promise<UserRoleEntity | null> {
    return this.repo.findOne({
      where: { userId, roleId },
    });
  }

  async delete(userId: string, roleId: string): Promise<boolean> {
    const result = await this.repo.delete({ userId, roleId });
    return (result.affected ?? 0) > 0;
  }

  async countByRoleId(roleId: string): Promise<number> {
    return this.repo.count({ where: { roleId } });
  }

  async getRoleNamesForUser(userId: string): Promise<string[]> {
    const assignments = await this.repo.find({
      where: { userId },
      relations: ["role"],
    });
    return assignments.map((a) => a.role.name);
  }
}
