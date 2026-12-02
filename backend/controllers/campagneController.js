
const Campagne = require("../models/Campagne");
const Cooperative = require("../models/Cooperative");

const CHAMPS_AUTORISES = [
  "nom",
  "annee",
  "dateDebut",
  "dateFin",
  "description",
  "statut",
];

const getCampagneFilter = (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  return {
    cooperativeId: req.user.cooperativeId,
  };
};

const filtrerDonnees = (donnees) => {
  const resultat = {};

  for (const champ of CHAMPS_AUTORISES) {
    if (Object.prototype.hasOwnProperty.call(donnees, champ)) {
      resultat[champ] = donnees[champ];
    }
  }

  return resultat;
};

// Récupérer toutes les campagnes autorisées
exports.getCampagnes = async (req, res) => {
  try {
    const campagnes = await Campagne.find(
      getCampagneFilter(req)
    ).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      total: campagnes.length,
      data: campagnes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des campagnes",
      error: error.message,
    });
  }
};

// Récupérer une campagne par son ID
exports.getCampagneById = async (req, res) => {
  try {
    const campagne = await Campagne.findOne({
      _id: req.params.id,
      ...getCampagneFilter(req),
    });

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable",
      });
    }

    res.status(200).json({
      success: true,
      data: campagne,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Identifiant de campagne invalide",
    });
  }
};

// Créer une campagne
exports.createCampagne = async (req, res) => {
  try {
    let cooperativeId;

    if (req.user.role === "super_admin") {
      cooperativeId = req.body.cooperativeId;

      if (!cooperativeId) {
        return res.status(400).json({
          success: false,
          message: "Veuillez sélectionner une coopérative.",
        });
      }

      const cooperative = await Cooperative.findOne({
        _id: cooperativeId,
        statut: "Active",
      });

      if (!cooperative) {
        return res.status(404).json({
          success: false,
          message: "Coopérative introuvable ou suspendue.",
        });
      }
    } else {
      cooperativeId = req.user.cooperativeId;

      if (!cooperativeId) {
        return res.status(403).json({
          success: false,
          message: "Aucune coopérative associée à votre compte.",
        });
      }
    }

    const donnees = filtrerDonnees(req.body);

    const campagne = await Campagne.create({
      ...donnees,
      cooperativeId,
    });

    res.status(201).json({
      success: true,
      message: "Campagne créée avec succès",
      data: campagne,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la création de la campagne",
      error: error.message,
    });
  }
};

// Modifier une campagne
exports.updateCampagne = async (req, res) => {
  try {
    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucun champ modifiable fourni.",
      });
    }

    const campagne = await Campagne.findOneAndUpdate(
      {
        _id: req.params.id,
        ...getCampagneFilter(req),
      },
      { $set: donnees },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Campagne modifiée avec succès",
      data: campagne,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la modification de la campagne",
      error: error.message,
    });
  }
};

// Supprimer une campagne
exports.deleteCampagne = async (req, res) => {
  try {
    const campagne = await Campagne.findOneAndDelete({
      _id: req.params.id,
      ...getCampagneFilter(req),
    });

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Campagne supprimée avec succès",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Identifiant de campagne invalide",
    });
  }
};
