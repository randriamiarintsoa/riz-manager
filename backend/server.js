
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const cultivateurRoutes = require("./routes/cultivateurRoutes");
const parcelleRoutes = require("./routes/parcelleRoutes");
const campagneRoutes = require("./routes/campagneRoutes");
const recolteRoutes = require("./routes/recolteRoutes");
const venteRoutes = require("./routes/venteRoutes");
const travailRoutes = require("./routes/travailRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

// Middlewares
app.use(
  cors({
    origin: process.env.FRONTEND_URL
      ? [process.env.FRONTEND_URL, "http://localhost:5173"]
      : "http://localhost:5173",
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route d'accueil
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bienvenue sur l'API RizManager",
  });
});

// Vérification API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API RizManager opérationnelle",
  });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/cultivateurs", cultivateurRoutes);
app.use("/api/parcelles", parcelleRoutes);
app.use("/api/campagnes", campagneRoutes);
app.use("/api/recoltes", recolteRoutes);
app.use("/api/ventes", venteRoutes);
app.use("/api/travaux", travailRoutes);


// Connexion MongoDB puis démarrage du serveur
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Serveur démarré sur le port ${PORT}`);
    });
  } catch (error) {
    console.error("Erreur de démarrage :", error.message);
    process.exit(1);
  }
};

startServer();
