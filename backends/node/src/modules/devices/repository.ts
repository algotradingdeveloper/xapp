import { type Repository, ILike, type FindOptionsWhere } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { DeviceEntity } from "./entity.js";
import { type PaginationParams, calculateOffset } from "../../core/pagination.js";
import type { ListDevicesQuery } from "./schema.js";

export class DeviceRepository {
  private get repo(): Repository<DeviceEntity> {
    return getDataSource().getRepository(DeviceEntity);
  }

  async create(data: Partial<DeviceEntity>): Promise<DeviceEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findById(id: string): Promise<DeviceEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByFingerprint(fingerprint: string): Promise<DeviceEntity | null> {
    return this.repo.findOne({ where: { fingerprint } });
  }

  async findAll(
    organizationId: string,
    query: ListDevicesQuery,
    params: PaginationParams,
  ): Promise<[DeviceEntity[], number]> {
    const where: FindOptionsWhere<DeviceEntity> = { organizationId };

    if (query.search) {
      where.name = ILike(`%${query.search}%`);
    }
    if (query.deviceType) {
      where.deviceType = query.deviceType;
    }
    if (query.trusted !== undefined) {
      where.trusted = query.trusted;
    }
    if (query.userId) {
      where.userId = query.userId;
    }

    return this.repo.findAndCount({
      where,
      order: { [params.sortBy ?? "createdAt"]: params.sortOrder ?? "DESC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async findByUser(
    userId: string,
    params: PaginationParams,
  ): Promise<[DeviceEntity[], number]> {
    return this.repo.findAndCount({
      where: { userId },
      order: { createdAt: params.sortOrder ?? "DESC" },
      skip: calculateOffset(params),
      take: params.pageSize,
    });
  }

  async update(id: string, data: Partial<DeviceEntity>): Promise<DeviceEntity> {
    await this.repo.update(id, data);
    const updated = await this.findById(id);
    if (!updated) {
      throw new Error(`Device ${id} not found after update`);
    }
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.repo.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async existsByFingerprint(fingerprint: string, excludeId?: string): Promise<boolean> {
    const qb = this.repo
      .createQueryBuilder("device")
      .where("device.fingerprint = :fingerprint", { fingerprint });
    if (excludeId) {
      qb.andWhere("device.id != :excludeId", { excludeId });
    }
    const count = await qb.getCount();
    return count > 0;
  }
}
