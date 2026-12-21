import mongoose from 'mongoose';
import { Collection } from '../models/Collection.js';
import { RequestHistory } from '../models/RequestHistory.js';

const successCondition = { $and: [{ $gte: ['$statusCode', 200] }, { $lt: ['$statusCode', 400] }] };
const dayFormat = '%Y-%m-%d';

function daysEndingAt(date) {
  const end = new Date(date);
  end.setUTCHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(end);
    day.setUTCDate(day.getUTCDate() - (6 - index));
    return day.toISOString().slice(0, 10);
  });
}

export const dashboardStore = {
  getHistorySummary(userId, since) {
    return RequestHistory.aggregate([
      { $match: { userId } },
      { $facet: {
        totals: [{ $group: {
          _id: null,
          total: { $sum: 1 },
          successful: { $sum: { $cond: [successCondition, 1, 0] } },
          failed: { $sum: { $cond: [successCondition, 0, 1] } },
        } }],
        activity: [
          { $match: { timestamp: { $gte: since } } },
          { $group: {
            _id: { $dateToString: { format: dayFormat, date: '$timestamp', timezone: 'UTC' } },
            total: { $sum: 1 },
            successful: { $sum: { $cond: [successCondition, 1, 0] } },
            failed: { $sum: { $cond: [successCondition, 0, 1] } },
          } },
        ],
      } },
    ]).exec();
  },
  getRecentHistory(userId, limit) {
    return RequestHistory.find({ userId }).sort({ timestamp: -1, _id: -1 }).limit(limit)
      .select('method url statusCode responseTime timestamp').lean().exec();
  },
  getCollectionCount(userId) {
    return Collection.countDocuments({ userId }).exec();
  },
  getRecentCollections(userId, limit) {
    return Collection.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(limit)
      .select('name description createdAt').lean().exec();
  },
};

export function createDashboardService(store = dashboardStore) {
  return async (userId, now = new Date()) => {
    const days = daysEndingAt(now);
    const since = new Date(`${days[0]}T00:00:00.000Z`);
    const [summary, recentHistory, collectionCount, recentCollections] = await Promise.all([
      store.getHistorySummary(userId, since),
      store.getRecentHistory(userId, 5),
      store.getCollectionCount(userId),
      store.getRecentCollections(userId, 5),
    ]);
    const result = summary[0] || {};
    const totals = result.totals?.[0] || { total: 0, successful: 0, failed: 0 };
    const activity = new Map((result.activity || []).map((item) => [item._id, item]));

    return {
      metrics: { total: totals.total, successful: totals.successful, failed: totals.failed, collections: collectionCount },
      activity: days.map((date) => {
        const item = activity.get(date);
        return { date, total: item?.total || 0, successful: item?.successful || 0, failed: item?.failed || 0 };
      }),
      recentHistory: recentHistory.map((item) => ({
        id: String(item._id || item.id), method: item.method, url: item.url, statusCode: item.statusCode ?? null,
        responseTime: item.responseTime ?? null, timestamp: item.timestamp,
      })),
      collections: recentCollections.map((item) => ({
        id: String(item._id || item.id), name: item.name, description: item.description || '', createdAt: item.createdAt,
      })),
    };
  };
}

export function dashboardUserId(id) {
  return new mongoose.Types.ObjectId(id);
}
