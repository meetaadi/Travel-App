import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from './config.js';

const cookieName = 'psyroam_session';
const cookieOptions = {
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: 'lax',
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

export const hashRefreshToken = token => crypto.createHash('sha256').update(token).digest('hex');
export const createRefreshToken = () => crypto.randomBytes(48).toString('base64url');
export const createAccessToken = user => jwt.sign({ sub: String(user.id) }, config.jwtSecret, { expiresIn: '15m', issuer: 'psyroam-api', audience: 'psyroam-web' });
export const setRefreshCookie = (res, token) => res.cookie(cookieName, token, cookieOptions);
export const clearRefreshCookie = res => res.clearCookie(cookieName, { ...cookieOptions, maxAge: undefined });
export const readRefreshCookie = req => req.cookies[cookieName];
export const verifyAccessToken = token => jwt.verify(token, config.jwtSecret, { issuer: 'psyroam-api', audience: 'psyroam-web' });
