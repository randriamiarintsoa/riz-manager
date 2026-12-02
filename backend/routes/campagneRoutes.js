
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  getCampagnes,
  getCampagneById,
  createCampagne,
  updateCampagne,
  deleteCampagne,
} = require("../controllers/campagneController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Liste des campagnes
router.get("/", authorizePermission("consulter"), getCampagnes);

// Détails d'une campagne
router.get("/:id", authorizePermission("consulter"), getCampagneById);

// Ajouter une campagne
router.post("/", authorizePermission("declarer"), createCampagne);

// Modifier une campagne
router.put("/:id", authorizePermission("modifier"), updateCampagne);

// Supprimer une campagne
router.delete("/:id", authorizePermission("supprimer"), deleteCampagne);

module.exports = router;
