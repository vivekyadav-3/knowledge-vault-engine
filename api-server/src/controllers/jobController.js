import { jobQueue } from "../queue/jobQueue.js";
import { query } from "../db/db.js";

export const createJob = async (req, res) => {
  try {
    const { type, url } = req.body;
    
    // First, create a pending record in Postgres
    const result = await query(
      `INSERT INTO jobs (type, status, created_at) VALUES ($1, $2, NOW()) RETURNING id`,
      [type, 'pending']
    );
    const dbJobId = result.rows[0].id;

    // Then add to Redis Queue with the DB Job ID so the worker can link them
    const job = await jobQueue.add(type, {
      dbId: dbJobId,
      url
    });

    res.status(201).json({ 
      message: 'Job submitted successfully',
      jobId: dbJobId,
      queueJobId: job.id
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create job' });
  }
};

export const getJobs = async (req, res) => {
  try {
    const result = await query(`SELECT * FROM jobs ORDER BY created_at DESC`);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
};

export const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;
    await query(`DELETE FROM jobs WHERE id = $1`, [id]);
    res.json({ message: 'Job deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete job' });
  }
};
