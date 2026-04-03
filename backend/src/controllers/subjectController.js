const pool = require("../config/db.js");

export const createSubject = async (req, res) => {
  const { name } = req.body;

  const result = await pool.query(
    `INSERT INTO subjects (name) VALUES ($1) RETURNING *`,
    [name]
  );

  res.json(result.rows[0]);
};

export const getSubjects = async (req, res) => {
  const result = await pool.query(`SELECT * FROM subjects`);
  res.json(result.rows);
};