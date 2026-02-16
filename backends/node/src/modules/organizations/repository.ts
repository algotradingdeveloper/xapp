import { type Repository, ILike, type FindOptionsWhere } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { OrganizationEntity } from "./entity.js";
import { type PaginationParams, calculateOffset } from "../../core/pagination.js";
import type { ListOrganizationsQuery } from "./schema.js";

export class OrganizationRepository {
  private get repo(): Repository<OrganizationEntity> {
    return getDataSource().getRepository(OrganizationEntity);
  }

  async create(data: Partial<OrganizationEntity>): Promise<OrganizationEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findById(id: string): Promise<OrganizationEntity | null> {
    return this.repo.findOne({
      where: { id, isDeleted: false },
    });
  }

  async findBySlug(slug: string): Promise<OrganizationEntity | null> {
    return this.repo.findOne({
      where: { slug, isDeleted: false },
    });
  }

  async findAll(
    query: ListOrganizationsQuery,
    params: PaginationParams,
  ): Promise<[OrganizationEntity[], number]> {
    const where: FindOptionsWhere<OrganizationEntity> = { isDeleted: false };

    if (query.search) {
      where.name = ILike(`%${query.search}%`);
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

  async update(id: string, data: Partial<OrganizationEntity>): Promise<OrganizationEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Organization ${id} not found after update`);
    }
    return updated;
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.update(id, {
      isDeleted: true,
      deletedAt: new Date(),
    });
  }

  async existsBySlug(slug: string, excludeId?: string): Promise<boolean> {
    const where: FindOptionsWhere<OrganizationEntity> = { slug, isDeleted: false };
    if (excludeId) {
      const count = await this.repo
        .createQueryBuilder("org")
        .where("org.slug = :slug AND org.isDeleted = false AND org.id != :excludeId", {
          slug,
          excludeId,
        })
        .getCount();
      return count > 0;
    }
    return this.repo.exists({ where });
  }
}
