const format = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

export const formatDate = (date: Date) => format.format(date);

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
