/**
 * The order of the tools on the main screen, as each user arranges it. Kept on the device, per account.
 * A tool added to the app later, which the saved order does not know, takes its own place from the default order.
 */
export function orderTools(defaults: string[], saved: string[] | null): string[] {
  if (!saved?.length) return defaults;
  const known = saved.filter((id, i) => defaults.includes(id) && saved.indexOf(id) === i);
  const out = [...known];
  defaults.forEach((id, i) => {
    if (out.includes(id)) return;
    // after the tool that comes before it by default (or first)
    const before = defaults.slice(0, i).reverse().find((d) => out.includes(d));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, id);
  });
  return out;
}

/** Moves `id` to where `target` is now. */
export function moveTool(order: string[], id: string, target: string): string[] {
  const from = order.indexOf(id);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return order;
  const out = [...order];
  out.splice(from, 1);
  out.splice(to, 0, id);
  return out;
}

export const toolOrderKey = (userId: string) => `toolOrder:${userId}`;
