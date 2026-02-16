import { type Repository, ILike, type FindOptionsWhere } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { UserEntity } from "./entity.js";
import { type PaginationParams, calculateOffset } from "../../core/pagination.js";
import type { ListUsersQuery } from "./schema.js";

export class UserRepository {
  private get repo(): Repository<UserEntity> {
    return getDataSource().getRepository(UserEntity);
  }

  async create(data: Partial<UserEntity>): Promise<UserEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.repo.findOne({
      where: { id, isDeleted: false },
    });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repo.findOne({
      where: { email, isDeleted: false },
    });
  }

  async findAll(
    organizationId: string,
    query: ListUsersQuery,
    params: PaginationParams,
  ): Promise<[UserEntity[], number]> {
    const where: FindOptionsWhere<UserEntity> = {
      organizationId,
      isDeleted: false,
    };

    if (query.search) {
      // Search in displayName or email
      return this.repo
        .createQueryBuilder("user")
        .where("user.organization_id = :organizationId", { organizationId })
        .andWhere("user.is_deleted = false")
        .andWhere(
          "(user.display_name ILIKE :search OR user.email ILIKE :search)",
          { search: `%${query.search}%` },
        )
        .andWhere(query.status ? "user.status = :status" : "1=1", { status: query.status })
        .orderBy(`user.${params.sortBy ?? "created_at"}`, (params.sortOrder ?? "DESC").toUpperCase() as "ASC" | "DESC")
        .skip(calculateOffset(params))
        .take(params.pageSize)
        .getManyAndCount();
    }

    if (query.status) {
      where.status = query.status;
    }

    return this.repo.findAndCount({
      where,
      order: { [params.sortBy ?? "createdAt"]: params.sortOrder ?? "DESC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async update(id: string, data: Partial<UserEntity>): Promise<UserEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`User ${id} not found after update`);
    }
    return updated;
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.update(id, {
      isDeleted: true,
      deletedAt: new Date(),
      status: "inactive" as const,
    });
  }

  async existsByEmail(email: string, excludeId?: string): Promise<boolean> {
    const where: FindOptionsWhere<UserEntity> = { email, isDeleted: false };
    if (excludeId) {
      const count = await this.repo
        .createQueryBuilder("user")
        .where("user.email = :email AND user.is_deleted = false AND user.id != :excludeId", {
          email,
          excludeId,
        })
        .getCount();
      return count > 0;
    }
    return this.repo.exists({ where });
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.repo.update(id, { lastLoginAt: new Date() });
  }
}
