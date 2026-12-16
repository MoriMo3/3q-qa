const createError = require('http-errors');
const prisma = require('../prisma/client');
const readId = require('../routes/read-id');

module.exports = async function requireQuestionOwner(req, res, next) {
  const id = readId(req.params.id);
  if (id === null) return next(createError(404));

  try {
    const question = await prisma.question.findUnique({ where: { id } });
    if (!question) return next(createError(404));
    if (question.authorId !== req.user.id) {
      return next(createError(403, 'この操作は質問の投稿者のみ行えます。'));
    }
    req.question = question;
    next();
  } catch (error) {
    next(error);
  }
};
