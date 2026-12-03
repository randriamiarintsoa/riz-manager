const express = require("express");
const router = express.Router();

const {
  login,
  getMe,
} = require("../controllers/authController");

const authMiddleware = require("../middlewares/authMiddleware");

// Connexion utilisateur.
router.post("/login", login);

// Profil de l'utilisateur connecté.
router.get("/me", authMiddleware, getMe);

module.exports = router;
