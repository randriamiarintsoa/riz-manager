
const express = require("express");
const router = express.Router();

const {
  getVentes,
  getVenteById,
  createVente,
  updateVente,
  deleteVente,
} = require("../controllers/venteController");

// Liste des ventes
router.get("/", getVentes);

// Détails d'une vente
router.get("/:id", getVenteById);

// Ajouter une vente
router.post("/", createVente);

// Modifier une vente
router.put("/:id", updateVente);

// Supprimer une vente
router.delete("/:id", deleteVente);

module.exports = router;
