const pool = require("../config/db.js");

export const createResource = async (req, res) => {
  const { topic_id, title, url, type, difficulty, est_time } = req.body;

  const result = await pool.query(
    `INSERT INTO resources
     (topic_id,title,url,type,difficulty,est_time)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [topic_id, title, url, type, difficulty, est_time]
  );

  res.json(result.rows[0]);
};

export const getResources = async (req, res) => {
  const { topic_id } = req.query;

  const result = await pool.query(
    `SELECT * FROM resources WHERE topic_id=$1`,
    [topic_id]
  );

  res.json(result.rows);
};