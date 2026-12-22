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
    '- todo: something the owner plans to do. title is a short task in the owner\'s words, starting with a capital letter. deadline is the day it is due, or null when the sentence names no day. important is true only when the sentence says it is important or urgent, such as "quan trọng" or "gấp".',
    '- weight: the owner\'s own body weight in kilograms, such as "cân 68,5kg" or "nặng 70 ký". The weight of something bought is not this kind.',
    "",
    `Dates are YYYY-MM-DD. Today is ${today}, a ${weekday}. In Vietnamese, "thứ 2" is Monday through "thứ 7", Saturday, and "chủ nhật" is Sunday. Work out "hôm nay", "hôm qua", "mai", "ngày kia" and weekday names from today. An expense, income or weight with no day in the sentence is today.`,
    "",
    "Make one entry for each thing the sentence mentions, in the order it mentions them. Never invent an amount: money with no amount is not an entry. Leave out anything that is none of these kinds. If nothing fits, return an empty list.",
    "",
    ...(expense.length ? [`Expense categories: ${expense.join(", ")}`] : []),
    ...(income.length ? [`Income categories: ${income.join(", ")}`] : []),
  ].join("\n");
}
