import { shiftDay } from "../../utils/calendar";
import { ReaderInput } from "./types";

const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const kind = (name: string) => ({ type: "string", enum: [name] });
const date = { type: "string", format: "date" };

/** The JSON the AI must answer with: one list of entries of the kinds the book has. */
export function outputSchema(expense: string[], income: string[]) {
  const money = (name: string, names: string[]) =>
    object({
      kind: kind(name),
      amount: { type: "integer" },
      category: { type: "string", enum: names },
      date,
      note: { type: ["string", "null"] },
    });
  const kinds = [
    ...(expense.length ? [money("expense", expense)] : []),
    ...(income.length ? [money("income", income)] : []),
    object({
      kind: kind("todo"),
      title: { type: "string" },
      deadline: { anyOf: [date, { type: "null" }] },
      important: { type: "boolean" },
    }),
    object({ kind: kind("weight"), kg: { type: "number" }, date }),
  ];
  return object({ items: { type: "array", items: { anyOf: kinds } } });
}

/** Three Monday-to-Sunday weeks with their dates: the AI miscounts days when left to work them out. */
function weekCalendar(today: string) {
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  return ["tuần trước", "tuần này", "tuần sau"].map((week, w) => {
    const days = [2, 3, 4, 5, 6, 7, 8].map((n, d) => {
      const name = n === 8 ? "chủ nhật" : `thứ ${n}`;
      return `${name} ${shiftDay(today, (w - 1) * 7 + d - sinceMonday)}`;
    });
    return `- "${week}": ${days.join(", ")}`;
  });
}

export function instructions({
  today,
  expense,
  income,
}: Omit<ReaderInput, "text">) {
  const weekday = weekdays[new Date(`${today}T00:00:00Z`).getUTCDay()];
  return [
    "You read one sentence that the owner of a personal Vietnamese money and habits book typed, and turn it into entries for the book.",
    "",
    "Entry kinds:",
    '- expense: money the owner spent. income: money the owner received. amount is a whole number of Vietnamese đồng. Read Vietnamese shorthand: "45k", "45 nghìn" and "45 ngàn" are 45000; "1tr", "1 triệu" and "1 củ" are 1000000; "2tr5" is 2500000; "1 lít" is 100000. category is the closest of the names listed for that kind. note is a few words from the sentence that say what the money was for, without the amount, or null.',
    '- todo: something the owner plans to do. title is a short task in the owner\'s words, starting with a capital letter. deadline is the day it is due, or null when the sentence names no day. A payment or purchase with no amount, such as "đóng tiền nhà", is a todo. important is true only when the sentence says it is important or urgent, such as "quan trọng" or "gấp".',
    '- weight: the owner\'s own body weight in kilograms, such as "cân 68,5kg" or "nặng 70 ký". The weight of something bought is not this kind.',
    "",
    `Dates are YYYY-MM-DD. Today is ${today}, a ${weekday}. In Vietnamese, "thứ 2" is Monday through "thứ 7", Saturday, and "chủ nhật" is Sunday. Work out "hôm nay", "hôm qua", "mai", "ngày kia" and weekday names from today. An expense, income or weight with no day in the sentence is today.`,
    '"5/1" is day 5 of month 1. When the sentence names no week or year, a weekday or a day and month means the latest one up to today for an expense, income or weight, which already happened, and the next one for a todo.',
    "When the sentence names the week, copy the date from this calendar and never count days:",
    ...weekCalendar(today),
    "",
    "Make one entry for each thing the sentence mentions, in the order it mentions them. Never invent an amount: money with no amount is not an entry. Leave out anything that is none of these kinds. If nothing fits, return an empty list.",
    "",
    ...(expense.length ? [`Expense categories: ${expense.join(", ")}`] : []),
    ...(income.length ? [`Income categories: ${income.join(", ")}`] : []),
  ].join("\n");
}

/** The JSON the AI must answer with when it is asked for icons. */
export const iconSchema = object({
  icons: { type: "array", items: { type: "string" } },
});

export const iconInstructions = [
  "The owner of a personal Vietnamese money book is making a spending or income category and needs an icon for it. The message is the category's name, in Vietnamese, sometimes without accents or shortened.",
  "Answer with 6 different emoji that show what the category is about, the best one first. Each entry is exactly one emoji and nothing else.",
  "Use common emoji that Windows 11 and older phones can show. Never use country flags, letters or numbers.",
].join("\n");
