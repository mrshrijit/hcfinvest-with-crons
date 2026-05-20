import express from 'express';
import {
  createDividendSchedule,
  getDividendSchedules,
  deleteDividendSchedule
} from '../controllers/dividendScheduleController.js';

const router = express.Router();

// Base route: /api/admin/dividend-schedule
router.post('/', createDividendSchedule);
router.get('/', getDividendSchedules);
router.delete('/:id', deleteDividendSchedule);

export default router;
