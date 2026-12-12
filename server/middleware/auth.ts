import type { NextFunction, Request, Response } from 'express';
import type { UserDTO } from '../../src/shared/types.ts';
import { getDb } from '../db/connection.ts';
import { findUserById } from '../db/repositories.ts';
import {
  getSessionCookieName,
  parseCookies,
  verifySessionToken,
} from '../auth/session.ts';

export interface AuthenticatedRequest extends Request {
  user?: UserDTO;
  authSource?: 'bearer' | 'cookie';
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isSameOriginMutation(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.length > 0) {
    return true;
  }

  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const targetHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;

  if (typeof origin === 'string' && typeof targetHost === 'string') {
    try {
      const originHost = new URL(origin).host;
      return originHost === targetHost.split(',')[0].trim();
    } catch {
      return false;
    }
  }

  return false;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  let token: string | null = null;
  let authSource: 'bearer' | 'cookie' | undefined;

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate) {
      token = candidate;
      authSource = 'bearer';
    }
  }

  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[getSessionCookieName()];
    if (cookieToken) {
      token = cookieToken;
      authSource = 'cookie';
    }
  }

  if (!token || !authSource) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  if (authSource === 'cookie' && MUTATING_METHODS.has(req.method.toUpperCase())) {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({ error: 'Request origin verification failed.' });
      return;
    }
  }

  const userId = verifySessionToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }

  const db = getDb();
  const user = findUserById(db, userId);
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    return;
  }

  req.user = user;
  req.authSource = authSource;
  next();
}
