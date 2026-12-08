// Hook de test: în Node, importul „cloudflare:email” (existent doar în Workers) se înlocuiește cu o clasă goală.
export async function resolve(spec, ctx, next) {
  if (spec === "cloudflare:email") return { url: "data:text/javascript,export class EmailMessage{}", shortCircuit: true };
  return next(spec, ctx);
}
