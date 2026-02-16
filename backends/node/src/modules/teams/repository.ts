import { type Repository, ILike, type FindOptionsWhere } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { TeamEntity, TeamMemberEntity } from "./entity.js";
import { type PaginationParams, calculateOffset } from "../../core/pagination.js";
import type { ListTeamsQuery } from "./schema.js";

export class TeamRepository {
  private get repo(): Repository<TeamEntity> {
    return getDataSource().getRepository(TeamEntity);
  }

  async create(data: Partial<TeamEntity>): Promise<TeamEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findById(id: string): Promise<TeamEntity | null> {
    return this.repo.findOne({
      where: { id, isDeleted: false },
    });
  }

  async findAll(
    organizationId: string,
    query: ListTeamsQuery,
    params: PaginationParams,
  ): Promise<[TeamEntity[], number]> {
    const where: FindOptionsWhere<TeamEntity> = {
      organizationId,
      isDeleted: false,
    };

    if (query.search) {
      where.name = ILike(`%${query.search}%`);
    }

    return this.repo.findAndCount({
      where,
      order: { [params.sortBy ?? "createdAt"]: params.sortOrder ?? "DESC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async update(id: string, data: Partial<TeamEntity>): Promise<TeamEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Team ${id} not found after update`);
    }
    return updated;
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.update(id, {
      isDeleted: true,
      deletedAt: new Date(),
    });
  }

  async existsBySlugInOrg(slug: string, organizationId: string, excludeId?: string): Promise<boolean> {
    const qb = this.repo
      .createQueryBuilder("team")
      .where("team.slug = :slug AND team.organization_id = :organizationId AND team.is_deleted = false", {
        slug,
        organizationId,
      });
    if (excludeId) {
      qb.andWhere("team.id != :excludeId", { excludeId });
    }
    const count = await qb.getCount();
    return count > 0;
  }

  async incrementMemberCount(teamId: string): Promise<void> {
    await this.repo.increment({ id: teamId }, "memberCount", 1);
  }

  async decrementMemberCount(teamId: string): Promise<void> {
    await this.repo.decrement({ id: teamId }, "memberCount", 1);
  }
}

export class TeamMemberRepository {
  private get repo(): Repository<TeamMemberEntity> {
    return getDataSource().getRepository(TeamMemberEntity);
  }

  async create(data: Partial<TeamMemberEntity>): Promise<TeamMemberEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findByTeamAndUser(teamId: string, userId: string): Promise<TeamMemberEntity | null> {
    return this.repo.findOne({
      where: { teamId, userId },
    });
  }

  async findAllByTeam(
    teamId: string,
    params: PaginationParams,
    role?: string,
  ): Promise<[TeamMemberEntity[], number]> {
    const where: FindOptionsWhere<TeamMemberEntity> = { teamId };
    if (role) {
      where.role = role as TeamMemberEntity["role"];
    }

    return this.repo.findAndCount({
      where,
      order: { joinedAt: params.sortOrder ?? "DESC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async delete(teamId: string, userId: string): Promise<boolean> {
    const result = await this.repo.delete({ teamId, userId });
    return (result.affected ?? 0) > 0;
  }

  async deleteAllByTeam(teamId: string): Promise<void> {
    await this.repo.delete({ teamId });
  }
}
