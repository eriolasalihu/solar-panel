/** "Mirëmëngjes" / "Mirëdita" / "Mirëmbrëma" for the given time. */
export const greeting = (now = new Date()) => {
  const hour = now.getHours();
  if (hour < 12) return 'Mirëmëngjes';
  if (hour < 18) return 'Mirëdita';
  return 'Mirëmbrëma';
};
