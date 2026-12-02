
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  getVentes,
  getVenteById,
  createVente,
  updateVente,
  deleteVente,
} = require("../controllers/venteController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Liste des ventes
router.get("/", authorizePermission("consulter"), getVentes);

// Détails d'une vente
router.get("/:id", authorizePermission("consulter"), getVenteById);

// Ajouter une vente
router.post("/", authorizePermission("declarer"), createVente);

// Modifier une vente
router.put("/:id", authorizePermission("modifier"), updateVente);

// Supprimer une vente
router.delete("/:id", authorizePermission("supprimer"), deleteVente);

module.exports = router;
