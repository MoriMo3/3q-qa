var express = require('express');
var router = express.Router();

const prisma = require('../prisma/client');

const categoryLabels = {
  CLASS: '授業',
  EXTRACURRICULAR: '課外活動',
  OTHER: 'その他'
};

router.get('/', async function(req, res, next) {
  const keyword = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' &&
    Object.prototype.hasOwnProperty.call(categoryLabels, req.query.category)
    ? req.query.category
    : '';

  const where = {};
  if (keyword) {
    const pattern = keyword.replace(/[\\%_]/g, '\\$&');
    where.OR = [
      { title: { contains: pattern, mode: 'insensitive' } },
      { content: { contains: pattern, mode: 'insensitive' } }
    ];
  }
  if (category) {
    where.category = category;
  }

  try {
    const questions = await prisma.question.findMany({
      where,
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.render('index', {
      questions,
      categoryLabels,
      keyword,
      category
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
});

module.exports = router;
