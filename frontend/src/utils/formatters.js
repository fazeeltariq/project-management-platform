export const cn = (...values) => values.filter(Boolean).join(" ");

export const sentenceCase = (value = "") => value
  .toString()
  .replaceAll("_", " ")
  .toLowerCase()
  .replace(/^./, (letter) => letter.toUpperCase());

export const formatDate = (value, fallback = "No date") => {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? fallback
    : new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(date);
};

export const formatDateTime = (value, fallback = "Not available") => {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? fallback
    : new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
};

export const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};

export const toDateTimeInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
};

export const initials = (name = "User") => name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase())
  .join("");

export const percent = (value) => value === null || value === undefined
  ? "—"
  : `${Number(value).toFixed(Number(value) % 1 === 0 ? 0 : 1)}%`;

export const hours = (value) => `${Number(value || 0).toFixed(
  Number(value || 0) % 1 === 0 ? 0 : 1,
)}h`;
