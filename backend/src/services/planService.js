export const generatePlanLogic = (topics, profile) => {
  const dailyLimit = profile.daily_time;

  let totalTime = topics.reduce((sum, t) => sum + t.total_time, 0);

  // 🧠 Estimate total days needed
  const requiredDays = Math.ceil(totalTime / dailyLimit);

  // 🧠 Available days
  const today = new Date();
  const deadline = new Date(profile.deadline);
  const totalDays = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
  const availableDays = Math.ceil(totalDays * (profile.days_per_week / 7));

  let filteredTopics = [...topics];

  // 🚨 1. OVERLOAD HANDLING
  if (requiredDays > availableDays) {
    console.log("⚠️ Overload detected → dropping low priority topics");

    // sort by priority ASC (low first)
    filteredTopics.sort((a, b) => a.priority - b.priority);

    while (
      Math.ceil(
        filteredTopics.reduce((sum, t) => sum + t.total_time, 0) / dailyLimit
      ) > availableDays
    ) {
      filteredTopics.shift(); // remove lowest priority
    }
  }

  // 🔥 restore priority order
  filteredTopics.sort((a, b) => b.priority - a.priority);

  // 🧱 2. DISTRIBUTION
  let dayOffset = 0;
  let currentTime = 0;
  let planItems = [];

  for (let t of filteredTopics) {
    if (currentTime + t.total_time > dailyLimit) {
      dayOffset++;
      currentTime = 0;
    }

    planItems.push({
      topic_id: t.id,
      day_offset: dayOffset,
      is_revision: false,
    });

    currentTime += t.total_time;
  }

  // 🔁 3. ADD REVISION (VERY IMPORTANT USP)
  let revisionItems = [];

  for (let item of planItems) {
    // add revision after 2 days
    revisionItems.push({
      topic_id: item.topic_id,
      day_offset: item.day_offset + 2,
      is_revision: true,
    });
  }

  // 🔥 merge
  const finalPlan = [...planItems, ...revisionItems];

  return finalPlan;
};