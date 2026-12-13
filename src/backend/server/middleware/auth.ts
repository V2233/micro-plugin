import { verifyToken } from '../utils/auth.js';

const auth = async (ctx, next) => {
  const token = ctx.request.header.token;
  const result = await verifyToken(token);

  if (!result.ok) {
    ctx.body = {
      code: 403,
      message:
        result.reason === 'expired'
          ? 'token过期'
          : result.reason === 'missing'
            ? '未登录'
            : 'token无效',
    };
    return;
  }

  ctx.state.user = result.payload;
  await next();
};

export default auth;
