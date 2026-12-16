const express = require('express');
const prisma = require('../prisma/client');
const { requireLogin } = require('../auth/session');

const router = express.Router();

const categories = ['CLASS', 'EXTRACURRICULAR', 'OTHER'];
router.use(requireLogin);

router.get('/', function(req, res) {
  res.render('create');
});

router.post('/', async function(req, res) {
  const title = String(req.body.title ?? '').trim();
  const content = String(req.body.content ?? '').trim();
  const authorName = String(req.body.authorName ?? '').trim();
  const category = String(req.body.category ?? '');

  if (!title || !content || !authorName || !categories.includes(category)) {
    return res.status(400).send('入力内容を確認してください。');
  }

  if (title.length > 100 || content.length > 2000 || authorName.length > 50) {
    return res.status(400).send('入力文字数が上限を超えています。');
  }

  try {
    await prisma.question.create({
      data: {
        title,
        content,
        authorName,
        authorId: req.user.id,
        category
      }
    });

    res.redirect(303, '/');
  } catch (error) {
    console.error(error);
    res.status(500).send('質問を登録できませんでした。');
  }
});

module.exports = router;
