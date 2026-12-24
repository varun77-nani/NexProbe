import { Collection } from '../models/Collection.js';

export const createCollectionHandler = async (req, res) => {
  try {
    const { name, description } = req.body;
    const userId = req.user._id;

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const collection = await Collection.create({
      userId,
      name,
      description: description || '',
    });

    res.status(201).json(collection);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create collection' });
  }
};

export const listCollectionsHandler = async (req, res) => {
  try {
    const userId = req.user._id;
    const collections = await Collection.find({ userId }).sort({ createdAt: -1 });
    res.json(collections);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

export const getCollectionHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const collection = await Collection.findOne({ _id: id, userId });
    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    res.json(collection);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
};

export const updateCollectionHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const { name, description } = req.body;

    const collection = await Collection.findOne({ _id: id, userId });
    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    if (name) collection.name = name;
    if (description !== undefined) collection.description = description;

    await collection.save();
    res.json(collection);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update collection' });
  }
};

export const deleteCollectionHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const collection = await Collection.findOneAndDelete({ _id: id, userId });
    if (!collection) {
      return res.status(404).json({ error: 'Collection not found' });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete collection' });
  }
};

export const clearHistoryHandler = async (req, res) => {
  try {
    const userId = req.user._id;
    const { RequestHistory } = await import('../models/RequestHistory.js');
    
    await RequestHistory.deleteMany({ userId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear history' });
  }
};
