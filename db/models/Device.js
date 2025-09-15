const mongoose = require("mongoose");

const DeviceSchema = new mongoose.Schema({
  name: String,
  name_manufacturer: String,
  implanted: String,
  type: String,
  action_summary: String,
  risk_class: String,
  classification: String,
  status: String,
  determined_cause: String,
  final_recall_level: Number
});

module.exports = mongoose.model("Device", DeviceSchema);