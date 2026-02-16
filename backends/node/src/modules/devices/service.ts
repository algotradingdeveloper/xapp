import { ConflictError, NotFoundError, ValidationError } from "../../core/errors.js";
import { paginatedResult, type PaginationParams, type PaginatedResponse } from "../../core/pagination.js";
import type { AuthenticatedUser } from "../../core/auth.js";
import { DeviceRepository } from "./repository.js";
import { DeviceEntity } from "./entity.js";
import type {
  RegisterDeviceInput,
  UpdateDeviceInput,
  ListDevicesQuery,
  TrustDeviceInput,
  RevokeDeviceTrustInput,
} from "./schema.js";

export class DeviceService {
  constructor(private readonly deviceRepo: DeviceRepository) {}

  async register(
    input: RegisterDeviceInput,
    currentUser: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<DeviceEntity> {
    if (await this.deviceRepo.existsByFingerprint(input.fingerprint)) {
      throw new ConflictError("A device with the same fingerprint is already registered");
    }

    return this.deviceRepo.create({
      name: input.name,
      deviceType: input.deviceType,
      fingerprint: input.fingerprint,
      userAgent: input.userAgent ?? null,
      ipAddress: ipAddress ?? null,
      userId: currentUser.id,
      organizationId: currentUser.organizationId,
      trusted: false,
      metadata: input.metadata ?? null,
    });
  }

  async findById(id: string): Promise<DeviceEntity> {
    const device = await this.deviceRepo.findById(id);
    if (!device) {
      throw new NotFoundError("Device", id);
    }
    return device;
  }

  async findAll(
    currentUser: AuthenticatedUser,
    query: ListDevicesQuery,
    params: PaginationParams,
  ): Promise<PaginatedResponse<DeviceEntity>> {
    const [data, total] = await this.deviceRepo.findAll(
      currentUser.organizationId,
      query,
      params,
    );
    return paginatedResult(data, total, params);
  }

  async update(
    id: string,
    input: UpdateDeviceInput,
    _currentUser: AuthenticatedUser,
  ): Promise<DeviceEntity> {
    await this.findById(id);

    return this.deviceRepo.update(id, {
      name: input.name,
      deviceType: input.deviceType,
      metadata: input.metadata,
    });
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    const deleted = await this.deviceRepo.delete(id);
    if (!deleted) {
      throw new NotFoundError("Device", id);
    }
  }

  async trustDevice(
    id: string,
    input: TrustDeviceInput | undefined,
    currentUser: AuthenticatedUser,
  ): Promise<{
    id: string;
    trusted: boolean;
    trustedAt: Date;
    trustedBy: string;
    trustExpiresAt: Date | null;
    message: string;
  }> {
    const device = await this.findById(id);
    if (device.trusted) {
      throw new ValidationError("Device is already trusted");
    }

    const now = new Date();
    await this.deviceRepo.update(id, {
      trusted: true,
      trustedAt: now,
      trustedBy: currentUser.id,
      trustExpiresAt: input?.expiresAt ? new Date(input.expiresAt) : null,
    });

    return {
      id: device.id,
      trusted: true,
      trustedAt: now,
      trustedBy: currentUser.id,
      trustExpiresAt: input?.expiresAt ? new Date(input.expiresAt) : null,
      message: "Device has been marked as trusted.",
    };
  }

  async revokeDeviceTrust(
    id: string,
    input: RevokeDeviceTrustInput | undefined,
    currentUser: AuthenticatedUser,
  ): Promise<{
    id: string;
    trusted: boolean;
    revokedAt: Date;
    revokedBy: string;
    sessionsInvalidated: boolean;
    message: string;
  }> {
    const device = await this.findById(id);
    if (!device.trusted) {
      throw new ValidationError("Device is not currently trusted");
    }

    const now = new Date();
    await this.deviceRepo.update(id, {
      trusted: false,
      trustedAt: null,
      trustedBy: null,
      trustExpiresAt: null,
    });

    return {
      id: device.id,
      trusted: false,
      revokedAt: now,
      revokedBy: currentUser.id,
      sessionsInvalidated: input?.invalidateSessions ?? false,
      message: "Device trust has been revoked.",
    };
  }
}
