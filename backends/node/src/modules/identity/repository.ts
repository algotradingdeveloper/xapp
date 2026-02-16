import { type Repository, LessThan } from "typeorm";
import { getDataSource } from "../../core/database.js";
import { RefreshTokenEntity } from "./entity.js";

export class RefreshTokenRepository {
  private get repo(): Repository<RefreshTokenEntity> {
    return getDataSource().getRepository(RefreshTokenEntity);
  }

  async create(data: Partial<RefreshTokenEntity>): Promise<RefreshTokenEntity> {
    const entity = this.repo.create(data);
    return this.repo.save(entity);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenEntity | null> {
    return this.repo.findOne({
      where: { tokenHash, isRevoked: false },
    });
  }

  async findByUserId(userId: string): Promise<RefreshTokenEntity[]> {
    return this.repo.find({
      where: { userId, isRevoked: false },
    });
  }

  async revoke(id: string): Promise<void> {
    await this.repo.update(id, {
      isRevoked: true,
      revokedAt: new Date(),
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.repo.update(
      { userId, isRevoked: false },
      { isRevoked: true, revokedAt: new Date() },
    );
  }

  async revokeByTokenHash(tokenHash: string): Promise<void> {
    await this.repo.update(
      { tokenHash },
      { isRevoked: true, revokedAt: new Date() },
    );
  }

  async deleteExpired(): Promise<number> {
    const result = await this.repo.delete({
      expiresAt: LessThan(new Date()),
    });
    return result.affected ?? 0;
  }
}
