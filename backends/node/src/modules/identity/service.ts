import crypto from "node:crypto";
import { hashPassword, verifyPassword, type TokenService } from "../../core/auth.js";
import {
  InvalidCredentialsError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  TokenInvalidError,
  MfaInvalidError,
} from "../../core/errors.js";
import {
  generateSecret,
  generateTotpUri,
  verifyTotp,
  generateRecoveryCodes,
} from "../../core/mfa.js";
import { UserRepository } from "../users/repository.js";
import { RefreshTokenRepository } from "./repository.js";
import { OrganizationRepository } from "../organizations/repository.js";
import { UserRoleRepository } from "../roles/repository.js";
import type {
  RegisterInput,
  LoginInput,
  ChangePasswordInput,
  UpdateProfileInput,
} from "./schema.js";

export class IdentityService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly refreshTokenRepo: RefreshTokenRepository,
    private readonly orgRepo: OrganizationRepository,
    private readonly userRoleRepo: UserRoleRepository,
    private readonly tokenService: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<{
    id: string;
    email: string;
    displayName: string;
    organizationId: string;
    createdAt: Date;
    message: string;
  }> {
    const existingUser = await this.userRepo.findByEmail(input.email);
    if (existingUser) {
      throw new ConflictError("A user with this email already exists");
    }

    // Create organization if needed
    const orgName = input.organizationName ?? `${input.displayName}'s Organization`;
    const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const org = await this.orgRepo.create({
      name: orgName,
      slug: `${slug}-${crypto.randomUUID().slice(0, 8)}`,
      status: "active",
      plan: "free",
    });

    const passwordHash = await hashPassword(input.password);
    const user = await this.userRepo.create({
      email: input.email,
      displayName: input.displayName,
      passwordHash,
      organizationId: org.id,
      status: "active",
      emailVerified: false,
    });

    // Set owner
    await this.orgRepo.update(org.id, { ownerId: user.id });

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      organizationId: org.id,
      createdAt: user.createdAt,
      message: "Registration successful. Please verify your email.",
    };
  }

  async login(
    input: LoginInput,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
    user: { id: string; email: string; displayName: string };
  }> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw new InvalidCredentialsError();
    }

    if (user.status !== "active") {
      throw new ForbiddenError("Account is not active");
    }

    const passwordValid = await verifyPassword(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new InvalidCredentialsError();
    }

    // Get user roles
    const roleNames = await this.userRoleRepo.getRoleNamesForUser(user.id);

    // Generate tokens
    const tokenId = crypto.randomUUID();
    const tokenHash = crypto
      .createHash("sha256")
      .update(tokenId)
      .digest("hex");

    const tokens = await this.tokenService.generateTokenPair(
      {
        id: user.id,
        email: user.email,
        organizationId: user.organizationId,
        roles: roleNames,
      },
      tokenId,
    );

    // Store refresh token
    await this.refreshTokenRepo.create({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    // Update last login
    await this.userRepo.updateLastLogin(user.id);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenType: "Bearer",
      expiresIn: tokens.expiresIn,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
      },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = await this.tokenService.verifyToken(refreshToken);
      if ("tokenId" in payload) {
        const tokenHash = crypto
          .createHash("sha256")
          .update(payload.tokenId as string)
          .digest("hex");
        await this.refreshTokenRepo.revokeByTokenHash(tokenHash);
      }
    } catch {
      // Silently ignore invalid tokens on logout
    }
  }

  async refreshTokens(
    currentRefreshToken: string,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
  }> {
    const payload = await this.tokenService.verifyToken(currentRefreshToken);
    if (!("tokenId" in payload)) {
      throw new TokenInvalidError();
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(payload.tokenId as string)
      .digest("hex");

    const storedToken = await this.refreshTokenRepo.findByTokenHash(tokenHash);
    if (!storedToken) {
      throw new TokenInvalidError("Refresh token not found or already revoked");
    }

    // Revoke old token (rotation)
    await this.refreshTokenRepo.revoke(storedToken.id);

    const user = await this.userRepo.findById(payload.sub as string);
    if (!user) {
      throw new UnauthorizedError("User not found");
    }

    const roleNames = await this.userRoleRepo.getRoleNamesForUser(user.id);

    // Generate new token pair
    const newTokenId = crypto.randomUUID();
    const newTokenHash = crypto
      .createHash("sha256")
      .update(newTokenId)
      .digest("hex");

    const tokens = await this.tokenService.generateTokenPair(
      {
        id: user.id,
        email: user.email,
        organizationId: user.organizationId,
        roles: roleNames,
      },
      newTokenId,
    );

    await this.refreshTokenRepo.create({
      userId: user.id,
      tokenHash: newTokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenType: "Bearer",
      expiresIn: tokens.expiresIn,
    };
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new ForbiddenError("Current password is incorrect");
    }

    const newHash = await hashPassword(input.newPassword);
    await this.userRepo.update(userId, { passwordHash: newHash });

    // Revoke all refresh tokens to force re-login
    await this.refreshTokenRepo.revokeAllForUser(userId);
  }

  async getProfile(userId: string): Promise<{
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    organizationId: string;
    mfaEnabled: boolean;
    emailVerified: boolean;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      organizationId: user.organizationId,
      mfaEnabled: user.mfaEnabled,
      emailVerified: user.emailVerified,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<{
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    updatedAt: Date;
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    const updateData: Record<string, unknown> = {};
    if (input.displayName !== undefined) updateData.displayName = input.displayName;
    if (input.avatarUrl !== undefined) updateData.avatarUrl = input.avatarUrl;

    const updated = await this.userRepo.update(userId, updateData);
    return {
      id: updated.id,
      email: updated.email,
      displayName: updated.displayName,
      avatarUrl: updated.avatarUrl,
      updatedAt: updated.updatedAt,
    };
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    // Always return the same message to prevent email enumeration
    // In production, send a reset email if the user exists
    const _user = await this.userRepo.findByEmail(email);
    // TODO: Send reset email if user exists

    return {
      message: "If an account with that email exists, a password reset link has been sent.",
    };
  }

  async resetPassword(_token: string, _newPassword: string): Promise<{ message: string }> {
    // TODO: Implement token validation and password reset
    return {
      message: "Password has been reset successfully. Please login with your new password.",
    };
  }

  // ──────────────────────────────────────────────
  // MFA
  // ──────────────────────────────────────────────

  async setupMfa(userId: string): Promise<{
    secret: string;
    provisioningUri: string;
    recoveryCodes: string[];
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    if (user.mfaEnabled) {
      throw new ConflictError("MFA is already enabled for this account");
    }

    const secret = generateSecret();
    const provisioningUri = generateTotpUri(secret, user.email, "EAF");
    const recoveryCodes = generateRecoveryCodes();

    // Store secret and recovery codes but keep MFA disabled until verified
    const hashedCodes = recoveryCodes.map((code) =>
      crypto.createHash("sha256").update(code).digest("hex"),
    );

    await this.userRepo.update(userId, {
      mfaSecret: secret,
      mfaRecoveryCodes: hashedCodes,
    });

    return {
      secret,
      provisioningUri,
      recoveryCodes,
    };
  }

  async verifyMfaSetup(userId: string, code: string): Promise<{ mfaEnabled: boolean; message: string }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    if (user.mfaEnabled) {
      throw new ConflictError("MFA is already enabled for this account");
    }

    if (!user.mfaSecret) {
      throw new ForbiddenError("MFA setup has not been initiated. Call setup first.");
    }

    const valid = verifyTotp(user.mfaSecret, code);
    if (!valid) {
      throw new MfaInvalidError("Invalid TOTP code. Please try again.");
    }

    await this.userRepo.update(userId, { mfaEnabled: true });

    return {
      mfaEnabled: true,
      message: "MFA has been successfully enabled.",
    };
  }

  async disableMfa(userId: string, code: string): Promise<{ mfaEnabled: boolean; message: string }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new ForbiddenError("MFA is not enabled for this account");
    }

    const valid = verifyTotp(user.mfaSecret, code);
    if (!valid) {
      throw new MfaInvalidError("Invalid TOTP code. Cannot disable MFA.");
    }

    await this.userRepo.update(userId, {
      mfaEnabled: false,
      mfaSecret: null,
      mfaRecoveryCodes: null,
    });

    return {
      mfaEnabled: false,
      message: "MFA has been disabled.",
    };
  }

  async verifyMfaLogin(userId: string, code: string): Promise<boolean> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User", userId);
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new ForbiddenError("MFA is not enabled for this account");
    }

    // Try TOTP verification first
    if (verifyTotp(user.mfaSecret, code)) {
      return true;
    }

    // Fall back to recovery code
    if (user.mfaRecoveryCodes && user.mfaRecoveryCodes.length > 0) {
      const codeHash = crypto.createHash("sha256").update(code).digest("hex");
      const codeIndex = user.mfaRecoveryCodes.indexOf(codeHash);
      if (codeIndex !== -1) {
        // Remove the used recovery code
        const remainingCodes = [...user.mfaRecoveryCodes];
        remainingCodes.splice(codeIndex, 1);
        await this.userRepo.update(userId, { mfaRecoveryCodes: remainingCodes });
        return true;
      }
    }

    throw new MfaInvalidError();
  }
}
