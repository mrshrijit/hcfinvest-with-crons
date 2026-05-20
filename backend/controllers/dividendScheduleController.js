import DividendSchedule from '../models/DividendSchedule.js';

export const createDividendSchedule = async (req, res) => {
  try {
    const { symbol, dividendPerShare, exDate } = req.body;
    
    if (!symbol || !dividendPerShare || !exDate) {
      return res.status(400).json({ message: 'Symbol, dividendPerShare, and exDate are required.' });
    }

    const schedule = new DividendSchedule({
      symbol,
      dividendPerShare,
      exDate
    });

    await schedule.save();

    res.status(201).json(schedule);
  } catch (error) {
    console.error('[DividendSchedule] Create Error:', error.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getDividendSchedules = async (req, res) => {
  try {
    const schedules = await DividendSchedule.find().sort({ exDate: 1 });
    res.status(200).json(schedules);
  } catch (error) {
    console.error('[DividendSchedule] Get Error:', error.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteDividendSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const schedule = await DividendSchedule.findByIdAndDelete(id);

    if (!schedule) {
      return res.status(404).json({ message: 'Dividend schedule not found.' });
    }

    res.status(200).json({ message: 'Dividend schedule deleted successfully.' });
  } catch (error) {
    console.error('[DividendSchedule] Delete Error:', error.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};
