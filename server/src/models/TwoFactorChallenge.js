import mongoose from 'mongoose';

const challengeSchema = new mongoose.Schema({
  hash: { type: String, required: true, unique: true },
  expires: { type: Date, required: true, expires: 0 },
});

export const TwoFactorChallenge = mongoose.model('TwoFactorChallenge', challengeSchema);
