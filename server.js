const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const ExcelJS = require('exceljs');
require('dotenv').config();

const User = require('./models/User');
const Item = require('./models/Item');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB connection
mongoose.connect('mongodb://localhost:27017/plm-system', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error(err));

// Auth Middleware
function auth(roleList) {
  return (req, res, next) => {
    const token = req.headers.authorization && req.headers.authorization.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No token provided' });
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secretkey');
      req.user = decoded;
      if (roleList && roleList.length && !roleList.includes(req.user.role)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      next();
    } catch (err) {
      res.status(401).json({ message: 'Invalid token' });
    }
  };
}

// Multer setup
const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '_'));
  }
});
const upload = multer({ storage });

// ======= AUTH ROUTES =======
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password || !role) return res.status(400).json({ message: 'All fields required' });
    const existing = await User.findOne({ username: username.toLowerCase() });
    if (existing) return res.status(400).json({ message: 'Username already exists' });
    const hash = await bcrypt.hash(password, 10);
    const user = new User({ username, passwordHash: hash, role });
    await user.save();
    res.json({ message: 'Signup successful' });
  } catch (err) {
    res.status(500).json({ message: 'Error during signup', error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) return res.status(400).json({ message: 'Invalid username or password' });
    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(400).json({ message: 'Invalid username or password' });
    const token = jwt.sign(
      { id: user._id, role: user.role, username: user.username },
      process.env.JWT_SECRET || 'secretkey',
      { expiresIn: '8h' }
    );
    res.json({ token, role: user.role, username: user.username });
  } catch (err) {
    res.status(500).json({ message: 'Error during login', error: err.message });
  }
});

// ====== ITEM ROUTES ======
app.get('/api/items', auth(), async (req, res) => {
  const items = await Item.find().sort({ createdAt: -1 });
  res.json({ items });
});

app.post('/api/items', auth(), upload.single('designFile'), async (req, res) => {
  try {
    const newItem = new Item({
      partNumber: req.body.partNumber,
      itemCode: req.body.itemCode,
      description: req.body.description,
      revisionNotes: req.body.revisionNotes || '',
      designFileName: req.file ? req.file.filename : '',
      designFileOriginalName: req.file ? req.file.originalname : '',
      uploadedBy: req.user.id
    });
    await newItem.save();
    res.json({ message: 'Item created successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error creating item' });
  }
});

// ✅ Updated Edit Route: Handles file upload & removal
app.put('/api/items/:id', auth(), upload.single('designFile'), async (req, res) => {
  try {
    const updateData = {
      partNumber: req.body.partNumber,
      itemCode: req.body.itemCode,
      description: req.body.description,
      revisionNotes: req.body.revisionNotes
    };

    // If new file is uploaded
    if (req.file) {
      updateData.designFileName = req.file.filename;
      updateData.designFileOriginalName = req.file.originalname;
    }

    // If file removal is requested
    if (req.body.removeDesignFile === 'true') {
      updateData.designFileName = '';
      updateData.designFileOriginalName = '';
    }

    await Item.findByIdAndUpdate(req.params.id, updateData);
    res.json({ message: 'Item updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error updating item', error: err.message });
  }
});

app.delete('/api/items/:id', auth(), async (req, res) => {
  try {
    await Item.findByIdAndDelete(req.params.id);
    res.json({ message: 'Item deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting item' });
  }
});

// Approve (Manager & DGM)
app.put('/api/items/:id/approve', auth(['manager','dgm']), async (req, res) => {
  await Item.findByIdAndUpdate(req.params.id, { status: 'approved' });
  res.json({ message: 'Item approved' });
});

// Reject (Manager & DGM)
app.put('/api/items/:id/reject', auth(['manager','dgm']), async (req, res) => {
  await Item.findByIdAndUpdate(req.params.id, { status: 'rejected' });
  res.json({ message: 'Item rejected' });
});

// Release (DGM only)
app.put('/api/items/:id/release', auth(['dgm']), async (req, res) => {
  await Item.findByIdAndUpdate(req.params.id, { status: 'released' });
  res.json({ message: 'Item released' });
});

// Export to Excel
app.get('/api/items/export', auth(), async (req, res) => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Items');
  worksheet.columns = [
    { header: 'Item Code', key: 'itemCode' },
    { header: 'Part Number', key: 'partNumber' },
    { header: 'Description', key: 'description' },
    { header: 'Status', key: 'status' },
    { header: 'Revision Notes', key: 'revisionNotes' }
  ];
  const items = await Item.find();
  items.forEach(item => worksheet.addRow(item));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="items.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
