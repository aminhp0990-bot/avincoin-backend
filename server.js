const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL;
console.log('Connecting to MongoDB...');
console.log('MONGO_URL exists:', !!MONGO_URL);

mongoose.connect(MONGO_URL)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log('MongoDB Error:', err));

const User = mongoose.model('User', {
  telegramId: { type: String, unique: true },
  username: String,
  coins: { type: Number, default: 0 },
  energy: { type: Number, default: 500 },
  lastSeen: { type: Date, default: Date.now },
  friends: [String],
  miningLevel: { type: Number, default: 1 }
});

app.post('/api/user', async (req, res) => {
  try {
    const { telegramId, username } = req.body;
    let user = await User.findOne({ telegramId });
    if (!user) {
      user = await User.create({ telegramId, username });
    }
    const now = new Date();
    const secondsAway = (now - user.lastSeen) / 1000;
    const earned = Math.floor(secondsAway * 0.05 * user.miningLevel);
    if (earned > 0) user.coins += Math.min(earned, 10000);
    user.lastSeen = now;
    await user.save();
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tap', async (req, res) => {
  try {
    const { telegramId, amount } = req.body;
    const user = await User.findOne({ telegramId });
    if (!user) return res.status(404).json({ error: 'Not found' });
    user.coins += amount;
    user.lastSeen = new Date();
    await user.save();
    res.json({ coins: user.coins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  try {
    const users = await User.find().sort({ coins: -1 }).limit(20).select('username coins');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/refer', async (req, res) => {
  try {
    const { referrerId, newUserId } = req.body;
    const referrer = await User.findOne({ telegramId: referrerId });
    if (!referrer) return res.status(404).json({ error: 'Not found' });
    if (!referrer.friends.includes(newUserId)) {
      referrer.friends.push(newUserId);
      referrer.coins += 500;
      await referrer.save();
    }
    res.json({ coins: referrer.coins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/upgrade', async (req, res) => {
  try {
    const { telegramId, cost } = req.body;
    const user = await User.findOne({ telegramId });
    if (!user) return res.status(404).json({ error: 'Not found' });
    if (user.coins < cost) return res.status(400).json({ error: 'Not enough coins' });
    user.coins -= cost;
    user.miningLevel += 1;
    await user.save();
    res.json({ coins: user.coins, miningLevel: user.miningLevel });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server running on port', PORT));
