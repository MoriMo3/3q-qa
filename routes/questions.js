const express = require('express');
const createError = require('http-errors');
const prisma = require('../prisma/client');
const readId = require('./read-id');
const { requireLogin } = require('../auth/session');
const requireQuestionOwner = require('../auth/question-owner');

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
          },
          include: {
            _count: { select: { likes: true } },
            ...(req.user ? { likes: { where: { userId: req.user.id }, select: { userId: true } } } : {})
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

router.post('/:id/answers', requireLogin, async function(req, res, next) {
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
        questionId,
        authorId: req.user.id,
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

router.post('/:id/delete', requireLogin, requireQuestionOwner, async function(req, res, next) {
  try {
    await prisma.question.delete({ where: { id: req.question.id, authorId: req.user.id } });
    res.redirect(303, '/');
  } catch (error) {
    if (error.code === 'P2025') {
      return next(createError(404));
    }
    next(error);
  }
});

async function loadAnswer(req, res, next) {
  const questionId = readId(req.params.id);
  const answerId = readId(req.params.answerId);
  if (questionId === null || answerId === null) {
    return next(createError(404));
  }

  try {
    const answer = await prisma.answer.findUnique({
      where: { id: answerId, questionId },
      select: { id: true, questionId: true, authorId: true }
    });
    if (!answer) return next(createError(404));
    req.answer = answer;
    next();
  } catch (error) {
    next(error);
  }
}

router.post('/:id/answers/:answerId/delete', requireLogin, loadAnswer, async function(req, res, next) {
  const { id, questionId, authorId } = req.answer;
  if (authorId !== req.user.id) return next(createError(403, 'この回答は回答者のみ削除できます。'));

  try {
    await prisma.answer.delete({ where: { id, questionId, authorId: req.user.id } });
    res.redirect(303, '/questions/' + questionId);
  } catch (error) {
    if (error.code === 'P2025') return next(createError(404));
    next(error);
  }
});

router.post('/:id/answers/:answerId/best', requireLogin, requireQuestionOwner, loadAnswer,
  async function(req, res, next) {
    const { id, questionId } = req.answer;
    try {
      await prisma.question.update({
        where: { id: questionId, authorId: req.user.id },
        data: { bestAnswerId: id }
      });
      res.redirect(303, '/questions/' + questionId);
    } catch (error) {
      if (error.code === 'P2003' || error.code === 'P2025') return next(createError(404));
      next(error);
    }
  });

router.post('/:id/answers/:answerId/like', requireLogin, loadAnswer, async function(req, res, next) {
  const data = { answerId: req.answer.id, userId: req.user.id };
  const action = req.body.action;
  if (action !== 'add' && action !== 'remove') return next(createError(400));

  try {
    if (action === 'add') {
      await prisma.answerLike.createMany({ data, skipDuplicates: true });
    } else {
      await prisma.answerLike.deleteMany({ where: data });
    }
    res.redirect(303, '/questions/' + req.answer.questionId);
  } catch (error) {
    if (error.code === 'P2003') return next(createError(404));
    next(error);
  }
});

module.exports = router;
