import { Router } from 'express';
import { signInSchema, signUpSchema } from '../../src/shared/validation.ts';
import { getDb } from '../db/connection.ts';
import { createUser, findUserByEmail } from '../db/repositories.ts';
import { hashPassword, verifyPassword } from '../db/securityAndSeeds.ts';
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from '../auth/session.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

export const authRouter = Router();

authRouter.post('/signup', (req, res) => {
  const parsed = signUpSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid registration input.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const existing = findUserByEmail(db, parsed.data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(parsed.data.password);
  const user = createUser(db, {
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
  });

  const token = createSessionToken(user.id);
  setSessionCookie(req, res, token);

  res.status(201).json({ user });
});

authRouter.post('/signin', (req, res) => {
  const parsed = signInSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid sign-in credentials.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const userRecord = findUserByEmail(db, parsed.data.email);
  if (!userRecord || !verifyPassword(parsed.data.password, userRecord.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    createdAt: userRecord.createdAt,
  };

  const token = createSessionToken(user.id);
  setSessionCookie(req, res, token);

  res.json({ user });
});

authRouter.post('/signout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});
