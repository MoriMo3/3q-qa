const express = require('express');
const createError = require('http-errors');
const prisma = require('../prisma/client');
const { requireLogin } = require('../auth/session');
const requireQuestionOwner = require('../auth/question-owner');

const router = express.Router();
const categories = ['CLASS', 'EXTRACURRICULAR', 'OTHER'];

router.get('/:id', requireLogin, requireQuestionOwner, function(req, res) {
  res.render('edit', { question: req.question });
});

router.post('/:id', requireLogin, requireQuestionOwner, async function(req, res, next) {
  const id = req.question.id;
  const title = String(req.body.title ?? '').trim();
  const content = String(req.body.content ?? '').trim();
  const category = String(req.body.category ?? '');

  if (!title || !content || !categories.includes(category)) {
    return res.status(400).send('入力内容を確認してください。');
  }

  try {
    await prisma.question.update({
      where: {
        id,
        authorId: req.user.id
      },
      data: {
        title: title,
        content: content,
        category: category
      }
    });

    res.redirect(303, `/questions/${id}`);
  } catch (error) {
    if (error.code === 'P2025') {
      return next(createError(404));
    }

    console.error(error);
    next(error);
  }
});

module.exports = router;
