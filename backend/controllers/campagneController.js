
const mongoose = require("mongoose");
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

// Vérifier le format d'un identifiant MongoDB.
const estObjectIdValide = (id) => {
  return (
    typeof id === "string" &&
    /^[a-f\d]{24}$/i.test(id)
  );
};

// Filtrer les campagnes selon l'utilisateur connecté.
const getCampagneFilter = (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  return {
    cooperativeId: req.user.cooperativeId,
  };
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

// Vérifier les dates d'une campagne.
const verifierDates = (dateDebut, dateFin) => {
  const debut = new Date(dateDebut);
  const fin = new Date(dateFin);

  if (
    Number.isNaN(debut.getTime()) ||
    Number.isNaN(fin.getTime())
  ) {
    return false;
  }

  return fin >= debut;
};

// Récupérer toutes les campagnes autorisées.
exports.getCampagnes = async (req, res) => {
  try {
    const campagnes = await Campagne.find(
      getCampagneFilter(req)
    ).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      total: campagnes.length,
      data: campagnes,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération des campagnes."
    );
  }
};

// Récupérer une campagne par son ID.
exports.getCampagneById = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de campagne invalide.",
      });
    }

    const campagne = await Campagne.findOne({
      _id: req.params.id,
      ...getCampagneFilter(req),
    });

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      data: campagne,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération de la campagne."
    );
  }
};

// Créer une campagne.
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

      if (
        !cooperativeId ||
        !mongoose.Types.ObjectId.isValid(String(cooperativeId))
      ) {
        return res.status(403).json({
          success: false,
          message: "Aucune coopérative valide associée à votre compte.",
        });
      }
    }

    const donnees = filtrerDonnees(req.body);

    if (
      donnees.dateDebut !== undefined &&
      donnees.dateFin !== undefined &&
      !verifierDates(donnees.dateDebut, donnees.dateFin)
    ) {
      return res.status(400).json({
        success: false,
        message: "La date de fin doit être postérieure ou égale à la date de début.",
      });
    }

    const campagne = await Campagne.create({
      ...donnees,
      cooperativeId,
    });

    return res.status(201).json({
      success: true,
      message: "Campagne créée avec succès.",
      data: campagne,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la création de la campagne."
    );
  }
};

// Modifier une campagne.
exports.updateCampagne = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de campagne invalide.",
      });
    }

    const filter = {
      _id: req.params.id,
      ...getCampagneFilter(req),
    };

    const campagneExistante = await Campagne.findOne(filter);

    if (!campagneExistante) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable.",
      });
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucun champ modifiable fourni.",
      });
    }

    const dateDebut =
      donnees.dateDebut !== undefined
        ? donnees.dateDebut
        : campagneExistante.dateDebut;

    const dateFin =
      donnees.dateFin !== undefined
        ? donnees.dateFin
        : campagneExistante.dateFin;

    if (!verifierDates(dateDebut, dateFin)) {
      return res.status(400).json({
        success: false,
        message: "La date de fin doit être postérieure ou égale à la date de début.",
      });
    }

    // cooperativeId ne peut jamais être modifié ici.
    const campagne = await Campagne.findOneAndUpdate(
      filter,
      { $set: donnees },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Campagne modifiée avec succès.",
      data: campagne,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la modification de la campagne."
    );
  }
};

// Supprimer une campagne.
exports.deleteCampagne = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de campagne invalide.",
      });
    }

    const campagne = await Campagne.findOneAndDelete({
      _id: req.params.id,
      ...getCampagneFilter(req),
    });

    if (!campagne) {
      return res.status(404).json({
        success: false,
        message: "Campagne introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Campagne supprimée avec succès.",
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la suppression de la campagne."
    );
  }
};
