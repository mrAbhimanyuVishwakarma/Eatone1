import {scrypt,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {query} from './db.mjs';
const derive=promisify(scrypt);
export async function hashPassword(password){const salt=randomBytes(16).toString('hex');const hash=await derive(password,salt,64);return `${salt}:${hash.toString('hex')}`;}
export async function checkPassword(password,stored){if(typeof stored!=='string'||!stored.includes(':'))return false;const [salt,hex]=stored.split(':');if(!salt||!/^[a-f0-9]{128}$/i.test(hex||''))return false;const hash=await derive(password,salt,64);const expected=Buffer.from(hex,'hex');return hash.length===expected.length&&timingSafeEqual(hash,expected);}
const digest=s=>createHash('sha256').update(s).digest('hex');
const accountCookie = 'eatone_session';
const guestCookie = 'eatone_guest';
const sessionLifetime = 7 * 86400000;

export async function createSession(res, userId, { guest = false } = {}) {
  const token = randomBytes(32).toString('hex');
  await query('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)', [
    digest(token), userId, new Date(Date.now() + sessionLifetime).toISOString(),
  ]);
  res.cookie(guest ? guestCookie : accountCookie, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    maxAge: sessionLifetime, path: guest ? '/api' : '/',
  });
  if (!guest) {
    res.clearCookie(guestCookie, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api',
    });
  }
}

async function readSession(req, name) {
  const prefix = `${name}=`;
  const token = (req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(prefix))?.slice(prefix.length);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return {};
  const sessionDigest = digest(token);
  const [user] = await query(
    'SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires_at>?',
    [sessionDigest, new Date().toISOString()],
  );
  return { user, sessionDigest };
}

export async function auth(req, res, next) {
  try {
    const { user, sessionDigest } = await readSession(req, accountCookie);
    if (user && user.role !== 'guest') Object.assign(req, { user, sessionDigest });
    next();
  } catch (err) {
    next(err);
  }
}

export async function authenticateGuest(req) {
  const { user } = await readSession(req, guestCookie);
  return user?.role === 'guest' ? user : undefined;
}

export async function requireOrderOwnerSession(req, res, next) {
  try {
    req.guest = await authenticateGuest(req);
    if (!req.user && !req.guest)
      return res.status(401).json({ error: 'Open the order from your original checkout browser or sign in.' });
    next();
  } catch (err) {
    next(err);
  }
}
export const requireUser=(req,res,next)=>req.user?next():res.status(401).json({error:'Please sign in to continue.'});
export const requireAdmin=(req,res,next)=>req.user?.role==='admin'?next():res.status(403).json({error:'Administrator access required.'});
