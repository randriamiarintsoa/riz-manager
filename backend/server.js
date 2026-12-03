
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

// Vérification des variables d'environnement obligatoires.
const requiredEnvVariables = ["MONGODB_URI", "JWT_SECRET"];

const checkEnvironment = () => {
  const missingVariables = requiredEnvVariables.filter(
    (variable) => !process.env[variable]
  );

  if (missingVariables.length > 0) {
    throw new Error(
      `Variables d'environnement manquantes : ${missingVariables.join(", ")}`
    );
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error(
      "JWT_SECRET doit contenir au moins 32 caractères."
    );
  }
};

// Configuration CORS.
const allowedOrigins = ["http://localhost:5173"];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL);
}

app.use(
  cors({
    origin: allowedOrigins,
  })
);

// Configuration des requêtes HTTP.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Route d'accueil.
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bienvenue sur l'API RizManager",
  });
});

// Vérification de disponibilité de l'API.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API RizManager opérationnelle",
  });
});

// Routes API.
app.use("/api/auth", authRoutes);
app.use("/api/cultivateurs", cultivateurRoutes);
app.use("/api/parcelles", parcelleRoutes);
app.use("/api/campagnes", campagneRoutes);
app.use("/api/recoltes", recolteRoutes);
app.use("/api/ventes", venteRoutes);
app.use("/api/travaux", travailRoutes);

// Gestion des erreurs de requêtes trop volumineuses.
app.use((error, req, res, next) => {
  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "La taille des données envoyées est trop importante.",
    });
  }

  return next(error);
});

// Connexion MongoDB puis démarrage du serveur.
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    checkEnvironment();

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
