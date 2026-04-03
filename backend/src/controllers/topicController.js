const pool = require("../config/db.js");

export const createTopic = async (req, res) => {
  const { subject_id, name, difficulty, priority } = req.body;

  const result = await pool.query(
    `INSERT INTO topics (subject_id,name,difficulty,priority)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [subject_id, name, difficulty, priority]
  );

  res.json(result.rows[0]);
};

export const getTopics = async (req, res) => {
  const { subject_id } = req.query;

  const result = await pool.query(
    `SELECT * FROM topics WHERE subject_id=$1`,
    [subject_id]
  );

  res.json(result.rows);
};