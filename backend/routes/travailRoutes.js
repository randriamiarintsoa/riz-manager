
const express = require("express");
const router = express.Router();

const {
  getTravaux,
  getTravailById,
  createTravail,
  updateTravail,
  deleteTravail,
  calculerTravail,
} = require("../controllers/travailController");

// Récupérer tous les travaux
router.get("/", getTravaux);

// Prévisualiser le nombre de travailleurs
router.get("/calculer", calculerTravail);

// Récupérer un travail par ID
router.get("/:id", getTravailById);

// Ajouter un travail
router.post("/", createTravail);

// Modifier un travail
router.put("/:id", updateTravail);

// Supprimer un travail
router.delete("/:id", deleteTravail);

module.exports = router;
