import { z } from "zod";
import { Clock } from "../../core/clock";
import { money } from "../../core/schemas";
import { TransactionRunner } from "../../core/transactions";
import { UserAccess } from "../../core/users";
import { AppError } from "../../utils/AppError";
import { todayInZone } from "../../utils/calendar";
import { validDateOnly } from "../../utils/dates";
import { Category, CategoryRepository } from "../ledger/types";
import { parseBodySchema } from "./schemas";
import { ParsedItem, SentenceReader } from "./types";

export const DAILY_LIMIT = 30;

const moneyItem = z.object({
  kind: z.enum(["expense", "income"]),
  amount: money,
  category: z.string(),
  date: z.unknown(),
  note: z.string().nullable(),
});
const todoItem = z.object({
  kind: z.literal("todo"),
  title: z.string().trim().min(1).max(200),
  deadline: z.unknown(),
  important: z.boolean(),
});
const weightItem = z.object({
  kind: z.literal("weight"),
  kg: z.number().gt(0).max(500),
  date: z.unknown(),
});
const rawItem = z.union([moneyItem, todoItem, weightItem]);

const dayOr = <T>(value: unknown, fallback: T) =>
  typeof value === "string" && validDateOnly(value) ? value : fallback;

/** The items that make sense for this user, with days and categories settled. */
function check(raw: unknown[], categories: Category[], today: string) {
  return raw.flatMap((value): ParsedItem[] => {
    const parsed = rawItem.safeParse(value);
    if (!parsed.success) return [];
    const item = parsed.data;
    if (item.kind === "todo")
      return [
        {
          kind: "todo",
          title: item.title,
          deadline: dayOr(item.deadline, null),
          important: item.important,
        },
      ];
    if (item.kind === "weight")
      return [{ kind: "weight", kg: item.kg, date: dayOr(item.date, today) }];
    const category = categories.find(
      (c) => c.type === item.kind && c.name === item.category,
    );
    if (!category) return [];
    return [
      {
        kind: item.kind,
        amount: item.amount,
        categoryId: category.id,
        date: dayOr(item.date, today),
        note: (item.note ?? "").trim().slice(0, 1200),
      },
    ];
  });
}

const namesOf = (categories: Category[], type: Category["type"]) => [
  ...new Set(categories.filter((c) => c.type === type).map((c) => c.name)),
];

export class MascotService {
  private used = new Map<string, { day: string; count: number }>();

  constructor(
    private reader: SentenceReader,
    private categories: CategoryRepository,
    private users: UserAccess,
    private transactions: TransactionRunner,
    private clock: Clock,
  ) {}

  async parse(userId: string, body: unknown): Promise<{ items: ParsedItem[] }> {
    const { text } = parseBodySchema.parse(body);
    const { today, categories } = await this.transactions.run(
      async (session) => {
        const user = await this.users.read(userId, session);
        return {
          today: todayInZone(this.clock.now(), user.timezone),
          categories: await this.categories.list(userId, session),
        };
      },
    );
    this.take(userId, today);
    let raw: unknown[];
    try {
      raw = await this.reader.read({
        text,
        today,
        expense: namesOf(categories, "expense"),
        income: namesOf(categories, "income"),
      });
    } catch (error) {
      this.giveBack(userId);
      throw error;
    }
    return { items: check(raw, categories, today) };
  }

  /** Counts a read before it starts, so two at once cannot pass the limit. */
  private take(userId: string, today: string) {
    const used = this.used.get(userId);
    const count = used?.day === today ? used.count : 0;
    if (count >= DAILY_LIMIT)
      throw new AppError(
        429,
        "AI_DAILY_LIMIT",
        "Hôm nay Bé Mầm đã ghi hộ 30 lần rồi. Mai mình ghi tiếp nhé.",
      );
    this.used.set(userId, { day: today, count: count + 1 });
  }

  private giveBack(userId: string) {
    const used = this.used.get(userId);
    if (used) used.count--;
  }
}
