const express = require('express');
const createError = require('http-errors');
const prisma = require('../prisma/client');
const readId = require('./read-id');

const router = express.Router();
const categories = ['CLASS', 'EXTRACURRICULAR', 'OTHER'];

router.get('/:id', async function(req, res, next) {
  const id = readId(req.params.id);

  if (id === null) {
    return next(createError(404));
  }

  try {
    const question = await prisma.question.findUnique({
      where: {
        id: id
      }
    });

    if (!question) {
      return next(createError(404));
    }

    res.render('edit', {
      question: question
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
});

router.post('/:id', async function(req, res, next) {
  const id = readId(req.params.id);
  const title = String(req.body.title ?? '').trim();
  const content = String(req.body.content ?? '').trim();
  const authorName = String(req.body.authorName ?? '').trim();
  const category = String(req.body.category ?? '');

  if (id === null) {
    return next(createError(404));
  }

  if (!title || !content || !authorName || !categories.includes(category)) {
    return res.status(400).send('入力内容を確認してください。');
  }

  if (title.length > 100 || content.length > 2000 || authorName.length > 50) {
    return res.status(400).send('入力文字数が上限を超えています。');
  }

  try {
    await prisma.question.update({
      where: {
        id: id
      },
      data: {
        title: title,
        content: content,
        authorName: authorName,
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
