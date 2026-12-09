import express from 'express';
import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { pool, query } from './db.js';
import { clearRefreshCookie, createAccessToken, createRefreshToken, hashRefreshToken, readRefreshCookie, setRefreshCookie } from './auth.js';
import { requireUser, validate } from './middleware.js';
import { commentSchema, loginSchema, planSchema, placeSaveSchema, postSchema, profileSchema, registerSchema } from './validation.js';
import { verifyAccessToken } from './auth.js';

const app = express();
const server = createServer(app);
const io = new SocketServer(server, { cors: { origin: config.webOrigins, credentials: true } });
io.use((socket,next)=>{ try { const claims=verifyAccessToken(socket.handshake.auth?.token||''); socket.userId=Number(claims.sub); next(); } catch { next(new Error('Unauthorized')); } });
io.on('connection',socket=>{socket.join(`user:${socket.userId}`);socket.join('public-feed');});
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin(origin, callback) { if (!origin || config.webOrigins.includes(origin)) return callback(null, true); return callback(new Error('Origin is not allowed.')); }, credentials: true }));
app.use(express.json({ limit: '64kb' }));
app.use(cookieParser());
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many sign-in attempts. Try again in a little while.' } });
const asyncRoute = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
async function notifyUser(recipient,actor,eventType,postId,planId,message){if(Number(recipient)===Number(actor))return;const [result]=await pool.execute('INSERT INTO notifications(recipient_id,actor_id,event_type,post_id,plan_id,message) VALUES(?,?,?,?,?,?)',[recipient,actor,eventType,postId,planId,message]);const rows=await query('SELECT n.id,n.event_type,n.message,n.created_at,u.display_name,u.username FROM notifications n JOIN users u ON u.id=n.actor_id WHERE n.id=?',[result.insertId]);if(rows[0])io.to(`user:${recipient}`).emit('notification:new',{id:Number(rows[0].id),type:rows[0].event_type,message:rows[0].message,actor:rows[0].display_name,username:rows[0].username});}
const publicUser = row => ({ id: Number(row.id), username: row.username, displayName: row.display_name, email: row.email, bio: row.bio || '', location: row.location || '', profileVisibility: row.profile_visibility || 'public' });
const postView = row => ({ id: Number(row.id), authorId: Number(row.user_id), name: row.display_name, handle: `@${row.username}`, avatar: row.avatar_ref || 'photo-1500648767791-00dcc994a43e', place: row.place, time: row.time_label || 'Recently', title: row.title, text: row.body, img: row.image_ref || 'photo-1493976040374-85c8e12f0c0e', tag: row.tag, likes: Math.max(0, Number(row.cheers_count) - Number(row.is_cheered)), comments: Number(row.comments_count), reshares: Number(row.reshares_count), isCheered: Boolean(row.is_cheered), isReshared: Boolean(row.is_reshared), isSaved: Boolean(row.is_saved) });
const dateLabel = date => date ? new Date(date).toISOString().slice(0, 10) : '';
const planView = row => ({ id: Number(row.id), name: row.title, location: row.place, date: row.date_label || 'DATES TO BE DECIDED', startDate: dateLabel(row.start_date), endDate: dateLabel(row.end_date), duration: row.duration || 'Flexible', distance: row.distance || '—', stops: row.stops || '1 stop', tripType: row.trip_type, routeSummary: row.route_summary || '', notes: row.notes || '', visibility: row.visibility || 'private', img: row.image_ref || 'photo-1493976040374-85c8e12f0c0e', color: row.trip_type === 'Vacay' ? 'peach' : 'mint' });

async function issueSession(user, res, connection = pool) {
  const refreshToken = createRefreshToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await connection.execute('INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [user.id, hashRefreshToken(refreshToken), expiresAt]);
  setRefreshCookie(res, refreshToken);
  return { accessToken: createAccessToken(user), user: publicUser(user) };
}

app.get('/api/health', asyncRoute(async (_req, res) => { await query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }); }));

app.post('/api/auth/register', authLimiter, validate(registerSchema), asyncRoute(async (req, res) => {
  const { displayName, username, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute('INSERT INTO users (email, username, display_name, password_hash) VALUES (?, ?, ?, ?)', [email, username.toLowerCase(), displayName, passwordHash]);
    const rows = await connection.execute('SELECT id, email, username, display_name, bio, location, profile_visibility FROM users WHERE id = ?', [result.insertId]);
    const user = rows[0][0];
    const session = await issueSession(user, res, connection);
    await connection.commit();
    return res.status(201).json(session);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That email or username is already in use.' });
    throw error;
  } finally { connection.release(); }
}));

app.post('/api/auth/login', authLimiter, validate(loginSchema), asyncRoute(async (req, res) => {
  const rows = await query('SELECT id, email, username, display_name, password_hash, bio, location, profile_visibility FROM users WHERE email = ? LIMIT 1', [req.body.email]);
  const user = rows[0];
  if (!user?.password_hash || !(await bcrypt.compare(req.body.password, user.password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  return res.json(await issueSession(user, res));
}));

app.post('/api/auth/refresh', asyncRoute(async (req, res) => {
  const oldToken = readRefreshCookie(req);
  if (!oldToken) return res.status(401).json({ error: 'Please sign in.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT s.id AS session_id, u.id, u.email, u.username, u.display_name, u.bio, u.location, u.profile_visibility FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() FOR UPDATE', [hashRefreshToken(oldToken)]);
    const user = rows[0];
    if (!user) { await connection.rollback(); clearRefreshCookie(res); return res.status(401).json({ error: 'Your session expired. Please sign in.' }); }
    await connection.execute('DELETE FROM user_sessions WHERE id = ?', [user.session_id]);
    const next = await issueSession(user, res, connection);
    await connection.commit();
    return res.json(next);
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}));

app.post('/api/auth/logout', asyncRoute(async (req, res) => {
  const token = readRefreshCookie(req);
  if (token) await query('DELETE FROM user_sessions WHERE token_hash = ?', [hashRefreshToken(token)]);
  clearRefreshCookie(res);
  return res.json({ status: 'signed_out' });
}));

app.get('/api/auth/me', requireUser, asyncRoute(async (req, res) => {
  const rows = await query('SELECT id, email, username, display_name, bio, location, profile_visibility FROM users WHERE id = ?', [req.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'Account not found.' });
  return res.json({ user: publicUser(rows[0]) });
}));
app.patch('/api/auth/me', requireUser, validate(profileSchema), asyncRoute(async (req,res) => { const {displayName,bio,location,profileVisibility}=req.body; await query('UPDATE users SET display_name=?,bio=?,location=?,profile_visibility=? WHERE id=?',[displayName,bio,location,profileVisibility,req.userId]); const rows=await query('SELECT id,email,username,display_name,bio,location,profile_visibility FROM users WHERE id=?',[req.userId]); res.json({user:publicUser(rows[0])}); }));

app.get('/api/feed', requireUser, asyncRoute(async (req, res) => {
  const rows = await query(`SELECT p.id, p.user_id, u.username, u.display_name, u.avatar_ref, p.place, p.title, p.body, p.image_ref, p.tag, DATE_FORMAT(p.created_at, '%Y-%m-%d %H:%i:%s') AS time_label,
    (SELECT COUNT(*) FROM post_cheers c WHERE c.post_id=p.id) AS cheers_count,
    (SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id) AS comments_count,
    (SELECT COUNT(*) FROM post_reshares r WHERE r.post_id=p.id) AS reshares_count,
    EXISTS(SELECT 1 FROM post_cheers c WHERE c.post_id=p.id AND c.user_id=?) AS is_cheered,
    EXISTS(SELECT 1 FROM post_reshares r WHERE r.post_id=p.id AND r.user_id=?) AS is_reshared,
    EXISTS(SELECT 1 FROM post_saves s WHERE s.post_id=p.id AND s.user_id=?) AS is_saved
    FROM posts p JOIN users u ON u.id=p.user_id
    WHERE p.visibility='public' OR p.user_id=? OR (p.visibility='followers' AND EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.followed_id=p.user_id))
    ORDER BY p.created_at DESC LIMIT 100`, [req.userId, req.userId, req.userId, req.userId, req.userId]);
  return res.json({ posts: rows.map(postView) });
}));

app.get('/api/places/saves', requireUser, asyncRoute(async (req, res) => { const rows = await query('SELECT place,country,image_ref FROM place_saves WHERE user_id=? ORDER BY created_at DESC', [req.userId]); return res.json({ places: rows.map(row => ({ place: row.place, country: row.country, img: row.image_ref })) }); }));
app.get('/api/places', requireUser, asyncRoute(async (req,res) => { const term=String(req.query.q||'').trim().slice(0,100); const rows=await query(`SELECT id,slug,name,country,summary,image_ref FROM places WHERE (?='' OR name LIKE CONCAT('%',?,'%') OR country LIKE CONCAT('%',?,'%')) ORDER BY name LIMIT 100`,[term,term,term]); res.json({places:rows.map(row=>({id:Number(row.id),slug:row.slug,name:row.name,country:row.country,tag:row.summary,temperature:'—',img:row.image_ref}))}); }));
app.get('/api/places/:slug', requireUser, asyncRoute(async(req,res)=>{const rows=await query('SELECT slug,name,country,summary,history_notes,culture_notes,food_notes,travel_tips,image_ref FROM places WHERE slug=?',[req.params.slug]);if(!rows[0])return res.status(404).json({error:'Place not found.'});const p=rows[0];res.json({place:{slug:p.slug,name:p.name,country:p.country,summary:p.summary,history:p.history_notes,culture:p.culture_notes,food:p.food_notes,tips:p.travel_tips,img:p.image_ref}});}));

app.get('/api/users/:username', requireUser, asyncRoute(async(req,res)=>{const rows=await query('SELECT id,username,display_name,bio,location,profile_visibility,avatar_ref FROM users WHERE username=?',[req.params.username.toLowerCase()]);const person=rows[0];if(!person)return res.status(404).json({error:'Traveler not found.'});const owner=Number(person.id)===req.userId;const following=!!(await query('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?',[req.userId,person.id]))[0];if(!owner&&person.profile_visibility==='private'||!owner&&person.profile_visibility==='followers'&&!following)return res.status(404).json({error:'Traveler not found.'});const posts=await query(`SELECT p.id,p.user_id,u.username,u.display_name,u.avatar_ref,p.place,p.title,p.body,p.image_ref,p.tag,p.created_at AS time_label,(SELECT COUNT(*) FROM post_cheers c WHERE c.post_id=p.id) cheers_count,(SELECT COUNT(*) FROM post_comments c WHERE c.post_id=p.id) comments_count,(SELECT COUNT(*) FROM post_reshares r WHERE r.post_id=p.id) reshares_count,EXISTS(SELECT 1 FROM post_cheers c WHERE c.post_id=p.id AND c.user_id=?) is_cheered,EXISTS(SELECT 1 FROM post_reshares r WHERE r.post_id=p.id AND r.user_id=?) is_reshared,EXISTS(SELECT 1 FROM post_saves s WHERE s.post_id=p.id AND s.user_id=?) is_saved FROM posts p JOIN users u ON u.id=p.user_id WHERE p.user_id=? AND (p.visibility='public' OR ? OR (p.visibility='followers' AND ?)) ORDER BY p.created_at DESC LIMIT 100`,[req.userId,req.userId,req.userId,person.id,owner,following]);const plans=await query(`SELECT id,title,place,trip_type,date_label,start_date,end_date,duration,distance,stops,image_ref,route_summary,notes,visibility FROM plans WHERE user_id=? AND (visibility='public' OR ? OR (visibility='followers' AND ?)) ORDER BY created_at DESC`,[person.id,owner,following]);res.json({user:publicUser(person),posts:posts.map(postView),plans:plans.map(planView)});}));

app.get('/api/people', requireUser, asyncRoute(async (req, res) => {
  const rows = await query(`SELECT u.id,u.username,u.display_name,u.avatar_ref,u.location,EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.followed_id=u.id) AS is_following,(SELECT COUNT(*) FROM follows f WHERE f.followed_id=u.id) AS followers_count FROM users u WHERE u.id<>? AND (u.profile_visibility='public' OR EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.followed_id=u.id)) ORDER BY is_following DESC,u.display_name LIMIT 100`, [req.userId, req.userId, req.userId]);
  return res.json({ people: rows.map(row => ({ id: Number(row.id), handle: `@${row.username}`, name: row.display_name, avatar: row.avatar_ref || 'photo-1500648767791-00dcc994a43e', place: row.location || 'Somewhere out there', following: Boolean(row.is_following), followers: Number(row.followers_count) })) });
}));

app.get('/api/plans', requireUser, asyncRoute(async (req, res) => {
  const rows = await query(`SELECT id,title,place,trip_type,date_label,start_date,end_date,duration,distance,stops,image_ref,route_summary,notes,visibility FROM plans WHERE user_id=? ORDER BY created_at DESC`, [req.userId]);
  return res.json({ plans: rows.map(planView) });
}));

app.post('/api/plans', requireUser, validate(planSchema), asyncRoute(async (req, res) => {
  const { title, place, tripType, date, startDate, endDate, duration, distance, stops, imageRef, routeSummary, notes, visibility, places } = req.body;
  const connection=await pool.getConnection(); let result;
  try { await connection.beginTransaction(); [result] = await connection.execute('INSERT INTO plans (user_id,title,place,trip_type,date_label,start_date,end_date,duration,distance,stops,image_ref,route_summary,notes,visibility) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [req.userId,title,place,tripType,date,startDate||null,endDate||null,duration,distance,stops,imageRef,routeSummary,notes,visibility]); for (const [index,stop] of places.entries()) await connection.execute('INSERT INTO plan_places(plan_id,stop_name,position,visit_date,notes) VALUES(?,?,?,?,?)',[result.insertId,stop.name,index+1,stop.visitDate||null,stop.notes]); await connection.commit(); } catch(error) { await connection.rollback(); throw error; } finally { connection.release(); }
  const [rows] = await pool.execute('SELECT id,title,place,trip_type,date_label,start_date,end_date,duration,distance,stops,image_ref,route_summary,notes,visibility FROM plans WHERE id=?', [result.insertId]);
  return res.status(201).json({ plan: planView(rows[0]) });
}));

app.post('/api/posts', requireUser, validate(postSchema), asyncRoute(async (req, res) => {
  const { title, text, place, imageRef, tag, visibility } = req.body;
  const [result] = await pool.execute('INSERT INTO posts (user_id,title,body,place,image_ref,tag,visibility) VALUES (?,?,?,?,?,?,?)', [req.userId,title,text,place,imageRef,tag,visibility]);
  const [rows] = await pool.execute(`SELECT p.id,p.user_id,u.username,u.display_name,u.avatar_ref,p.place,p.title,p.body,p.image_ref,p.tag,DATE_FORMAT(p.created_at,'%Y-%m-%d %H:%i:%s') AS time_label,0 AS cheers_count,0 AS comments_count,0 AS reshares_count,0 AS is_cheered,0 AS is_reshared,0 AS is_saved FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?`, [result.insertId]);
  const created=postView(rows[0]); if(visibility==='public')io.to('public-feed').emit('feed:new-post',created); else if(visibility==='followers'){const followers=await query('SELECT follower_id FROM follows WHERE followed_id=?',[req.userId]);for(const follower of followers)io.to(`user:${follower.follower_id}`).emit('feed:new-post',created);} return res.status(201).json({ post: created });
}));

async function findPost(postId) { const rows = await query('SELECT id,user_id,visibility FROM posts WHERE id=?', [postId]); return rows[0]; }
async function postIdParam(req, res, next) { const id = Number(req.params.postId); const post=Number.isSafeInteger(id)&&id>0?await findPost(id):null;if(!post)return res.status(404).json({ error: 'Story not found.' });if(Number(post.user_id)!==req.userId&&post.visibility==='private')return res.status(404).json({error:'Story not found.'});if(Number(post.user_id)!==req.userId&&post.visibility==='followers'&&!(await query('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?',[req.userId,post.user_id]))[0])return res.status(404).json({error:'Story not found.'});req.postId = id; return next(); }

app.post('/api/posts/:postId/cheers', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('INSERT IGNORE INTO post_cheers (post_id,user_id) VALUES (?,?)', [req.postId, req.userId]);const owner=(await query('SELECT user_id FROM posts WHERE id=?',[req.postId]))[0]?.user_id;await notifyUser(owner,req.userId,'cheer',req.postId,null,'cheered your story'); return res.json({ cheered: true }); }));
app.delete('/api/posts/:postId/cheers', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('DELETE FROM post_cheers WHERE post_id=? AND user_id=?', [req.postId, req.userId]); return res.json({ cheered: false }); }));
app.post('/api/posts/:postId/reshares', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('INSERT IGNORE INTO post_reshares (post_id,user_id) VALUES (?,?)', [req.postId, req.userId]);const owner=(await query('SELECT user_id FROM posts WHERE id=?',[req.postId]))[0]?.user_id;await notifyUser(owner,req.userId,'reshare',req.postId,null,'reshared your story'); return res.json({ reshared: true }); }));
app.delete('/api/posts/:postId/reshares', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('DELETE FROM post_reshares WHERE post_id=? AND user_id=?', [req.postId, req.userId]); return res.json({ reshared: false }); }));
app.post('/api/posts/:postId/shares', requireUser, postIdParam, asyncRoute(async(req,res)=>{await query('INSERT INTO post_shares(post_id,user_id) VALUES(?,?)',[req.postId,req.userId]);res.status(201).json({shared:true,url:`${config.publicWebUrl||'http://127.0.0.1:5173'}/#Explore`});}));
app.post('/api/posts/:postId/saves', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('INSERT IGNORE INTO post_saves (post_id,user_id) VALUES (?,?)', [req.postId, req.userId]); return res.json({ saved: true }); }));
app.delete('/api/posts/:postId/saves', requireUser, postIdParam, asyncRoute(async (req, res) => { await query('DELETE FROM post_saves WHERE post_id=? AND user_id=?', [req.postId, req.userId]); return res.json({ saved: false }); }));
app.get('/api/posts/:postId/comments', requireUser, postIdParam, asyncRoute(async (req, res) => { const rows = await query(`SELECT c.id,c.body,u.display_name FROM post_comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? ORDER BY c.created_at LIMIT 100`, [req.postId]); return res.json({ comments: rows.map(row => ({ id: Number(row.id), author: row.display_name, text: row.body })) }); }));
app.post('/api/posts/:postId/comments', requireUser, postIdParam, validate(commentSchema), asyncRoute(async (req, res) => { const [result] = await pool.execute('INSERT INTO post_comments (post_id,user_id,body) VALUES (?,?,?)', [req.postId,req.userId,req.body.text]);const owner=(await query('SELECT user_id FROM posts WHERE id=?',[req.postId]))[0]?.user_id;await notifyUser(owner,req.userId,'comment',req.postId,null,'commented on your story'); return res.status(201).json({ comment: { id: Number(result.insertId), author: 'You', text: req.body.text } }); }));

app.post('/api/users/:targetId/follow', requireUser, asyncRoute(async (req, res) => { const id = Number(req.params.targetId); if (!Number.isSafeInteger(id) || id < 1 || id === req.userId) return res.status(400).json({ error: 'That follow is not valid.' }); const target = await query('SELECT id FROM users WHERE id=?', [id]); if (!target[0]) return res.status(404).json({ error: 'Traveler not found.' }); await query('INSERT IGNORE INTO follows (follower_id,followed_id) VALUES (?,?)', [req.userId,id]); await notifyUser(id,req.userId,'follow',null,null,'started following you'); return res.json({ following: true }); }));
app.delete('/api/users/:targetId/follow', requireUser, asyncRoute(async (req, res) => { const id = Number(req.params.targetId); if (!Number.isSafeInteger(id) || id < 1 || id === req.userId) return res.status(400).json({ error: 'That follow is not valid.' }); await query('DELETE FROM follows WHERE follower_id=? AND followed_id=?', [req.userId,id]); return res.json({ following: false }); }));

app.get('/api/places/saves', requireUser, asyncRoute(async (req, res) => { const rows = await query('SELECT place,country,image_ref FROM place_saves WHERE user_id=? ORDER BY created_at DESC', [req.userId]); return res.json({ places: rows.map(row => ({ place: row.place, country: row.country, img: row.image_ref })) }); }));
app.post('/api/places/saves', requireUser, validate(placeSaveSchema), asyncRoute(async (req, res) => { const { place,country,imageRef } = req.body; await query('INSERT INTO place_saves (user_id,place,country,image_ref) VALUES (?,?,?,?) AS incoming ON DUPLICATE KEY UPDATE country=incoming.country,image_ref=incoming.image_ref', [req.userId,place,country,imageRef]); return res.json({ saved: true }); }));
app.delete('/api/places/saves', requireUser, asyncRoute(async (req, res) => { const place = String(req.query.place || '').trim(); if (!place || place.length > 120) return res.status(400).json({ error: 'Place is required.' }); await query('DELETE FROM place_saves WHERE user_id=? AND place=?', [req.userId,place]); return res.json({ saved: false }); }));
app.get('/api/notifications',requireUser,asyncRoute(async(req,res)=>{const rows=await query('SELECT n.id,n.event_type,n.message,n.created_at,n.read_at,u.display_name,u.username FROM notifications n JOIN users u ON u.id=n.actor_id WHERE n.recipient_id=? ORDER BY n.created_at DESC LIMIT 50',[req.userId]);res.json({notifications:rows.map(n=>({id:Number(n.id),type:n.event_type,message:n.message,actor:n.display_name,username:n.username,read:!!n.read_at,createdAt:n.created_at}))});}));
app.patch('/api/notifications/read',requireUser,asyncRoute(async(req,res)=>{await query('UPDATE notifications SET read_at=UTC_TIMESTAMP() WHERE recipient_id=? AND read_at IS NULL',[req.userId]);res.json({read:true});}));

app.use((req, res) => res.status(404).json({ error: 'That API route was not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error.message);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That value is already in use.' });
  return res.status(500).json({ error: config.nodeEnv === 'production' ? 'The server could not complete the request.' : 'The server could not complete the request. Check the API logs.' });
});

server.listen(config.port, config.host, async () => {
  try { await query('SELECT 1'); console.log(`PsyRoam API ready on ${config.host}:${config.port}`); }
  catch (error) { console.error(`MySQL is unavailable: ${error.message}`); server.close(() => process.exit(1)); }
});
process.on('SIGINT', async () => { server.close(); await pool.end(); process.exit(0); });
