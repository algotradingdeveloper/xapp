import { ConflictError, NotFoundError, ForbiddenError } from "../../core/errors.js";
import { paginatedResult, type PaginationParams, type PaginatedResponse } from "../../core/pagination.js";
import type { AuthenticatedUser } from "../../core/auth.js";
import { SystemRoles } from "../../shared/constants.js";
import { OrganizationRepository } from "./repository.js";
import { OrganizationEntity } from "./entity.js";
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
  PatchOrganizationInput,
  ListOrganizationsQuery,
} from "./schema.js";

export class OrganizationService {
  constructor(private readonly orgRepo: OrganizationRepository) {}

  async create(
    input: CreateOrganizationInput,
    currentUser: AuthenticatedUser,
  ): Promise<OrganizationEntity> {
    const slug = input.slug ?? this.generateSlug(input.name);

    if (await this.orgRepo.existsBySlug(slug)) {
      throw new ConflictError("An organization with this slug already exists");
    }

    return this.orgRepo.create({
      name: input.name,
      slug,
      description: input.description ?? null,
      plan: input.plan ?? "free",
      ownerId: input.ownerId ?? currentUser.id,
      settings: input.settings ?? null,
      status: "active",
    });
  }

  async findById(id: string, currentUser: AuthenticatedUser): Promise<OrganizationEntity> {
    const org = await this.orgRepo.findById(id);
    if (!org) {
      throw new NotFoundError("Organization", id);
    }

    // Non-admins can only see their own organization
    if (
      org.id !== currentUser.organizationId &&
      !currentUser.roles.includes(SystemRoles.SUPER_ADMIN)
    ) {
      throw new ForbiddenError();
    }

    return org;
  }

  async findBySlug(slug: string, currentUser: AuthenticatedUser): Promise<OrganizationEntity> {
    const org = await this.orgRepo.findBySlug(slug);
    if (!org) {
      throw new NotFoundError("Organization");
    }

    // Non-admins can only see their own organization
    if (
      org.id !== currentUser.organizationId &&
      !currentUser.roles.includes(SystemRoles.SUPER_ADMIN)
    ) {
      throw new ForbiddenError();
    }

    return org;
  }

  async findAll(
    query: ListOrganizationsQuery,
    params: PaginationParams,
    _currentUser: AuthenticatedUser,
  ): Promise<PaginatedResponse<OrganizationEntity>> {
    const [data, total] = await this.orgRepo.findAll(query, params);
    return paginatedResult(data, total, params);
  }

  async update(
    id: string,
    input: UpdateOrganizationInput,
    currentUser: AuthenticatedUser,
  ): Promise<OrganizationEntity> {
    const org = await this.ensureAccessAndFind(id, currentUser);

    if (input.slug && input.slug !== org.slug) {
      if (await this.orgRepo.existsBySlug(input.slug, id)) {
        throw new ConflictError("An organization with this slug already exists");
      }
    }

    return this.orgRepo.update(id, {
      name: input.name,
      slug: input.slug ?? org.slug,
      description: input.description ?? null,
      logoUrl: input.logoUrl ?? null,
      plan: input.plan ?? org.plan,
      settings: input.settings ?? org.settings,
    });
  }

  async patch(
    id: string,
    input: PatchOrganizationInput,
    currentUser: AuthenticatedUser,
  ): Promise<OrganizationEntity> {
    const org = await this.ensureAccessAndFind(id, currentUser);

    if (input.slug && input.slug !== org.slug) {
      if (await this.orgRepo.existsBySlug(input.slug, id)) {
        throw new ConflictError("An organization with this slug already exists");
      }
    }

    const updateData: Partial<OrganizationEntity> = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.slug !== undefined) updateData.slug = input.slug;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.logoUrl !== undefined) updateData.logoUrl = input.logoUrl;
    if (input.plan !== undefined) updateData.plan = input.plan;
    if (input.settings !== undefined) updateData.settings = input.settings;

    return this.orgRepo.update(id, updateData);
  }

  async delete(id: string, currentUser: AuthenticatedUser): Promise<void> {
    await this.ensureAccessAndFind(id, currentUser);
    await this.orgRepo.softDelete(id);
  }

  private async ensureAccessAndFind(
    id: string,
    currentUser: AuthenticatedUser,
  ): Promise<OrganizationEntity> {
    const org = await this.orgRepo.findById(id);
    if (!org) {
      throw new NotFoundError("Organization", id);
    }

    const isAdmin = currentUser.roles.includes(SystemRoles.SUPER_ADMIN) ||
      currentUser.roles.includes(SystemRoles.ORG_ADMIN);
    const isOwner = org.ownerId === currentUser.id;

    if (!isAdmin && !isOwner && org.id !== currentUser.organizationId) {
      throw new ForbiddenError();
    }

    return org;
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 63);
  }
}
