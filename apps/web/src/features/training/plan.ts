import type { PlanSlot } from "./types";
/** The five-week programme. Sets are listed for weeks 1 to 5. */
export type PlanExercise = {
  /** Same as the built-in exercise's name, which links the two. */
  name: string;
  vi: string;
  sets: readonly [number, number, number, number, number];
  reps: string;
  rest: number;
  target: string;
  how: string;
  /** File in public/exercises. */
  image: string;
  swap: string;
  video: string;
  /** Always leaves two reps in reserve, whatever the week says. */
  heavy?: boolean;
  /** Ends with a drop set in week 4. */
  drop?: boolean;
};
export type PlanDay = {
  /** 1 is Monday, 7 is Sunday. */
  day: number;
  label: string;
  title: string;
  morning?: string;
  note: string;
  exercises: PlanExercise[];
};
export const planWeeks = [
  {
    name: "Khởi động",
    rir: "Dừng khi còn dư 3 lần",
    todo: "Tìm mức tạ đúng, học bài mới. Chụp ảnh và đo ngày đầu.",
  },
  {
    name: "Tăng tốc",
    rir: "Dừng khi còn dư 2 lần",
    todo: "Thêm hiệp. Cố thêm 1 lần lặp hoặc nấc tạ nhỏ nhất.",
  },
  {
    name: "Nặng",
    rir: "Dừng khi còn dư 1–2 lần",
    todo: "Thêm hiệp ở các bài chính. Ngủ đủ 8 giờ.",
  },
  {
    name: "Địa ngục",
    rir: "Dừng khi còn dư 1 lần, bài phụ có hiệp cuối về 0",
    todo: "Thêm drop set ở ba bài có ghi. Không tăng gì thêm ngoài lịch.",
  },
  {
    name: "Hồi và đo",
    rir: "Dừng khi còn dư 2–3 lần",
    todo: "Giữ mức tạ tuần 4, giảm hiệp. Cuối tuần chụp ảnh và đo lại.",
  },
] as const;
export const planRules = [
  [
    "Trước mỗi buổi",
    "Làm nóng 5 phút, rồi 2–3 hiệp nhẹ tăng dần cho bài đầu tiên. Các hiệp này không tính.",
  ],
  [
    "Khi nào tăng tạ",
    "Mọi hiệp đều chạm số lần cao nhất mà vẫn còn dư đúng như tuần đó: buổi sau tăng nấc nhỏ nhất. Không đủ số lần tối thiểu: giảm tạ.",
  ],
  [
    "Drop set tuần 4",
    "Hiệp cuối hết sức thì giảm khoảng 25% tạ, làm tiếp tới khi còn dư 1 lần.",
  ],
  [
    "Ăn và ngủ",
    "Khoảng 2.600–2.800 kcal và 100–130 g đạm mỗi ngày, ngủ 8 giờ. Đêm ngủ dưới 6 giờ thì hôm sau bớt một hiệp mỗi bài và không tập về 0.",
  ],
  ["Sau tuần 5", "Nghỉ nhẹ vài ngày rồi lặp lại từ mức tuần 2."],
  [
    "Giảm về số hiệp tuần 1",
    "Khi có từ hai dấu hiệu: tạ tụt hai buổi liên tiếp ở nhiều bài, ngủ kém kéo dài, đau khớp, cơ chưa hết đau khi tới buổi kế của nhóm đó.",
  ],
  [
    "Dừng bài",
    "Khi đau nhói ở vai, khuỷu, gối hoặc lưng. Đổi sang bài thay thế, đau tái diễn thì đi khám.",
  ],
  [
    "Đi khám ngay",
    "Khi nước tiểu sẫm như nước trà, cơ đau hay sưng dữ dội hơn hẳn bình thường, hoặc yếu bất thường. Đau ngực, ngất hoặc khó thở nặng thì gọi 115.",
  ],
] as const;
const page = (name: string) =>
  `https://www.muscleandstrength.com/exercises/${name}.html`;
const search = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`;
const inclinePress = {
  name: "Incline DB Press",
  image: "incline-db-press",
  vi: "Đẩy tạ đơn ghế dốc 30°",
  reps: "8–12",
  rest: 120,
  target: "Ngực trên",
  swap: "Máy đẩy ngực dốc",
  video: page("incline-dumbbell-bench-press"),
};
const lateralRaise = {
  name: "DB Lateral Raise",
  image: "db-lateral-raise",
  vi: "Dang vai tạ đơn",
  target: "Vai giữa",
  swap: "Dang vai cáp",
  video: page("dumbbell-lateral-raise"),
};
const reverseFly = {
  name: "DB Reverse Fly",
  image: "db-reverse-fly",
  vi: "Dang tạ đơn vai sau",
  target: "Vai sau",
  video: page("bent-over-dumbbell-reverse-fly"),
};
const overhead = {
  name: "Overhead Extension",
  image: "overhead-extension",
  vi: "Duỗi tay sau qua đầu",
  sets: [2, 3, 3, 3, 2],
  reps: "10–15",
  rest: 75,
  target: "Tay sau, đầu dài",
  how: "Gập khuỷu thật sâu rồi duỗi hết. Không ưỡn lưng.",
  swap: "Duỗi tạ đơn sau đầu",
  video: page("overhead-tricep-extension"),
} satisfies PlanExercise;
const pushdown = {
  name: "Rope Pushdown",
  image: "rope-pushdown",
  vi: "Đẩy dây xuống",
  sets: [1, 2, 2, 2, 1],
  reps: "10–15",
  rest: 60,
  target: "Tay sau, đầu ngoài",
  how: "Khuỷu sát thân, tách dây ở cuối.",
  swap: "Đẩy cáp thanh thẳng",
  video: page("rope-tricep-extension"),
} satisfies PlanExercise;
export const planDays: PlanDay[] = [
  {
    day: 1,
    label: "Thứ 2",
    title: "Chân",
    note: "Tập squat và RDL khi còn khỏe nhất. Hai bài này luôn chừa ít nhất 2 lần.",
    exercises: [
      {
        name: "Squat",
        image: "squat",
        vi: "Squat với đòn",
        sets: [2, 3, 3, 3, 2],
        reps: "6–10",
        rest: 150,
        target: "Đùi trước, mông",
        how: "Gối theo hướng mũi chân. Luôn đặt chốt an toàn.",
        swap: "Hack squat, goblet squat",
        video: page("squat"),
        heavy: true,
      },
      {
        name: "Romanian Deadlift",
        image: "romanian-deadlift",
        vi: "Kéo đòn chân gần thẳng",
        sets: [2, 2, 3, 3, 2],
        reps: "8–10",
        rest: 150,
        target: "Đùi sau, mông",
        how: "Đẩy hông ra sau, lưng phẳng, đòn sát chân. Dừng khi đùi sau căng.",
        swap: "RDL tạ đơn, sumo deadlift tạ nhẹ",
        video: search("romanian deadlift"),
        heavy: true,
      },
      {
        name: "Leg Press",
        image: "leg-press",
        vi: "Đạp đùi máy",
        sets: [1, 2, 2, 3, 1],
        reps: "10–15",
        rest: 120,
        target: "Đùi trước, mông",
        how: "Hạ sâu tới trước khi mông cuộn khỏi đệm. Không khóa bật gối.",
        swap: "Hack squat",
        video: page("45-degree-leg-press"),
      },
      {
        name: "Leg Extension",
        image: "leg-extension",
        vi: "Đá đùi trước máy",
        sets: [2, 2, 3, 3, 2],
        reps: "12–15",
        rest: 75,
        target: "Cơ thẳng đùi",
        how: "Ngả nhẹ lưng ghế, duỗi hết, giữ 1 giây, hạ chậm.",
        swap: "Sissy squat có vịn",
        video: search("leg extension"),
        drop: true,
      },
      {
        name: "Seated Leg Curl",
        image: "seated-leg-curl",
        vi: "Ngồi gập đùi sau",
        sets: [2, 3, 3, 3, 2],
        reps: "10–15",
        rest: 75,
        target: "Đùi sau",
        how: "Khóa đùi chắc, gập hết, thả thật chậm.",
        swap: "Nằm gập đùi sau",
        video: search("seated leg curl"),
      },
      {
        name: "Standing Calf Raise",
        image: "standing-calf-raise",
        vi: "Đứng nhón bắp chân",
        sets: [2, 3, 3, 4, 2],
        reps: "8–12",
        rest: 75,
        target: "Cơ bụng chân",
        how: "Gối gần thẳng, hạ gót sâu, dừng 1 giây ở đáy.",
        swap: "Nhón trên máy đạp đùi",
        video: search("standing calf raise"),
      },
    ],
  },
  {
    day: 2,
    label: "Thứ 3",
    title: "Đẩy: ngực, vai giữa, tay sau",
    note: "Ngực đi theo thứ tự trên, giữa, dưới.",
    exercises: [
      {
        ...inclinePress,
        sets: [2, 3, 3, 3, 2],
        how: "Ghế khoảng 30°. Dốc quá 45° thì vai trước làm thay ngực.",
      },
      {
        name: "Bench Press",
        image: "bench-press",
        vi: "Đẩy đòn ghế ngang",
        sets: [2, 2, 3, 3, 2],
        reps: "6–10",
        rest: 150,
        target: "Ngực giữa và dưới",
        how: "Ép bả vai, hạ đòn có kiểm soát. Có chốt an toàn hoặc người đỡ.",
        swap: "Máy đẩy ngực ngang",
        video: page("barbell-bench-press"),
        heavy: true,
      },
      {
        name: "High-to-Low Cable Fly",
        image: "high-to-low-cable-fly",
        vi: "Ép cáp từ trên xuống",
        sets: [2, 2, 3, 3, 2],
        reps: "12–15",
        rest: 75,
        target: "Ngực dưới",
        how: "Cáp đặt cao, khép tay xuống trước hông, siết 1 giây.",
        swap: "Chống xà kép có trợ lực",
        video: search("high to low cable fly"),
      },
      {
        ...lateralRaise,
        sets: [3, 3, 4, 4, 2],
        reps: "12–20",
        rest: 60,
        how: "Dẫn bằng khuỷu, nâng ngang vai. Không nhún vai.",
        drop: true,
      },
      overhead,
      pushdown,
    ],
  },
  {
    day: 3,
    label: "Thứ 4",
    title: "Kéo: xô, lưng giữa, vai sau, tay trước",
    morning: "Sáng chạy nhẹ 20 phút, vẫn nói được thành câu.",
    note: "Nghĩ tới việc kéo khuỷu, đừng kéo bằng bàn tay. Mai đá bóng nên hôm nay không tập chân.",
    exercises: [
      {
        name: "Lat Pulldown",
        image: "lat-pulldown",
        vi: "Kéo xô trước ngực",
        sets: [2, 3, 3, 3, 2],
        reps: "8–12",
        rest: 120,
        target: "Xô (độ rộng lưng)",
        how: "Kéo khuỷu xuống sườn, thả chậm hết tầm. Không ngửa người giật.",
        swap: "Hít xà có trợ lực",
        video: page("lat-pull-down"),
      },
      {
        name: "Machine Row",
        image: "machine-row",
        vi: "Chèo máy tựa ngực",
        sets: [2, 3, 3, 3, 2],
        reps: "8–12",
        rest: 120,
        target: "Lưng giữa, xô dưới",
        how: "Khuỷu gần thân, kéo về sườn dưới, giữ 1 giây.",
        swap: "Chèo tạ đơn tựa ghế",
        video: page("machine-row"),
      },
      {
        name: "Straight Arm Pulldown",
        image: "straight-arm-pulldown",
        vi: "Kéo cáp tay thẳng",
        sets: [1, 1, 2, 2, 1],
        reps: "12–15",
        rest: 75,
        target: "Xô",
        how: "Khuỷu hơi chùng và giữ yên, ấn cáp theo vòng cung về đùi.",
        swap: "Máy pullover",
        video: page("straight-arm-lat-pull-down"),
      },
      {
        ...reverseFly,
        sets: [2, 3, 3, 3, 2],
        reps: "12–20",
        rest: 60,
        how: "Lưng phẳng, mở khuỷu sang bên. Tạ nhẹ, không giật.",
        swap: "Máy ép ngực ngược",
      },
      {
        name: "Incline DB Curl",
        image: "incline-db-curl",
        vi: "Cuốn tay ghế dốc",
        sets: [2, 2, 2, 3, 2],
        reps: "8–12",
        rest: 75,
        target: "Tay trước, đầu dài",
        how: "Tựa lưng, khuỷu ở sau thân, hạ hết tầm.",
        swap: "Cuốn tạ đơn đứng",
        video: page("incline-dumbbell-curl"),
      },
      {
        name: "Hammer Curl",
        image: "hammer-curl",
        vi: "Cuốn tạ kiểu búa",
        sets: [1, 2, 2, 2, 1],
        reps: "10–15",
        rest: 60,
        target: "Cơ cánh tay, cẳng tay",
        how: "Lòng bàn tay đối nhau, không đung đưa hông.",
        swap: "Cuốn dây thừng",
        video: page("standing-hammer-curl"),
      },
      {
        name: "Pallof Press",
        image: "pallof-press",
        vi: "Đẩy cáp chống xoay",
        sets: [1, 1, 2, 2, 1],
        reps: "10–12 mỗi bên",
        rest: 45,
        target: "Bụng chéo",
        how: "Đứng ngang với cáp, đẩy tay ra trước, giữ thân không xoay.",
        swap: "Plank nghiêng 30–40 giây",
        video: search("pallof press"),
      },
    ],
  },
  {
    day: 4,
    label: "Thứ 5",
    title: "Đá bóng sân 7",
    note: "Trận 90 phút, không tập tạ.",
    exercises: [],
  },
  {
    day: 5,
    label: "Thứ 6",
    title: "Ngực và lưng, thêm vai giữa",
    note: "Chân nghỉ sau trận bóng. Tay để dành cho thứ 7.",
    exercises: [
      {
        ...inclinePress,
        sets: [2, 2, 3, 3, 2],
        how: "Dùng cùng mức tạ thứ 3.",
      },
      {
        name: "Machine Row, khuỷu mở",
        image: "machine-row",
        vi: "Chèo máy về giữa ngực",
        sets: [2, 2, 2, 3, 2],
        reps: "8–12",
        rest: 120,
        target: "Lưng trên, cơ thang giữa",
        how: "Mở khuỷu 45–60°, ép hai bả vai lại.",
        swap: "Chèo cáp tay cầm rộng",
        video: page("machine-row"),
      },
      {
        name: "Decline DB Press",
        image: "decline-db-press",
        vi: "Đẩy tạ đơn ghế dốc xuống",
        sets: [1, 1, 2, 2, 1],
        reps: "8–12",
        rest: 120,
        target: "Ngực dưới",
        how: "Ghế dốc xuống 15°, khóa chân chắc. Nhờ người đưa tạ nếu nặng.",
        swap: "Máy đẩy dốc xuống, xà kép trợ lực",
        video: search("decline dumbbell press"),
      },
      {
        name: "Lat Pulldown, tay hẹp",
        image: "lat-pulldown",
        vi: "Kéo xô tay cầm chữ V",
        sets: [2, 2, 3, 3, 2],
        reps: "10–12",
        rest: 90,
        target: "Xô dưới",
        how: "Kéo tay cầm về ngực trên, khuỷu ép vào sườn.",
        swap: "Kéo xô một tay",
        video: page("lat-pull-down"),
      },
      {
        name: "Standing Cable Fly",
        image: "high-to-low-cable-fly",
        vi: "Ép ngực với cáp ngang vai",
        sets: [1, 2, 2, 2, 1],
        reps: "12–15",
        rest: 75,
        target: "Ngực giữa",
        how: "Khép tay ngang ngực, siết 1 giây.",
        swap: "Máy ép ngực",
        video: page("cable-crossovers-%28mid-chest%29"),
      },
      {
        name: "Cable Lateral Raise",
        image: "cable-lateral-raise",
        vi: "Dang vai cáp một bên",
        sets: [2, 3, 3, 3, 2],
        reps: "12–15",
        rest: 45,
        target: "Vai giữa",
        how: "Cáp thấp, dẫn bằng khuỷu, thân đứng yên. Đủ hai bên là một hiệp.",
        swap: "Dang vai tạ đơn",
        video: page("one-arm-cable-lateral-raise"),
      },
    ],
  },
  {
    day: 6,
    label: "Thứ 7",
    title: "Vai, tay và bụng",
    morning:
      "Sáng chạy nhẹ 20 phút. Chân còn mỏi sau trận bóng thì bỏ buổi chạy.",
    note: "Dang vai xen kẽ với vai sau, cuốn tay xen kẽ với tay sau.",
    exercises: [
      {
        name: "Seated DB Shoulder Press",
        image: "seated-db-shoulder-press",
        vi: "Ngồi đẩy vai tạ đơn",
        sets: [2, 2, 3, 3, 2],
        reps: "8–12",
        rest: 120,
        target: "Vai trước, vai giữa",
        how: "Ghế gần thẳng, đẩy lên không ưỡn lưng, hạ tới ngang tai.",
        swap: "Máy đẩy vai",
        video: search("seated dumbbell shoulder press"),
      },
      {
        ...lateralRaise,
        sets: [2, 2, 2, 3, 2],
        reps: "15–20",
        rest: 45,
        how: "Làm xen kẽ với bài vai sau.",
      },
      {
        ...reverseFly,
        sets: [1, 2, 2, 2, 1],
        reps: "15–20",
        rest: 45,
        how: "Tạ nhẹ, giữ 1 giây ở đỉnh.",
        swap: "Face pull với cáp",
      },
      {
        name: "Barbell Curl",
        image: "barbell-curl",
        vi: "Cuốn tay với đòn",
        sets: [2, 2, 3, 3, 2],
        reps: "8–12",
        rest: 60,
        target: "Tay trước, đầu ngắn",
        how: "Khuỷu yên, không ngả người hất đòn.",
        swap: "Thanh EZ",
        video: page("standing-barbell-curl"),
      },
      { ...overhead, sets: [2, 2, 3, 3, 2] },
      { ...pushdown, drop: true },
      {
        name: "Cable Crunch",
        image: "cable-crunch",
        vi: "Gập bụng với cáp",
        sets: [2, 2, 2, 3, 2],
        reps: "10–15",
        rest: 60,
        target: "Bụng trên",
        how: "Cuộn sườn về phía chậu, thở ra hết. Không kéo bằng tay.",
        swap: "Gập bụng trên thảm",
        video: page("cable-crunch"),
      },
      {
        name: "Hanging Knee Raise",
        image: "hanging-knee-raise",
        vi: "Treo người nâng gối",
        sets: [2, 2, 2, 2, 1],
        reps: "8–15",
        rest: 60,
        target: "Bụng dưới",
        how: "Cuộn chậu khi nâng gối, hạ chậm, không đung đưa.",
        swap: "Gập bụng ngược trên thảm",
        video: page("hanging-knee-raise"),
      },
    ],
  },
  {
    day: 7,
    label: "Chủ nhật",
    title: "Nghỉ hoàn toàn",
    note: "Để cơ hồi phục, ngủ đủ 8 giờ.",
    exercises: [],
  },
];
export const setsIn = (day: PlanDay, week: number) =>
  day.exercises.reduce((sum, e) => sum + e.sets[week - 1], 0);
/** Days with exercises, which a workout can follow. */
export const trainingDays = planDays.filter((d) => d.exercises.length);
/** "Tuần 1 · Thứ 2: Chân" */
export function planLabel({ week, day }: PlanSlot) {
  const { label, title } = planDays[day - 1];
  return `Tuần ${week} · ${label}: ${title}`;
}
