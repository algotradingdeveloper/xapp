import { ErrorCodes } from "../shared/constants.js";

export interface ErrorDetail {
  field: string;
  message: string;
}

/**
 * Base application error class. All custom errors extend this.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly details?: ErrorDetail[];

  constructor(
    message: string,
    statusCode: number,
    errorCode: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  toResponse(requestId?: string): ErrorResponse {
    return {
      error: this.errorCode,
      message: this.message,
      statusCode: this.statusCode,
      ...(this.details && { details: this.details }),
      ...(requestId && { requestId }),
    };
  }
}

export interface ErrorResponse {
  error: string;
  message: string;
  statusCode: number;
  details?: ErrorDetail[];
  requestId?: string;
}

// ──────────────────────────────────────────────
// Specific error classes
// ──────────────────────────────────────────────

export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(message, 400, ErrorCodes.VALIDATION_FAILED, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, ErrorCodes.UNAUTHORIZED);
  }
}

export class InvalidCredentialsError extends AppError {
  constructor(message = "Invalid email or password") {
    super(message, 401, ErrorCodes.INVALID_CREDENTIALS);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, 403, ErrorCodes.FORBIDDEN);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id '${id}' not found` : `${resource} not found`;
    super(message, 404, ErrorCodes.NOT_FOUND);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, ErrorCodes.CONFLICT);
  }
}

export class AccountLockedError extends AppError {
  constructor(message = "Account is locked due to too many failed attempts") {
    super(message, 423, ErrorCodes.ACCOUNT_LOCKED);
  }
}

export class AccountDisabledError extends AppError {
  constructor(message = "Account has been disabled") {
    super(message, 403, ErrorCodes.ACCOUNT_DISABLED);
  }
}

export class MfaRequiredError extends AppError {
  constructor(message = "Multi-factor authentication is required") {
    super(message, 401, ErrorCodes.MFA_REQUIRED);
  }
}

export class MfaInvalidError extends AppError {
  constructor(message = "Invalid MFA code") {
    super(message, 401, ErrorCodes.MFA_INVALID);
  }
}

export class TokenExpiredError extends AppError {
  constructor(message = "Token has expired") {
    super(message, 401, ErrorCodes.TOKEN_EXPIRED);
  }
}

export class TokenInvalidError extends AppError {
  constructor(message = "Token is invalid") {
    super(message, 401, ErrorCodes.TOKEN_INVALID);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Rate limit exceeded") {
    super(message, 429, ErrorCodes.RATE_LIMIT_EXCEEDED);
  }
}

export class InternalError extends AppError {
  constructor(message = "An unexpected error occurred") {
    super(message, 500, ErrorCodes.INTERNAL_ERROR);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Service is temporarily unavailable") {
    super(message, 503, ErrorCodes.SERVICE_UNAVAILABLE);
  }
}
