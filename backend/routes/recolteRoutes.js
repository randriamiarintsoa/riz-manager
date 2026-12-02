
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  getRecoltes,
  getRecolteById,
  createRecolte,
  updateRecolte,
  deleteRecolte,
} = require("../controllers/recolteController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Liste des récoltes
router.get("/", authorizePermission("consulter"), getRecoltes);

// Détails d'une récolte
router.get("/:id", authorizePermission("consulter"), getRecolteById);

// Ajouter une récolte
router.post("/", authorizePermission("declarer"), createRecolte);

// Modifier une récolte
router.put("/:id", authorizePermission("modifier"), updateRecolte);

// Supprimer une récolte
router.delete("/:id", authorizePermission("supprimer"), deleteRecolte);

module.exports = router;
