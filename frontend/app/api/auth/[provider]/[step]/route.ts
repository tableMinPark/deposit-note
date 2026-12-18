import { callback, start } from '@/lib/server/oauth';
import { reply } from '@/lib/server/http';
export const GET = (req: Request, ctx: { params: Promise<{ provider: string; step: string }> }) => reply(async () => {
  const { provider, step } = await ctx.params;
  if (step === 'start') return start(req, provider);
  if (step === 'callback') return callback(req, provider);
  return Response.json({ code: 'missing' }, { status: 404 });
});
