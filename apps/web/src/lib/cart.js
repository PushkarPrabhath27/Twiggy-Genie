export function sameCartLines(left, right) {
  const lines = cart => (cart?.lines ?? []).map(line => `${line.dish_id}:${line.quantity}`).sort();
  return JSON.stringify(lines(left)) === JSON.stringify(lines(right));
}
