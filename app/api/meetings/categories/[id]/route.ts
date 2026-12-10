import { json, route } from '@/lib/auth';
import { deleteCategory, updateCategory } from '@/lib/meetings';

export const PATCH = route<{ id: string }>(async (req, { id }, userId) => {
  await updateCategory(userId, id, (await req.json().catch(() => ({}))) ?? {});
  return json({ ok: true });
});

export const DELETE = route<{ id: string }>(async (_req, { id }, userId) => {
  await deleteCategory(userId, id);
  return json({ ok: true });
});
