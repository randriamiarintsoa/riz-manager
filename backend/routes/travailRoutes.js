
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  getTravaux,
  getTravailById,
  createTravail,
  updateTravail,
  deleteTravail,
  calculerTravail,
} = require("../controllers/travailController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Récupérer tous les travaux
router.get("/", authorizePermission("consulter"), getTravaux);

// Prévisualiser le nombre de travailleurs
router.get("/calculer", authorizePermission("consulter"), calculerTravail);

// Récupérer un travail par ID
router.get("/:id", authorizePermission("consulter"), getTravailById);

// Ajouter un travail
router.post("/", authorizePermission("declarer"), createTravail);

// Modifier un travail
router.put("/:id", authorizePermission("modifier"), updateTravail);

// Supprimer un travail
router.delete("/:id", authorizePermission("supprimer"), deleteTravail);

module.exports = router;
