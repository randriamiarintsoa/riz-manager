
const Parcelle = require("../models/Parcelle");
const Cultivateur = require("../models/Cultivateur");
const Cooperative = require("../models/Cooperative");

const CHAMPS_AUTORISES = [
  "nom",
  "cultivateur",
  "superficie",
  "unite",
  "localisation",
  "description",
  "statut",
];

// Vérifier le format d'un identifiant MongoDB.
const estObjectIdValide = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

// Filtrer les parcelles selon l'utilisateur connecté.
const getParcelleFilter = (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  const filter = {
    cooperativeId: req.user.cooperativeId,
  };

  if (req.user.role === "cultivateur") {
    filter.cultivateur = req.user.cultivateurId;
  }

  return filter;
};

// Ne conserver que les champs autorisés.
const filtrerDonnees = (donnees) => {
  const resultat = {};

  for (const champ of CHAMPS_AUTORISES) {
    if (Object.prototype.hasOwnProperty.call(donnees, champ)) {
      resultat[champ] = donnees[champ];
    }
  }

  return resultat;
};

// Vérifier l'appartenance du cultivateur à la coopérative.
const verifierCultivateur = async (cultivateurId, cooperativeId) => {
  if (
    !estObjectIdValide(String(cultivateurId || "")) ||
    !cooperativeId
  ) {
    return null;
  }

  return Cultivateur.findOne({
    _id: cultivateurId,
    cooperativeId,
  });
};

// Gérer les erreurs sans exposer les détails internes.
const repondreErreur = (res, error, message) => {
  console.error(message, error.message);

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: "Les données fournies sont invalides.",
    });
  }

  return res.status(500).json({
    success: false,
    message,
  });
};

// Récupérer toutes les parcelles.
const getParcelles = async (req, res) => {
  try {
    const parcelles = await Parcelle.find(getParcelleFilter(req))
      .populate("cultivateur", "nom prenom telephone")
      .sort({ createdAt: -1 });

    return res.status(200).json(parcelles);
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération des parcelles."
    );
  }
};

// Récupérer une parcelle par son ID.
const getParcelleById = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de parcelle invalide.",
      });
    }

    const parcelle = await Parcelle.findOne({
      _id: req.params.id,
      ...getParcelleFilter(req),
    }).populate("cultivateur", "nom prenom telephone");

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable.",
      });
    }

    return res.status(200).json(parcelle);
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération de la parcelle."
    );
  }
};

// Créer une parcelle.
const createParcelle = async (req, res) => {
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

      if (!estObjectIdValide(cooperativeId)) {
        return res.status(400).json({
          success: false,
          message: "Identifiant de coopérative invalide.",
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

    if (
      req.user.role === "cultivateur" &&
      String(donnees.cultivateur) !== String(req.user.cultivateurId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Vous ne pouvez créer une parcelle que pour vous-même.",
      });
    }

    if (!estObjectIdValide(String(donnees.cultivateur || ""))) {
      return res.status(400).json({
        success: false,
        message: "Identifiant du cultivateur invalide ou manquant.",
      });
    }

    const cultivateurExiste = await verifierCultivateur(
      donnees.cultivateur,
      cooperativeId
    );

    if (!cultivateurExiste) {
      return res.status(400).json({
        success: false,
        message:
          "Le cultivateur sélectionné n'appartient pas à cette coopérative.",
      });
    }

    const nouvelleParcelle = await Parcelle.create({
      ...donnees,
      cooperativeId,
    });

    const parcelle = await Parcelle.findById(nouvelleParcelle._id)
      .populate("cultivateur", "nom prenom telephone");

    return res.status(201).json({
      success: true,
      message: "Parcelle ajoutée avec succès.",
      data: parcelle,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de l'ajout de la parcelle."
    );
  }
};

// Modifier une parcelle.
const updateParcelle = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de parcelle invalide.",
      });
    }

    const filter = {
      _id: req.params.id,
      ...getParcelleFilter(req),
    };

    const parcelleExistante = await Parcelle.findOne(filter);

    if (!parcelleExistante) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable.",
      });
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucun champ modifiable fourni.",
      });
    }

    if (
      req.user.role === "cultivateur" &&
      donnees.cultivateur !== undefined &&
      String(donnees.cultivateur) !== String(req.user.cultivateurId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Vous ne pouvez associer que vos propres parcelles.",
      });
    }

    if (donnees.cultivateur !== undefined) {
      if (!estObjectIdValide(String(donnees.cultivateur || ""))) {
        return res.status(400).json({
          success: false,
          message: "Identifiant du cultivateur invalide.",
        });
      }

      const cultivateurExiste = await verifierCultivateur(
        donnees.cultivateur,
        parcelleExistante.cooperativeId
      );

      if (!cultivateurExiste) {
        return res.status(400).json({
          success: false,
          message:
            "Le cultivateur sélectionné n'appartient pas à cette coopérative.",
        });
      }
    }

    // cooperativeId n'est jamais modifiable par cette route.
    const parcelle = await Parcelle.findOneAndUpdate(
      filter,
      { $set: donnees },
      {
        new: true,
        runValidators: true,
      }
    ).populate("cultivateur", "nom prenom telephone");

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Parcelle modifiée avec succès.",
      data: parcelle,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la modification de la parcelle."
    );
  }
};

// Supprimer une parcelle.
const deleteParcelle = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de parcelle invalide.",
      });
    }

    const parcelle = await Parcelle.findOneAndDelete({
      _id: req.params.id,
      ...getParcelleFilter(req),
    });

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Parcelle supprimée avec succès.",
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la suppression de la parcelle."
    );
  }
};

module.exports = {
  getParcelles,
  getParcelleById,
  createParcelle,
  updateParcelle,
  deleteParcelle,
};
