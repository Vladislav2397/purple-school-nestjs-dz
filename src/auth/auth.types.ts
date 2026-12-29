import type { Request } from 'express';
import type { UserDocument } from '../users/user.model.js';

export interface JwtPayload {
  sub: string;
}

export interface AuthenticatedRequest extends Request {
  user?: UserDocument;
}

export interface AuthResponse {
  accessToken: string;
}
