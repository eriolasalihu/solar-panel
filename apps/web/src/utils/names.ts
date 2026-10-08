/** "Arta Krasniqi" -> "AK", "Dren" -> "DR". */
export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase();
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
};

/** "Arta Krasniqi" -> "Arta". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
