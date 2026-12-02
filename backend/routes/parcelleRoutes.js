
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  getParcelles,
  getParcelleById,
  createParcelle,
  updateParcelle,
  deleteParcelle,
} = require("../controllers/parcelleController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Récupérer toutes les parcelles
router.get("/", authorizePermission("consulter"), getParcelles);

// Récupérer une parcelle par ID
router.get("/:id", authorizePermission("consulter"), getParcelleById);

// Ajouter une parcelle
router.post("/", authorizePermission("declarer"), createParcelle);

// Modifier une parcelle
router.put("/:id", authorizePermission("modifier"), updateParcelle);

// Supprimer une parcelle
router.delete("/:id", authorizePermission("supprimer"), deleteParcelle);

module.exports = router;
