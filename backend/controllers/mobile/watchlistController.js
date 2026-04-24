import watchlistService from '../../services/watchlistService.js';

class WatchlistController {
  /**
   * GET /api/watchlist
   */
  async getWatchlist(req, res) {
    try {
      const userId = req.user._id;
      const watchlist = await watchlistService.getWatchlist(userId);
      
      res.json({
        success: true,
        watchlist: watchlist.symbols
      });
    } catch (error) {
      console.error('[WatchlistController] Get Error:', error);
      res.status(500).json({ success: false, message: 'Error fetching watchlist' });
    }
  }

  /**
   * POST /api/watchlist/add
   */
  async addSymbol(req, res) {
    try {
      const userId = req.user._id;
      const { symbol } = req.body;

      if (!symbol) {
        return res.status(400).json({ success: false, message: 'Symbol is required' });
      }

      const watchlist = await watchlistService.addSymbol(userId, symbol);
      
      res.json({
        success: true,
        message: 'Symbol added to watchlist',
        watchlist: watchlist.symbols
      });
    } catch (error) {
      console.error('[WatchlistController] Add Error:', error);
      const status = error.message === 'Invalid symbol' || error.message === 'Symbol already in watchlist' ? 400 : 500;
      res.status(status).json({ success: false, message: error.message });
    }
  }

  /**
   * DELETE /api/watchlist/remove
   */
  async removeSymbol(req, res) {
    try {
      const userId = req.user._id;
      const { symbol } = req.body;

      if (!symbol) {
        return res.status(400).json({ success: false, message: 'Symbol is required' });
      }

      const watchlist = await watchlistService.removeSymbol(userId, symbol);
      
      res.json({
        success: true,
        message: 'Symbol removed from watchlist',
        watchlist: watchlist ? watchlist.symbols : []
      });
    } catch (error) {
      console.error('[WatchlistController] Remove Error:', error);
      res.status(500).json({ success: false, message: 'Error removing symbol' });
    }
  }

  /**
   * PATCH /api/watchlist/reorder
   */
  async reorderWatchlist(req, res) {
    try {
      const userId = req.user._id;
      const { symbols } = req.body; // Array of symbol strings in desired order

      if (!Array.isArray(symbols)) {
        return res.status(400).json({ success: false, message: 'Symbols array is required' });
      }

      const watchlist = await watchlistService.reorderWatchlist(userId, symbols);
      
      res.json({
        success: true,
        message: 'Watchlist reordered',
        watchlist: watchlist.symbols
      });
    } catch (error) {
      console.error('[WatchlistController] Reorder Error:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
}

export default new WatchlistController();
