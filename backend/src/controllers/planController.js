const pool = require("../config/db.js");
const { generatePlanLogic } = require("../services/planService.js");
const getDayLabel = (dateStr) => {
            const today = new Date();
            const date = new Date(dateStr);

            const diff = Math.floor(
                (date - today) / (1000 * 60 * 60 * 24)
            );

            if (diff === 0) return "Today";
            if (diff === 1) return "Tomorrow";

            return date.toLocaleDateString("en-US", { weekday: "long" });
    };
 const getPlan = async (req, res) => {
  const userId = req.user.id;

  try {
    // 🔥 1. GET ALL PLAN ITEMS WITH JOINS
    const result = await pool.query(
      `SELECT 
         spi.id,
         spi.scheduled_date,
         spi.status,
         spi.is_revision,
         t.name AS topic_name,
         t.id AS topic_id,
         r.title AS resource_title,
         r.type AS resource_type,
         r.est_time
       FROM study_plan_items spi
       JOIN study_plans sp ON spi.plan_id = sp.id
       JOIN topics t ON spi.topic_id = t.id
       LEFT JOIN resources r ON r.topic_id = t.id
       WHERE sp.user_id = $1
       ORDER BY spi.scheduled_date ASC`,
      [userId]
    );

    const rows = result.rows;

    // 🔥 2. GROUP BY DATE
    const grouped = {};

    for (let row of rows) {
      const date = row.scheduled_date.toISOString().split("T")[0];
      if (!grouped[date]) {
        grouped[date] = {
          date,
          day: getDayLabel(date),
          total_time: 0,
          topics: {},
        };
      }

      // topic key (avoid duplicates due to join)
      const topicKey = row.id;

      if (!grouped[date].topics[topicKey]) {
        grouped[date].topics[topicKey] = {
          id: row.id,
          name: row.topic_name,
          status: row.status,
          time_estimate: "0 min",
          resources: [],
        };
      }

      // add resource
      if (row.resource_title) {
        grouped[date].topics[topicKey].resources.push({
          title: row.resource_title,
          type: row.resource_type,
          duration: `${row.est_time} min`,
        });

        grouped[date].topics[topicKey].time_estimate =
          `${(parseInt(grouped[date].topics[topicKey].time_estimate) || 0) + row.est_time} min`;

        grouped[date].total_time += row.est_time;
      }
    }

    // 🔥 3. CONVERT OBJECT → ARRAY
    const final = Object.values(grouped).map((day) => ({
      ...day,
      topics: Object.values(day.topics),
      total_time: `${day.total_time} min`,
    }));

    res.json(final);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching plan" });
  }
};
const updatePlanItem = async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { status, rating } = req.body;

  try {
    // 🔐 1. SECURITY CHECK (VERY IMPORTANT)
    const check = await pool.query(
      `SELECT spi.* FROM study_plan_items spi
       JOIN study_plans sp ON spi.plan_id = sp.id
       WHERE spi.id=$1 AND sp.user_id=$2`,
      [id, userId]
    );

    if (!check.rows.length) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // 🔥 2. UPDATE STATUS + RATING
    await pool.query(
      `UPDATE study_plan_items
       SET status=$1, user_rating=$2
       WHERE id=$3`,
      [status, rating || null, id]
    );

    // 🔥 3. LOW RATING → ADD REVISION (USP 🔥)
    if (rating && rating <= 2) {
      const item = check.rows[0];

      let revisionDate = new Date(item.scheduled_date);
      revisionDate.setDate(revisionDate.getDate() + 2);

      const formattedDate = revisionDate.toISOString().split("T")[0];

      // ⚠️ prevent duplicate revision
      const exists = await pool.query(
        `SELECT * FROM study_plan_items
         WHERE topic_id=$1 AND plan_id=$2 AND is_revision=true`,
        [item.topic_id]
      );

      if (exists.rows.length === 0) {
        await pool.query(
          `INSERT INTO study_plan_items
           (plan_id, topic_id, scheduled_date, is_revision)
           VALUES ($1,$2,$3,true)`,
          [item.plan_id, item.topic_id, formattedDate]
        );
      }
    }

    res.json({ message: "Updated successfully" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error updating plan item" });
  }
};
 const generatePlan = async (req, res) => {
  const userId = req.user.id;

  // 👇 GET DATA FROM FORM
  const { subject_id, current_level, daily_time, days_per_week } = req.body;

  try {
    // 🔥 STEP 1: UPDATE PROFILE (ADD THIS HERE)
    await pool.query(
      `UPDATE profiles
       SET current_level=$1,
           daily_time=$2,
           days_per_week=$3
       WHERE id=$4`,
      [current_level, daily_time, days_per_week, userId]
    );

    // 🔥 STEP 2: FETCH UPDATED PROFILE
    const profileRes = await pool.query(
      `SELECT * FROM profiles WHERE id=$1`,
      [userId]
    );

    const profile = profileRes.rows[0];

    // 🔥 STEP 3: FETCH TOPICS
    const topicsRes = await pool.query(
      `SELECT * FROM topics
       WHERE subject_id=$1
       ORDER BY priority DESC`,
      [subject_id]
    );

    let topics = topicsRes.rows;

    // 🔥 STEP 4: ATTACH RESOURCE TIME
    for (let t of topics) {
      const r = await pool.query(
        `SELECT * FROM resources WHERE topic_id=$1`,
        [t.id]
      );

      t.total_time = r.rows.reduce((sum, x) => sum + x.est_time, 0);
    }
    await pool.query(
  `DELETE FROM study_plans WHERE user_id=$1`,
  [userId]
);
    // 🔥 STEP 5: CREATE PLAN
    const planRes = await pool.query(
      `INSERT INTO study_plans (user_id)
       VALUES ($1) RETURNING *`,
      [userId]
    );

    const planId = planRes.rows[0].id;

    // 🔥 STEP 6: SIMPLE DISTRIBUTION
    // 🔥 STEP 6: USE SERVICE
const planItems = generatePlanLogic(topics, profile);

let today = new Date();

for (let item of planItems) {
  let date = new Date();
date.setDate(today.getDate() + item.day_offset);

const formattedDate = date.toISOString().split("T")[0];  
  date.setDate(today.getDate() + item.day_offset);

  await pool.query(
    `INSERT INTO study_plan_items
     (plan_id, topic_id, scheduled_date,is_revision)
     VALUES ($1,$2,$3,$4)`,
    [planId, item.topic_id, formattedDate,item.is_revision]
  );
}

    res.json({ message: "Plan generated", planId });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

module.exports = {
  getPlan,
  generatePlan,
  updatePlanItem
};