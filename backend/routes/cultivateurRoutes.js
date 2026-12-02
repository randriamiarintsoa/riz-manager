
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middlewares/authMiddleware");
const authorizePermission = require("../middlewares/permissionMiddleware");

const {
  createCultivateur,
  getCultivateurs,
  getCultivateurById,
  updateCultivateur,
  deleteCultivateur,
} = require("../controllers/cultivateurController");

// Toutes les routes nécessitent une authentification.
router.use(authMiddleware);

// Ajouter un cultivateur
router.post("/", authorizePermission("declarer"), createCultivateur);

// Afficher tous les cultivateurs
router.get("/", authorizePermission("consulter"), getCultivateurs);

// Afficher un cultivateur par ID
router.get("/:id", authorizePermission("consulter"), getCultivateurById);

// Modifier un cultivateur
router.put("/:id", authorizePermission("modifier"), updateCultivateur);

// Supprimer un cultivateur
router.delete("/:id", authorizePermission("supprimer"), deleteCultivateur);

module.exports = router;
