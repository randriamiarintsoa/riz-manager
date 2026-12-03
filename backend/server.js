
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const connectDB = require("./config/db");

const cultivateurRoutes = require("./routes/cultivateurRoutes");
const parcelleRoutes = require("./routes/parcelleRoutes");
const campagneRoutes = require("./routes/campagneRoutes");
const recolteRoutes = require("./routes/recolteRoutes");
const venteRoutes = require("./routes/venteRoutes");
const travailRoutes = require("./routes/travailRoutes");
const authRoutes = require("./routes/authRoutes");

const app = express();

// Configuration du proxy inverse Render.
app.set("trust proxy", 1);

// Vérification des variables obligatoires.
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

// Configuration de sécurité HTTP.
app.disable("x-powered-by");
app.use(helmet());

// Configuration CORS.
const allowedOrigins = ["http://localhost:5173"];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(
    ...process.env.FRONTEND_URL.split(",")
      .map((url) => url.trim())
      .filter(Boolean)
  );
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Autorise les requêtes sans Origin (curl, applications serveur).
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origine non autorisée par CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Limitation des requêtes HTTP.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Limitation générale des requêtes API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Trop de requêtes. Veuillez réessayer dans 15 minutes.",
  },
});

// Limitation spécifique des tentatives de connexion.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Trop de tentatives de connexion. Réessayez dans 15 minutes.",
  },
});

// Route d'accueil.
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bienvenue sur l'API RizManager",
  });
});

// Vérification de disponibilité.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API RizManager opérationnelle",
  });
});

// Routes API.
app.use("/api/auth/login", loginLimiter);
app.use("/api", apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/cultivateurs", cultivateurRoutes);
app.use("/api/parcelles", parcelleRoutes);
app.use("/api/campagnes", campagneRoutes);
app.use("/api/recoltes", recolteRoutes);
app.use("/api/ventes", venteRoutes);
app.use("/api/travaux", travailRoutes);

// Route inconnue.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route API introuvable.",
  });
});

// Gestion globale des erreurs.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "La taille des données envoyées est trop importante.",
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Le format JSON envoyé est invalide.",
    });
  }

  if (error.message === "Origine non autorisée par CORS.") {
    return res.status(403).json({
      success: false,
      message: "Origine non autorisée.",
    });
  }

  console.error("Erreur serveur :", error.message);

  return res.status(error.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Une erreur interne est survenue."
        : error.message || "Erreur interne du serveur.",
  });
});

// Connexion MongoDB puis démarrage.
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
