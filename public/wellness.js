const healthSources = {
  schoolWater: ["CDC school hydration guide", "https://www.cdc.gov/school-nutrition/water-access/"],
  waterKids: [
    "American Academy of Pediatrics",
    "https://publications.aap.org/aapnews/news/32874/How-much-water-should-children-drink",
  ],
  waterAdults: [
    "NHS hydration guide",
    "https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/",
  ],
  produce: [
    "WHO food guidance",
    "https://www.who.int/news/item/17-07-2023-who-updates-guidelines-on-fats-and-carbohydrates/",
  ],
  vitaminC: [
    "NIH vitamin C guide",
    "https://ods.od.nih.gov/factsheets/VitaminC-Consumer/",
  ],
  potassium: [
    "NIH potassium guide",
    "https://ods.od.nih.gov/factsheets/Potassium-Consumer/",
  ],
};
function healthSource(key) {
  const [title, url] = healthSources[key];
  return `<a class="health-source" href="${url}" target="_blank" rel="noopener noreferrer">${title}${ic("external-link", 12)}</a>`;
}
const foodIdeas = [
  {
    name: "Dal, rice and an orange",
    benefit:
      "Try an orange with your dal and rice. Its vitamin C helps your body absorb iron from the lentils.",
    source: "vitaminC",
  },
  {
    name: "Banana with plain yoghurt",
    benefit:
      "Slice a banana into plain yoghurt for a study break. Bananas provide potassium, which helps muscles contract and nerves carry signals.",
    source: "potassium",
  },
];
function dailyFoodIndex() {
  return Math.floor(Date.parse(today) / 86400000) % foodIdeas.length;
}
function waterMessage(amount = sum("Water"), goal = db.waterGoalMl) {
  if (!amount)
    return "No water logged today. When you have a drink, add the amount here.";
  if (goal && amount >= goal)
    return "You’ve logged your personal goal for today.";
  if (goal)
    return "Your log is below your goal. If you’re thirsty, have some water at your next break and log what you drink.";
  return "Add water as you drink it. A personal goal lets you see your progress here.";
}
function waterGuide() {
  modal(
    "Your daily water goal",
    `<p>Keeping water handy at school can help you stay hydrated, which may help you concentrate. ${healthSource("schoolWater")}</p>
    <p>Choose a plain-water goal that suits you. If a clinician has given you a fluid plan, follow their advice.</p>
    <strong>Plain water per day for children and teens</strong>
    <dl class="water-ranges"><div><dt>Ages 5–8</dt><dd>About 470–1,180 ml</dd></div>
    <div><dt>Ages 9–13</dt><dd>About 650–1,800 ml</dd></div>
    <div><dt>Ages 14–18</dt><dd>About 860–2,600 ml</dd></div></dl>
    <p>These broad ranges vary with activity, weather, body size and other drinks. ${healthSource("waterKids")}</p>
    <p>For adults, the NHS gives a general guide of 6–8 cups of <b>total fluids</b> a day. Water, milk and other drinks can all contribute. This tracker counts plain water. ${healthSource("waterAdults")}</p>` +
      field(
        "My plain-water goal (ml per day)",
        "waterGoalMl",
        db.waterGoalMl ?? "",
        "number",
        'min="1" step="1" placeholder="Optional"',
      ) +
      "<small>Leave this empty to track water without a goal.</small>",
    "Save goal",
    async (values) => {
      const goal =
        values.waterGoalMl === "" ? null : Number(values.waterGoalMl);
      if (goal !== null && (!Number.isSafeInteger(goal) || goal <= 0))
        throw Error("Enter a positive whole number of millilitres.");
      db.waterGoalMl = goal;
      if ((await save()) === false)
        throw Error("Your goal could not be saved. Please try again.");
    },
  );
}
function foodSuggestion(index) {
  const idea = foodIdeas[index];
  return `<div class="food-idea"><strong>${idea.name}</strong><p>${idea.benefit} ${healthSource(idea.source)}</p>
    ${btn("suggested-food:" + index, "Log this food", "plus", "link")}</div>`;
}
function healthCard() {
  const amount = sum("Water"),
    goal = db.waterGoalMl,
    idea = dailyFoodIndex();
  const foodCount = logs("Food").length;
  const line = (label, icon, color, summary, action) =>
    `<div class="health"><b class="${color}">${ic(icon)}</b>${label}<strong>${esc(summary)}</strong>${btn(action, "", "plus", "circle", "Log " + label)}</div>`;
  return card(
    "Daily wellness",
    "heart-pulse",
    page === 5 ? "" : arrow("page:5", "View details"),
    line(
      "Water intake",
      "droplet",
      "blue",
      amount.toLocaleString("en-US") + " ml",
      "water",
    ) +
      `<div class="water-summary">
        ${
          goal
            ? `<div class="water-progress-label">Daily goal · ${goal.toLocaleString("en-US")} ml</div>
          <progress aria-label="Today's logged water towards your goal" max="${goal}" value="${Math.min(amount, goal)}"></progress>`
            : ""
        }
        <p>${waterMessage(amount, goal)}</p>${btn("water-guide", goal ? "Water guide & edit goal" : "Water guide & set goal", "", "link")}
      </div>` +
      line(
        "Food",
        "apple",
        "orange",
        foodCount + " " + (foodCount === 1 ? "entry" : "entries"),
        "food",
      ) +
      foodSuggestion(idea) +
      line(
        "Mood",
        "smile",
        "purple",
        logs("Mood").at(-1)?.name || "Check in",
        "mood",
      ),
  );
}
function foodGuide() {
  return card(
    "Fruit and vegetables",
    "apple",
    "",
    `<p>WHO suggests at least <b>350 g a day for ages 6–9</b> and <b>400 g from age 10 through adulthood</b>, counting fruit and vegetables together. Try adding vegetables to lunch and whole fruit at a study break. ${healthSource("produce")}</p>` +
      foodSuggestion((dailyFoodIndex() + 1) % foodIdeas.length),
  );
}
