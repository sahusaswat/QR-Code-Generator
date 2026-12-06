const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true, index: true },
    visits: { type: Number, default: 1 },
    firstSeen: { type: Date, default: Date.now },
    lastSeen: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

visitSchema.statics.track = function (visitorId) {
  const Visit = this;
  return Visit.findOneAndUpdate(
    { visitorId },
    { $inc: { visits: 1 }, $set: { lastSeen: new Date() }, $setOnInsert: { firstSeen: new Date() } },
    { upsert: true, new: true }
  );
};

module.exports = mongoose.model('Visit', visitSchema);
