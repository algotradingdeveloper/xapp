import { ConflictError, NotFoundError } from "../../core/errors.js";
import { paginatedResult, type PaginationParams, type PaginatedResponse } from "../../core/pagination.js";
import type { AuthenticatedUser } from "../../core/auth.js";
import { TeamRepository, TeamMemberRepository } from "./repository.js";
import { UserRepository } from "../users/repository.js";
import { TeamEntity, TeamMemberEntity } from "./entity.js";
import type {
  CreateTeamInput,
  UpdateTeamInput,
  ListTeamsQuery,
  AddTeamMemberInput,
} from "./schema.js";

export class TeamService {
  constructor(
    private readonly teamRepo: TeamRepository,
    private readonly memberRepo: TeamMemberRepository,
    private readonly userRepo: UserRepository,
  ) {}

  async create(
    input: CreateTeamInput,
    currentUser: AuthenticatedUser,
  ): Promise<TeamEntity> {
    const slug = input.slug ?? this.generateSlug(input.name);

    if (await this.teamRepo.existsBySlugInOrg(slug, currentUser.organizationId)) {
      throw new ConflictError("A team with this slug already exists in the organization");
    }

    const team = await this.teamRepo.create({
      name: input.name,
      slug,
      description: input.description ?? null,
      organizationId: currentUser.organizationId,
      metadata: input.metadata ?? null,
      memberCount: 0,
    });

    // Add initial members if provided
    if (input.memberIds?.length) {
      for (const memberId of input.memberIds) {
        await this.memberRepo.create({
          teamId: team.id,
          userId: memberId,
          role: "member",
        });
      }
      await this.teamRepo.update(team.id, { memberCount: input.memberIds.length });
      team.memberCount = input.memberIds.length;
    }

    return team;
  }

  async findById(id: string): Promise<TeamEntity> {
    const team = await this.teamRepo.findById(id);
    if (!team) {
      throw new NotFoundError("Team", id);
    }
    return team;
  }

  async findAll(
    currentUser: AuthenticatedUser,
    query: ListTeamsQuery,
    params: PaginationParams,
  ): Promise<PaginatedResponse<TeamEntity>> {
    const [data, total] = await this.teamRepo.findAll(
      currentUser.organizationId,
      query,
      params,
    );
    return paginatedResult(data, total, params);
  }

  async update(
    id: string,
    input: UpdateTeamInput,
    currentUser: AuthenticatedUser,
  ): Promise<TeamEntity> {
    const team = await this.findById(id);

    if (input.slug && input.slug !== team.slug) {
      if (await this.teamRepo.existsBySlugInOrg(input.slug, currentUser.organizationId, id)) {
        throw new ConflictError("A team with this slug already exists in the organization");
      }
    }

    return this.teamRepo.update(id, {
      name: input.name,
      slug: input.slug ?? team.slug,
      description: input.description ?? null,
      metadata: input.metadata ?? team.metadata,
    });
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    await this.memberRepo.deleteAllByTeam(id);
    await this.teamRepo.softDelete(id);
  }

  async listMembers(
    teamId: string,
    params: PaginationParams,
    role?: string,
  ): Promise<PaginatedResponse<TeamMemberEntity>> {
    await this.findById(teamId);
    const [data, total] = await this.memberRepo.findAllByTeam(teamId, params, role);
    return paginatedResult(data, total, params);
  }

  async addMember(teamId: string, input: AddTeamMemberInput): Promise<TeamMemberEntity> {
    await this.findById(teamId);

    const user = await this.userRepo.findById(input.userId);
    if (!user) {
      throw new NotFoundError("User", input.userId);
    }

    const existingMember = await this.memberRepo.findByTeamAndUser(teamId, input.userId);
    if (existingMember) {
      throw new ConflictError("The user is already a member of this team");
    }

    const member = await this.memberRepo.create({
      teamId,
      userId: input.userId,
      role: input.role ?? "member",
    });

    await this.teamRepo.incrementMemberCount(teamId);
    return member;
  }

  async removeMember(teamId: string, userId: string): Promise<void> {
    await this.findById(teamId);
    const deleted = await this.memberRepo.delete(teamId, userId);
    if (!deleted) {
      throw new NotFoundError("Team member");
    }
    await this.teamRepo.decrementMemberCount(teamId);
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 63);
  }
}
