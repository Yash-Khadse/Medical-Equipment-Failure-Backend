const express = require("express");
const { PythonShell } = require("python-shell");
const cors = require("cors");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config();

const Device = require("./db/models/Device");
const Prediction = require("./db/models/Prediction");

const app = express();
const port = 5000;

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

const corsOptions = {
  origin: "https://medical-equipment-failure-frontend.vercel.app",
};
// Middleware
app.use(cors(corsOptions));
app.use(express.json());

// API Endpoint for Prediction
app.post("/predict", async (req, res) => {
  const { device_name, manufacturer_name, implanted, action_type } = req.body;

  if (!device_name || !manufacturer_name || !implanted || !action_type) {
    return res.status(400).json({ error: "Missing required input fields." });
  }

  // Check for historical match in MongoDB
  const historical = await Device.findOne({
    name: device_name,
    name_manufacturer: manufacturer_name,
    implanted,
    type: action_type,
  });

  let reason = "";
  let predictedLevel = null;
  let failureDetails = "";

  if (historical) {
    predictedLevel = historical.final_recall_level;
    reason = `Historical match found for Device: '${device_name}' and Manufacturer: '${manufacturer_name}'.`;
    failureDetails = [
      historical.action_summary,
      historical.risk_class,
      historical.classification,
      historical.status,
      historical.determined_cause,
    ]
      .filter(Boolean)
      .join("; ");
  } else {
    // Call Python ML script for prediction
    const pythonExecutablePath =
      "D:\\WorkSpace\\Cognizant-hackathon\\backend\\venv\\Scripts\\python.exe";
    const options = {
      mode: "json",
      pythonPath: pythonExecutablePath,
      pythonOptions: ["-u"],
      scriptPath: path.join(__dirname, "model"),
      args: [JSON.stringify(req.body)],
    };

    try {
      const results = await PythonShell.run("predict.py", options);
      if (results && results.length > 0) {
        predictedLevel = results[0].Predicted_Final_Recall_Level;
        reason = results[0].Reason;
        failureDetails = results[0].Failure_Details || "";
      } else {
        return res
          .status(500)
          .json({ error: "Prediction script returned no result." });
      }
    } catch (err) {
      console.error("PythonShell Error:", err);
      return res.status(500).json({
        error: "An error occurred during prediction.",
        details: err.message,
      });
    }
  }

  // Save prediction to MongoDB
  await Prediction.create({
    device_name,
    manufacturer_name,
    implanted,
    action_type,
    predictedLevel,
    reason,
    failureDetails,
    timestamp: new Date(),
  });

  res.json({
    Predicted_Final_Recall_Level: predictedLevel,
    Reason: reason,
    Action_Type: action_type,
    Failure_Details: failureDetails,
  });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
