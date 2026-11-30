
const express = require("express");
const router = express.Router();

const {
  getRecoltes,
  getRecolteById,
  createRecolte,
  updateRecolte,
  deleteRecolte,
} = require("../controllers/recolteController");

// Liste des récoltes
router.get("/", getRecoltes);

// Détails d'une récolte
router.get("/:id", getRecolteById);

// Ajouter une récolte
router.post("/", createRecolte);

// Modifier une récolte
router.put("/:id", updateRecolte);

// Supprimer une récolte
router.delete("/:id", deleteRecolte);

module.exports = router;
