const mongoose = require("mongoose");

const PredictionSchema = new mongoose.Schema({
  device_name: String,
  manufacturer_name: String,
  implanted: String,
  action_type: String,
  predictedLevel: Number,
  reason: String,
  failureDetails: String,
  timestamp: Date
});

module.exports = mongoose.model("Prediction", PredictionSchema);