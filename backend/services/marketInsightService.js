import axios from 'axios';
import MarketEvent from '../models/MarketEvent.js';
import MarketNews from '../models/MarketNews.js';
import MarketAlert from '../models/MarketAlert.js';
import redisClient from './redisClient.js';



const FOREX_FACTORY_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const FMP_API_URL = 'https://financialmodelingprep.com/api/v3/economic_calendar';
const NEWS_API_URL = 'https://newsapi.org/v2/everything';
const CACHE_KEY = 'unified_market_feed';
const CACHE_TTL = 300; // 5 minutes

class MarketInsightService {
  /**
   * Fetch Economic Calendar from FMP (Better for Actuals)
   */
  async fetchFmpEconomicCalendar() {
    const apiKey = process.env.FMP_API_KEY;
    if (!apiKey || apiKey === 'your_fmp_api_key_here') {
      console.warn('[MarketInsight] FMP API key missing. Skipping FMP fetch.');
      return [];
    }

    try {
      console.log('[MarketInsight] Fetching FMP economic calendar...');
      // Fetch for a 2-week window (last week to next week) to get actuals for recent events
      const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const to = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      const response = await axios.get(FMP_API_URL, {
        params: { from, to, apikey: apiKey },
        timeout: 10000
      });

      const data = response.data;
      if (!Array.isArray(data)) return [];

      const events = await Promise.all(data.map(async (event) => {
        try {
          return await MarketEvent.findOneAndUpdate(
            { 
              title: event.event, 
              currency: event.country, 
              time: new Date(event.date) 
            },
            {
              title: event.event,
              currency: event.country,
              impact: event.impact || 'Medium',
              time: new Date(event.date),
              forecast: event.estimate || event.forecast,
              previous: event.previous,
              actual: event.actual
            },
            { upsert: true, new: true }
          );
        } catch (err) {
          return null;
        }
      }));

      return events.filter(e => e !== null);
    } catch (error) {
      console.error('[MarketInsight] FMP fetch failed:', error.message);
      return [];
    }
  }

  /**
   * Fetch Economic Calendar from Forex Factory (Good for schedule)
   */
  async fetchEconomicCalendar() {
    try {
      console.log('[MarketInsight] Fetching Forex Factory calendar...');
      const response = await axios.get(FOREX_FACTORY_URL, { timeout: 10000 });
      const data = response.data;

      const events = await Promise.all(data.map(async (event) => {
        try {
          const eventDate = new Date(event.date);
          
          return await MarketEvent.findOneAndUpdate(
            { 
              title: event.title, 
              currency: event.country, 
              time: eventDate 
            },
            {
              title: event.title,
              currency: event.country,
              impact: event.impact,
              time: eventDate,
              forecast: event.forecast,
              previous: event.previous,
              actual: event.actual
            },
            { upsert: true, new: true }
          );
        } catch (err) {
          return null;
        }
      }));

      return events.filter(e => e !== null);
    } catch (error) {
      console.error('[MarketInsight] Forex Factory fetch failed:', error.message);
      return [];
    }
  }

  /**
   * Fetch Market News from NewsAPI
   */
  async fetchMarketNews() {
    const apiKey = process.env.NEWS_API_KEY;
    if (!apiKey || apiKey === 'your_news_api_key_here') {
      console.warn('[MarketInsight] NewsAPI key missing. Skipping news fetch.');
      return [];
    }

    try {
      console.log('[MarketInsight] Fetching market news...');
      const query = 'forex OR usd OR inflation OR interest rate OR "central bank"';
      const response = await axios.get(NEWS_API_URL, {
        params: {
          q: query,
          sortBy: 'publishedAt',
          language: 'en',
          pageSize: 20,
          apiKey
        },
        timeout: 10000
      });

      const articles = response.data.articles;
      const savedNews = [];

      for (const article of articles) {
        const sentiment = this.analyzeSentiment(article.title + ' ' + (article.description || ''));
        const relatedCurrencies = this.extractCurrencies(article.title + ' ' + (article.description || ''));

        try {
          const news = await MarketNews.findOneAndUpdate(
            { url: article.url },
            {
              title: article.title,
              source: article.source.name,
              time: new Date(article.publishedAt),
              url: article.url,
              sentiment: sentiment.label,
              sentimentScore: sentiment.score,
              relatedCurrency: relatedCurrencies
            },
            { upsert: true, new: true }
          );
          savedNews.push(news);
        } catch (dbError) {
        }
      }

      return savedNews;
    } catch (error) {
      console.error('[MarketInsight] NewsAPI fetch failed:', error.message);
      return [];
    }
  }

  /**
   * Robust Keyword-based Sentiment Analysis
   */
  analyzeSentiment(text) {
    const lowerText = text.toLowerCase();
    const positiveKeywords = ['stable', 'rise', 'strong', 'growth', 'bullish', 'gain', 'positive', 'higher', 'recovery', 'hawkish', 'hike'];
    const negativeKeywords = ['fall', 'weak', 'plunge', 'bearish', 'loss', 'negative', 'lower', 'recession', 'dovish', 'cut', 'slump', 'drop'];

    let score = 0;
    positiveKeywords.forEach(kw => { if (lowerText.includes(kw)) score++; });
    negativeKeywords.forEach(kw => { if (lowerText.includes(kw)) score--; });

    let label = 'neutral';
    if (score > 0) label = 'positive';
    if (score < 0) label = 'negative';

    return { label, score };
  }

  /**
   * Extract Currencies from text with smarter keyword tagging
   */
  extractCurrencies(text) {
    const lowerText = text.toLowerCase();
    const mappings = [
      { currency: 'USD', keywords: ['usd', 'fed', 'federal reserve', 'treasury', 'nfp', 'wall street', 'usa', 'america', 'powell', 'yellen'] },
      { currency: 'EUR', keywords: ['eur', 'ecb', 'eurozone', 'lagarde', 'germany', 'france', 'brussels'] },
      { currency: 'GBP', keywords: ['gbp', 'boe', 'bank of england', 'uk ', 'london', 'bailey', 'sterling'] },
      { currency: 'JPY', keywords: ['jpy', 'boj', 'bank of japan', 'yen ', 'tokyo', 'ueda'] },
      { currency: 'AUD', keywords: ['aud', 'rba', 'australia', 'sydney'] },
      { currency: 'CAD', keywords: ['cad', 'boc', 'bank of canada', 'canada', 'loonie'] },
      { currency: 'CHF', keywords: ['chf', 'snb', 'swiss'] },
      { currency: 'NZD', keywords: ['nzd', 'rbnz', 'kiwi', 'new zealand'] },
      { currency: 'XAU', keywords: ['xau', 'gold', 'bullion'] },
      { currency: 'BTC', keywords: ['btc', 'bitcoin', 'crypto'] }
    ];

    const found = new Set();
    mappings.forEach(m => {
      if (m.keywords.some(kw => lowerText.includes(kw))) {
        found.add(m.currency);
      }
    });

    return Array.from(found);
  }

  /**
   * Correlate news to events and generate alerts
   */
  async processCorrelationsAndAlerts(events, newsItems) {
    console.log('[MarketInsight] Processing correlations and alerts...');
    
    for (const news of newsItems) {
      if (news.relatedCurrency.length > 0) {
        const startTime = new Date(news.time.getTime() - 2 * 60 * 60 * 1000);
        const endTime = new Date(news.time.getTime() + 2 * 60 * 60 * 1000);

        const relatedEvent = await MarketEvent.findOne({
          currency: { $in: news.relatedCurrency },
          time: { $gte: startTime, $lte: endTime }
        });

        if (relatedEvent) {
          news.linkedEventId = relatedEvent._id;
          news.impactLevel = relatedEvent.impact;
          await news.save();
        }
      }
    }

    // 2. High Impact Event Alerts
    const alertWindow = new Date(Date.now() + 15 * 60 * 1000); // 15 mins ahead
    const upcomingHighImpact = await MarketEvent.find({
      impact: 'High',
      time: { $gte: new Date(Date.now() - 2 * 60 * 1000), $lte: alertWindow }
    });

    for (const event of upcomingHighImpact) {
      const alertMsg = `⚠️ HIGH IMPACT: ${event.currency} ${event.title} in ${Math.round((event.time - Date.now()) / 60000)}m`;
      
      const existingAlert = await MarketAlert.findOne({ 
        relatedId: event._id,
        severity: 'high'
      });

      if (!existingAlert) {
        await MarketAlert.create({
          type: 'event',
          message: alertMsg,
          severity: 'high',
          relatedId: event._id,
          time: new Date()
        });
      }
    }

    // 3. Breaking News Alerts
    for (const news of newsItems) {
      const isBreaking = news.title.toUpperCase().includes('BREAKING') || 
                        news.title.toUpperCase().includes('URGENT') ||
                        news.impactLevel === 'High';

      if (isBreaking) {
        const existingAlert = await MarketAlert.findOne({ relatedId: news._id });
        if (!existingAlert) {
          await MarketAlert.create({
            type: 'news',
            message: `📰 BREAKING: ${news.title}`,
            severity: news.impactLevel === 'High' ? 'high' : 'medium',
            relatedId: news._id,
            time: new Date()
          });
        }
      }
    }
  }

  /**
   * Get Unified Feed (Merged & Sorted)
   */
  async getUnifiedFeed() {
    const cached = await redisClient.get(CACHE_KEY);
    if (cached) return JSON.parse(cached);

    console.log('[MarketInsight] Cache miss. Fetching from DB...');
    
    // Fetch news and events ensuring we have some data
    const [events, news] = await Promise.all([
      MarketEvent.find().sort({ time: -1 }).limit(100),
      MarketNews.find().sort({ time: -1 }).limit(100)
    ]);

    const unified = [
      ...events.map(e => ({ ...e.toObject(), type: 'event' })),
      ...news.map(n => ({ ...n.toObject(), type: 'news' }))
    ].sort((a, b) => new Date(b.time) - new Date(a.time));

    await redisClient.setex(CACHE_KEY, CACHE_TTL, JSON.stringify(unified));
    
    return unified;
  }

  /**
   * Refreshes the global market intelligence feed.
   * If FMP key is present, it uses FMP as the master economic calendar.
   */
  async refreshData() {
    console.log('[MarketInsight] Starting full data refresh...');
    
    // 1. Fetch from FMP (Master source for data accuracy)
    const fmpEvents = await this.fetchFmpEconomicCalendar();
    
    // 2. Fetch from Forex Factory (Secondary/Backup for schedule coverage)
    const ffEvents = await this.fetchEconomicCalendar();

    // 3. Fetch News
    const news = await this.fetchMarketNews();

    // Merge strategy: FMP data is high-quality, FF is backup. 
    // Since both use findOneAndUpdate in the DB, the DB handles the merge.
    const mergedEventsCount = await MarketEvent.countDocuments();
    
    await this.processCorrelationsAndAlerts([...fmpEvents, ...ffEvents], news);
    
    // Clear cache
    await redisClient.del(CACHE_KEY);
    
    console.log(`[MarketInsight] Refresh complete. events: ${mergedEventsCount}, news: ${news.length}`);
    
    return { 
      fmpEventsCount: fmpEvents.length, 
      ffEventsCount: ffEvents.length, 
      newsCount: news.length,
      totalEvents: mergedEventsCount
    };
  }
}

export default new MarketInsightService();
