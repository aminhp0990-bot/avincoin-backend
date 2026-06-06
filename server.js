const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// اتصال به دیتابیس
mongoose.connect(process.env.MONGO_URL);

// مدل کاربر
const User = mongoose.model('User', {
  telegramId: { type: String, unique: true },
  username: String,
  coins: { type: Number, default: 0 },
  energy: { type: Number, default: 500 },
  lastSeen: { type: Date, default: Date.now },
  friends: [String],
  miningLevel: { type: Number, default: 1 }
});

// گرفتن یا ساختن کاربر
app.post('/api/user', async (req, res) => {
  const { telegramId, username } = req.body;
  
  let user = await User.findOne({ telegramId });
  
  if (!user) {
    user = await User.create({ telegramId, username });
  }
  
  // محاسبه سکه‌های مایننگ از آخرین بازدید
  const now = new Date();
  const secondsAway = (now - user.lastSeen) / 1000;
  const miningRate = 0.05 * user.miningLevel;
  const earned = Math.floor(secondsAway * miningRate);
  
  if (earned > 0) {
    user.coins += Math.min(earned, 10000); // حداکثر ۱۰۰۰۰ سکه آفلاین
  }
  
  user.lastSeen = now;
  await user.save();
  
  res.json(user);
});

// ذخیره سکه بعد از ضربه
app.post('/api/tap', async (req, res) => {
  const { telegramId, amount } = req.body;
  
  const user = await User.findOne({ telegramId });
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  user.coins += amount;
  user.lastSeen = new Date();
  await user.save();
  
  res.json({ coins: user.coins });
});

// ذخیره انرژی
app.post('/api/energy', async (req, res) => {
  const { telegramId, energy } = req.body;
  
  const user = await User.findOne({ telegramId });
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  user.energy = energy;
  await user.save();
  
  res.json({ energy: user.energy });
});

// لیدربورد
app.get('/api/leaderboard', async (req, res) => {
  const users = await User.find()
    .sort({ coins: -1 })
    .limit(20)
    .select('username coins');
  res.json(users);
});

// ارجاع دوست
app.post('/api/refer', async (req, res) => {
  const { referrerId, newUserId } = req.body;
  
  const referrer = await User.findOne({ telegramId: referrerId });
  if (!referrer) return res.status(404).json({ error: 'Not found' });
  
  if (!referrer.friends.includes(newUserId)) {
    referrer.friends.push(newUserId);
    referrer.coins += 500; // جایزه ارجاع
    await referrer.save();
  }
  
  res.json({ coins: referrer.coins });
});

// خرید ارتقاء مایننگ
app.post('/api/upgrade', async (req, res) => {
  const { telegramId, cost } = req.body;
  
  const user = await User.findOne({ telegramId });
  if (!user) return res.status(404).json({ error: 'Not found' });
  if (user.coins < cost) return res.status(400).json({ error: 'Not enough coins' });
  
  user.coins -= cost;
  user.miningLevel += 1;
  await user.save();
  
  res.json({ coins: user.coins, miningLevel: user.miningLevel });
});

app.listen(3000, () => console.log('Server running on port 3000'));