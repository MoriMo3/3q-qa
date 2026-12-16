const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const createError = require('http-errors');
const prisma = require('../prisma/client');

const secure = process.env.NODE_ENV === 'production';
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
const sessionCookie = secure ? '__Host-qa_session' : 'qa_session';
const formCookie = secure ? '__Host-qa_form' : 'qa_form';
const sessionAge = 7 * 24 * 60 * 60 * 1000;

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function isToken(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}

async function loadSession(req, res, next) {
  req.user = res.locals.currentUser = null;
  res.locals.csrfToken = null;
  const token = req.cookies[sessionCookie];
  if (!isToken(token)) return next();

  try {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hash(token) },
      include: { user: { select: { id: true, username: true } } }
    });
    if (session && session.expiresAt > new Date()) {
      req.user = res.locals.currentUser = session.user;
      res.locals.csrfToken = hash('form:' + token);
      res.set('Cache-Control', 'private, no-store');
    }
    next();
  } catch (error) {
    next(error);
  }
}

function anonymousFormToken(req, res) {
  res.set('Cache-Control', 'private, no-store');
  let token = req.cookies[formCookie];
  if (!isToken(token)) {
    token = randomBytes(32).toString('hex');
    res.cookie(formCookie, token, { ...cookieOptions, maxAge: 3600000 });
  }
  res.locals.csrfToken = token;
}

function verifyForm(req, res, next) {
  const received = req.body?._csrf;
  const expected = req.user ? res.locals.csrfToken : req.cookies[formCookie];
  if (!isToken(received) || !isToken(expected) ||
    !timingSafeEqual(Buffer.from(received), Buffer.from(expected))) {
    return next(createError(403, 'ページを開き直して、もう一度送信してください。'));
  }
  next();
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  if (req.method === 'GET') return res.redirect('/users/login');
  return next(createError(401, 'この操作にはログインが必要です。'));
}

async function startSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  const now = new Date();
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.session.create({
      data: { tokenHash: hash(token), userId, expiresAt: new Date(now.getTime() + sessionAge) }
    })
  ]);
  res.clearCookie(formCookie, cookieOptions);
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionAge });
}

async function endSession(req, res) {
  const token = req.cookies[sessionCookie];
  if (isToken(token)) {
    await prisma.session.deleteMany({ where: { tokenHash: hash(token) } });
  }
  res.clearCookie(sessionCookie, cookieOptions);
}

module.exports = { loadSession, anonymousFormToken, verifyForm, requireLogin, startSession, endSession };
