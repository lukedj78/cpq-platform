/** "Marco Bianchi" → "MB", "anna.ops" → "AO"; one word → its first letter; nothing → "?". */
export const initials = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "?";
