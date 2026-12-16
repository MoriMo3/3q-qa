/*
 * 3Q最終課題における生成AIの利用
 *
 * 使用ツールは ChatGPT の Codex。主なコード提案・実装は2026年12月14日〜15日（日本時間）。
 * 実装・公開時に確認できたモデルは GPT-6.2-sol。初期のコード提案のモデルは未確認。
 *
 * - DB設計（prisma/schema.prisma）では、質問と回答の1対多の関係や連鎖削除の設計に利用。
 * - 質問の投稿・一覧・詳細・編集と回答の投稿では、routes/ と views/ のコード案の生成、
 *   実装中の確認、ルートの配置の修正に利用。
 * - 質問・回答の削除、検索・カテゴリ絞り込み、404画面では、コードの生成と実装に利用。
 * - Vercel・Neonでの公開では、設定（vercel.json、prisma.config.ts、package.json）、
 *   DBマイグレーションの調整、動作確認に利用。
 *
 * 主な依頼（要約）は「質問と回答のDB設計」
 * 「誤っている箇所の修正」「残りの基本機能を実装して公開まで進める」。
 * ローカルと公開先で、質問の登録・表示・編集・削除、回答の操作、
 * 検索、入力チェック、404の動作を確認した。
 *
 * 2026年12月16日の追加実装でもCodexを使用。
 * 依頼は「ログイン・ユーザー管理、投稿者ごとの権限、ベストアンサー、いいねを追加する現状から間違っているところを1から説明しながら作る手順を教えて」。
 * 対象は auth/ の認証処理とセッション、Prismaのモデルと移行、
 * routes/ と views/ の権限チェック・回答操作・画面。
 * 課題要件に沿った入力ルールと編集項目の整理にもCodexを使用。
 */

require('dotenv').config({ quiet: true });

var createError = require('http-errors');
var express = require('express');
var ejs = require('ejs');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var { loadSession, verifyForm } = require('./auth/session');

var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
var createRouter = require('./routes/create');
var questionsRouter = require('./routes/questions');
var editRouter = require('./routes/edit');

var app = express();


// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.engine('ejs', ejs.renderFile);
app.set('view engine', 'ejs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(loadSession);
app.use(function(req, res, next) {
  if (req.method === 'POST' && req.user) return verifyForm(req, res, next);
  next();
});

app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/create', createRouter);
app.use('/edit', editRouter);
app.use('/questions', questionsRouter);


// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});


// error handler
app.use(function(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
  }
  const detail = status === 401 || status === 403 ? err.message : '';
  res.status(status).render('error', { status, detail });
});

module.exports = app;
