import express from 'express';
import { createJob, getJobs, deleteJob } from '../controllers/jobController.js';

const router = express.Router();

router.post('/', createJob);
router.get('/', getJobs);
router.delete('/:id', deleteJob);

export default router;
