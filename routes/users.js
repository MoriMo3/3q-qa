const express = require('express');
const prisma = require('../prisma/client');
const { validPassword, hashPassword, verifyPassword } = require('../auth/password');
const { anonymousFormToken, verifyForm, startSession, endSession } = require('../auth/session');

const router = express.Router();

function showForm(req, res, mode, username = '', error = '', status = 200) {
  anonymousFormToken(req, res);
  return res.status(status).render('auth', { mode, username, error });
}

function readUsername(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function usernameFitsIndex(username) {
  // PostgreSQLの一意インデックスに収まるサイズにする。
  return Buffer.byteLength(username, 'utf8') <= 2000;
}

router.get('/', (req, res) => res.redirect(req.user ? '/' : '/users/login'));

router.get('/register', (req, res) => {
  if (req.user) return res.redirect('/');
  return showForm(req, res, 'register');
});

router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/');
  return showForm(req, res, 'login');
});

router.post('/register', verifyForm, async (req, res, next) => {
  if (req.user) return res.redirect(303, '/');
  const username = readUsername(req.body.username);
  const password = req.body.password;
  if (!usernameFitsIndex(username)) {
    return showForm(req, res, 'register', '', 'ユーザー名が長すぎます。', 400);
  }
  if (!username || !validPassword(password)) {
    return showForm(req, res, 'register', username, 'ユーザー名とパスワードを入力してください。', 400);
  }

  try {
    const user = await prisma.user.create({
      data: { username, passwordHash: await hashPassword(password) },
      select: { id: true }
    });
    await startSession(res, user.id);
    res.redirect(303, '/');
  } catch (error) {
    if (error.code === 'P2002') {
      return showForm(req, res, 'register', username, 'そのユーザー名は使用されています。', 409);
    }
    next(error);
  }
});

router.post('/login', verifyForm, async (req, res, next) => {
  if (req.user) return res.redirect(303, '/');
  const username = readUsername(req.body.username);
  const password = req.body.password;
  const message = 'ユーザー名またはパスワードが違います。';
  if (!usernameFitsIndex(username)) {
    return showForm(req, res, 'login', '', message, 401);
  }
  if (!username || !validPassword(password)) {
    return showForm(req, res, 'login', username, message, 401);
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!await verifyPassword(password, user?.passwordHash)) {
      return showForm(req, res, 'login', username, message, 401);
    }
    await startSession(res, user.id);
    res.redirect(303, '/');
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    if (req.user) await endSession(req, res);
    res.redirect(303, '/');
  } catch (error) {
    next(error);
  }
});

module.exports = router;
