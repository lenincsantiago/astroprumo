// Cor do indicador do HUD: verde < 60% do limite, amarelo até o limite, vermelho a partir dele.
export function statusFor(value, limit) {
  const r = Math.abs(value) / limit;
  if (r < 0.6) return 'ok';
  if (r < 1) return 'warn';
  return 'bad';
}
