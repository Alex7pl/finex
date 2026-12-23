/** "Ana María López" → "AM" */
export const initials = (username: string) =>
  username
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase("es-ES");

export const memberSince = (createdAt: string) =>
  `Miembro desde ${new Intl.DateTimeFormat("es-ES", {
    dateStyle: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date(createdAt))}`;
