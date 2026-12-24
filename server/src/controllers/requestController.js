import { SavedRequest } from '../models/SavedRequest.js';
import { Collection } from '../models/Collection.js';
import { RequestHistory } from '../models/RequestHistory.js';
import { executeRequest } from '../services/requestExecutor.js';

export const executeRequestHandler = async (req, res) => {
  try {
    const { method, url, headers = {}, body = null, params = {} } = req.body;
    const userId = req.user._id;
    
    if (!method || !url) {
      return res.status(400).json({ error: 'Method and URL are required' });
    }
    
    const startTime = Date.now();
    
    try {
      const result = await executeRequest(method, url, headers, body, 30000);
      const responseTime = Date.now() - startTime;
      
      await RequestHistory.create({
        userId,
        method: method.toUpperCase(),
        url,
        statusCode: result.status,
        responseTime,
        timestamp: new Date(),
      });
      
      res.json({
        status: result.status,
        headers: result.headers,
        body: result.body,
        time: result.time,
        size: result.size,
      });
    } catch (err) {
      const responseTime = Date.now() - startTime;
      
      await RequestHistory.create({
        userId,
        method: method.toUpperCase(),
        url,
        statusCode: null,
        responseTime,
        timestamp: new Date(),
      });
      
      res.status(400).json({ error: err.message });
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

export const saveRequestHandler = async (req, res) => {
  try {
    const { name, method, url, params, headers, body, bodyType, authentication, collectionId, folderId } = req.body;
    const userId = req.user._id;
    
    if (!name || !method || !url) {
      return res.status(400).json({ error: 'Name, method, and URL are required' });
    }
    
    if (collectionId) {
      const collection = await Collection.findOne({ _id: collectionId, userId });
      if (!collection) {
        return res.status(403).json({ error: 'Collection not found' });
      }
    }
    
    const savedRequest = await SavedRequest.create({
      userId,
      collectionId: collectionId || null,
      folderId: folderId || null,
      name,
      method: method.toUpperCase(),
      url,
      params: params || {},
      headers: headers || {},
      body: body || '',
      bodyType: bodyType || 'json',
      authentication: authentication || { type: 'none' },
    });
    
    res.status(201).json(savedRequest);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save request' });
  }
};

export const getSavedRequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    
    const request = await SavedRequest.findOne({ _id: id, userId });
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

export const updateSavedRequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const { name, method, url, params, headers, body, bodyType, authentication } = req.body;
    
    const request = await SavedRequest.findOne({ _id: id, userId });
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    if (name) request.name = name;
    if (method) request.method = method.toUpperCase();
    if (url) request.url = url;
    if (params) request.params = params;
    if (headers) request.headers = headers;
    if (body !== undefined) request.body = body;
    if (bodyType) request.bodyType = bodyType;
    if (authentication) request.authentication = authentication;
    
    await request.save();
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update request' });
  }
};

export const deleteSavedRequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    
    const request = await SavedRequest.findOneAndDelete({ _id: id, userId });
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete request' });
  }
};

export const listSavedRequestsHandler = async (req, res) => {
  try {
    const userId = req.user._id;
    const { collectionId } = req.query;
    
    const query = { userId };
    if (collectionId) query.collectionId = collectionId;
    
    const requests = await SavedRequest.find(query).sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

export const getRequestHistoryHandler = async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 50 } = req.query;
    
    const history = await RequestHistory.find({ userId })
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));
    
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};
