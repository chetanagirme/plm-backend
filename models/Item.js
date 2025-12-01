const mongoose = require('mongoose');

const ItemSchema = new mongoose.Schema({
  partNumber: { type: String, required: true },
  itemCode: { type: String, required: true },
  description: { type: String, required: true },
  revisionNotes: { type: String, default: '' },
  designFileName: { type: String },
  designFileOriginalName: { type: String },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending','approved','rejected','released'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Item', ItemSchema);
