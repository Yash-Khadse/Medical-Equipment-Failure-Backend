const fs = require("fs");
const csv = require("csv-parser");
const mongoose = require("mongoose");
const Device = require("../models/Device");
require("dotenv").config();

mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

fs.createReadStream("d:/WorkSpace/Cognizant-hackathon/backend/model/processed_and_combined.csv")
  .pipe(csv())
  .on("data", async (row) => {
    try {
      await Device.create(row);
    } catch (err) {
      console.error("Error inserting row:", err);
    }
  })
  .on("end", () => {
    console.log("CSV imported to MongoDB");
    mongoose.disconnect();
  });