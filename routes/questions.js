const express = require('express');
const createError = require('http-errors');
const prisma = require('../prisma/client');
const readId = require('./read-id');

const router = express.Router();

const categoryLabels = {
  CLASS: '授業',
  EXTRACURRICULAR: '課外活動',
  OTHER: 'その他'
};

router.get('/:id', async function(req, res, next) {
  const id = readId(req.params.id);

  if (id === null) {
    return next(createError(404));
  }

  try {
    const question = await prisma.question.findUnique({
      where: {
        id: id
      },
      include: {
        answers: {
          orderBy: {
            createdAt: 'asc'
          }
        }
      }
    });

    if (!question) {
      return next(createError(404));
    }

    res.render('detail', {
      question,
      categoryLabel: categoryLabels[question.category]
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
});

router.post('/:id/answers', async function(req, res, next) {
  const questionId = readId(req.params.id);
  const responderName = String(req.body.responderName ?? '').trim();
  const content = String(req.body.content ?? '').trim();

  if (questionId === null) {
    return next(createError(404));
  }

  if (!responderName || !content) {
    return res.status(400).send('回答者名と回答内容を入力してください。');
  }

  if (responderName.length > 50 || content.length > 2000) {
    return res.status(400).send('入力文字数が上限を超えています。');
  }

  try {
    await prisma.answer.create({
      data: {
        question: { connect: { id: questionId } },
        responderName,
        content
      }
    });

    res.redirect(303, `/questions/${questionId}`);
  } catch (error) {
    if (error.code === 'P2025' || error.code === 'P2003') {
      return next(createError(404));
    }
    console.error(error);
    next(error);
  }
});

router.post('/:id/delete', async function(req, res, next) {
  const id = readId(req.params.id);
  if (id === null) {
    return next(createError(404));
  }

  try {
    await prisma.question.delete({ where: { id } });
    res.redirect(303, '/');
  } catch (error) {
    if (error.code === 'P2025') {
      return next(createError(404));
    }
    next(error);
  }
});

router.post('/:id/answers/:answerId/delete', async function(req, res, next) {
  const questionId = readId(req.params.id);
  const answerId = readId(req.params.answerId);
  if (questionId === null || answerId === null) {
    return next(createError(404));
  }

  try {
    const result = await prisma.answer.deleteMany({
      where: { id: answerId, questionId }
    });
    if (result.count === 0) {
      return next(createError(404));
    }
    res.redirect(303, '/questions/' + questionId);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
