
const mongoose = require("mongoose");

const Recolte = require("../models/Recolte");
const Cultivateur = require("../models/Cultivateur");
const Parcelle = require("../models/Parcelle");
const Campagne = require("../models/Campagne");
const Cooperative = require("../models/Cooperative");

const CHAMPS_AUTORISES = [
  "cultivateur",
  "parcelle",
  "campagne",
  "dateRecolte",
  "quantite",
  "unite",
  "qualite",
  "description",
];

// Vérifier le format d'un identifiant MongoDB
const estObjectIdValide = (id) => {
  return (
    typeof id === "string" &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

// Construire le filtre selon l'utilisateur connecté
const getRecolteFilter = (req) => {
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

// Filtrer les champs autorisés
const filtrerDonnees = (donnees) => {
  const resultat = {};

  for (const champ of CHAMPS_AUTORISES) {
    if (
      Object.prototype.hasOwnProperty.call(donnees, champ)
    ) {
      resultat[champ] = donnees[champ];
    }
  }

  return resultat;
};

// Gérer les erreurs sans exposer les détails internes
const repondreErreur = (res, error, message) => {
  console.error("[RecolteController]", error);

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: "Les données fournies sont invalides.",
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Cette récolte existe déjà.",
    });
  }

  return res.status(500).json({
    success: false,
    message,
  });
};

// Vérifier les associations dans la même coopérative
const verifierAssociations = async (
  cultivateurId,
  parcelleId,
  campagneId,
  cooperativeId
) => {
  if (
    !cultivateurId ||
    !parcelleId ||
    !campagneId ||
    !cooperativeId
  ) {
    return {
      valide: false,
      message:
        "Le cultivateur, la parcelle et la campagne sont obligatoires.",
    };
  }

  if (
    !estObjectIdValide(String(cultivateurId)) ||
    !estObjectIdValide(String(parcelleId)) ||
    !estObjectIdValide(String(campagneId)) ||
    !mongoose.Types.ObjectId.isValid(String(cooperativeId))
  ) {
    return {
      valide: false,
      message: "Un ou plusieurs identifiants sont invalides.",
    };
  }

  const [cultivateur, parcelle, campagne] =
    await Promise.all([
      Cultivateur.findOne({
        _id: cultivateurId,
        cooperativeId,
      }),
      Parcelle.findOne({
        _id: parcelleId,
        cooperativeId,
      }),
      Campagne.findOne({
        _id: campagneId,
        cooperativeId,
      }),
    ]);

  if (!cultivateur) {
    return {
      valide: false,
      message:
        "Le cultivateur n'appartient pas à cette coopérative.",
    };
  }

  if (!parcelle) {
    return {
      valide: false,
      message:
        "La parcelle n'appartient pas à cette coopérative.",
    };
  }

  if (!campagne) {
    return {
      valide: false,
      message:
        "La campagne n'appartient pas à cette coopérative.",
    };
  }

  if (
    String(parcelle.cultivateur) !== String(cultivateurId)
  ) {
    return {
      valide: false,
      message:
        "Cette parcelle n'appartient pas au cultivateur sélectionné.",
    };
  }

  return { valide: true };
};

// Afficher les associations d'une récolte
const populateRecolte = (query) => {
  return query
    .populate("cultivateur", "nom prenom telephone")
    .populate(
      "parcelle",
      "nom superficie unite localisation"
    )
    .populate("campagne", "nom annee");
};

// Vérifier la coopérative et le profil du cultivateur
const verifierAccesRecolte = (req, res) => {
  if (
    req.user.role !== "super_admin" &&
    !req.user.cooperativeId
  ) {
    res.status(403).json({
      success: false,
      message:
        "Aucune coopérative associée à votre compte.",
    });

    return false;
  }

  if (
    req.user.role === "cultivateur" &&
    !req.user.cultivateurId
  ) {
    res.status(403).json({
      success: false,
      message:
        "Aucun profil cultivateur associé à votre compte.",
    });

    return false;
  }

  return true;
};

// Récupérer toutes les récoltes
exports.getRecoltes = async (req, res) => {
  try {
    if (!verifierAccesRecolte(req, res)) return;

    const recoltes = await populateRecolte(
      Recolte.find(getRecolteFilter(req))
    ).sort({ dateRecolte: -1 });

    return res.status(200).json({
      success: true,
      total: recoltes.length,
      data: recoltes,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération des récoltes."
    );
  }
};

// Récupérer une récolte par son ID
exports.getRecolteById = async (req, res) => {
  try {
    if (!verifierAccesRecolte(req, res)) return;

    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de récolte invalide.",
      });
    }

    const recolte = await populateRecolte(
      Recolte.findOne({
        _id: req.params.id,
        ...getRecolteFilter(req),
      })
    );

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      data: recolte,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération de la récolte."
    );
  }
};

// Créer une récolte
exports.createRecolte = async (req, res) => {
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

      if (!estObjectIdValide(String(cooperativeId))) {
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
          message:
            "Aucune coopérative associée à votre compte.",
        });
      }
    }

    const donnees = filtrerDonnees(req.body);

    if (
      req.user.role === "cultivateur" &&
      (
        !req.user.cultivateurId ||
        String(donnees.cultivateur) !==
          String(req.user.cultivateurId)
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Vous ne pouvez déclarer que vos propres récoltes.",
      });
    }

    const verification = await verifierAssociations(
      donnees.cultivateur,
      donnees.parcelle,
      donnees.campagne,
      cooperativeId
    );

    if (!verification.valide) {
      return res.status(400).json({
        success: false,
        message: verification.message,
      });
    }

    const recolte = await Recolte.create({
      ...donnees,
      cooperativeId,
    });

    const recolteComplete = await populateRecolte(
      Recolte.findById(recolte._id)
    );

    return res.status(201).json({
      success: true,
      message: "Récolte créée avec succès.",
      data: recolteComplete,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la création de la récolte."
    );
  }
};

// Modifier une récolte
exports.updateRecolte = async (req, res) => {
  try {
    if (!verifierAccesRecolte(req, res)) return;

    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de récolte invalide.",
      });
    }

    const filter = {
      _id: req.params.id,
      ...getRecolteFilter(req),
    };

    const recolteExistante = await Recolte.findOne(filter);

    if (!recolteExistante) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable.",
      });
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucun champ modifiable fourni.",
      });
    }

    const cultivateur =
      donnees.cultivateur || recolteExistante.cultivateur;

    const parcelle =
      donnees.parcelle || recolteExistante.parcelle;

    const campagne =
      donnees.campagne || recolteExistante.campagne;

    if (
      req.user.role === "cultivateur" &&
      String(cultivateur) !== String(req.user.cultivateurId)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Vous ne pouvez modifier que vos propres récoltes.",
      });
    }

    const verification = await verifierAssociations(
      cultivateur,
      parcelle,
      campagne,
      recolteExistante.cooperativeId
    );

    if (!verification.valide) {
      return res.status(400).json({
        success: false,
        message: verification.message,
      });
    }

    donnees.cultivateur = cultivateur;
    donnees.parcelle = parcelle;
    donnees.campagne = campagne;

    const recolte = await populateRecolte(
      Recolte.findOneAndUpdate(
        filter,
        { $set: donnees },
        {
          new: true,
          runValidators: true,
        }
      )
    );

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Récolte modifiée avec succès.",
      data: recolte,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la modification de la récolte."
    );
  }
};

// Supprimer une récolte
exports.deleteRecolte = async (req, res) => {
  try {
    if (!verifierAccesRecolte(req, res)) return;

    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de récolte invalide.",
      });
    }

    const recolte = await Recolte.findOneAndDelete({
      _id: req.params.id,
      ...getRecolteFilter(req),
    });

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Récolte supprimée avec succès.",
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la suppression de la récolte."
    );
  }
};
