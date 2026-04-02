const mqtt = require("mqtt");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());


// =====================
// CONNECT MONGODB
// =====================
mongoose.connect("mongodb+srv://nkristhopia:keshacantek@galau.wcfisrm.mongodb.net/iot_db?retryWrites=true&w=majority")
.then(() => console.log("MongoDB connected ✅"))
.catch(err => console.log("MongoDB error:", err));


// =====================
// SCHEMA
// =====================
const sensorSchema = new mongoose.Schema({
  suhu: Number,
  kelembaban: Number,
  ldr: Number,
  waktu: Date
});

const Sensor = mongoose.model("Sensor", sensorSchema);


// =====================
// ARRAY SEMENTARA (untuk migrate)
// =====================
let dataSensor = [];


// =====================
// CONNECT MQTT
// =====================
const client = mqtt.connect("mqtt://broker.hivemq.com:1883");

client.on("connect", () => {
  console.log("Connected ke MQTT broker 🚀");

  client.subscribe("sensor/monitoring/kris", (err) => {
    if (!err) {
      console.log("Subscribe berhasil ✅");
    }
  });
});

client.on("message", async (topic, message) => {
  try {
    const data = JSON.parse(message.toString());

    const newData = {
      suhu: data.suhu,
      kelembaban: data.kelembaban,
      ldr: data.ldr,
      waktu: new Date()
    };

    
    dataSensor.push(newData);


    const saveDB = new Sensor(newData);
    await saveDB.save();

    console.log("Data masuk & tersimpan ke DB ✅");

  } catch (err) {
    console.log("Error parsing / simpan data ❌");
  }
});


// =====================
// API ENDPOINT
// =====================

// semua data dari DB
app.get("/data", async (req, res) => {
  const data = await Sensor.find();
  res.json(data);
});

// 10 terakhir dari DB
app.get("/data/last", async (req, res) => {
  const data = await Sensor.find()
    .sort({ waktu: -1 })
    .limit(10);

  res.json(data.reverse());
});

// 24 jam dari DB
app.get("/data/24jam", async (req, res) => {
  const now = new Date();
  const last24h = new Date(now - 24 * 60 * 60 * 1000);

  const data = await Sensor.find({
    waktu: { $gte: last24h }
  });

  res.json(data);
});


// =====================
// MIGRATE DATA ARRAY → DB
// =====================
app.get("/migrate", async (req, res) => {
  try {
    for (let item of dataSensor) {
      const newData = new Sensor(item);
      await newData.save();
    }

    res.send("Migrate selesai ✅ (jangan klik berkali-kali)");
  } catch (err) {
    res.send("Migrate error ❌");
  }
});


// =====================
// START SERVER
// =====================
app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});