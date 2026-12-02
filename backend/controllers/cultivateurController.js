
const Cultivateur = require("../models/Cultivateur");
const Cooperative = require("../models/Cooperative");

// Champs autorisés pour la création et la modification
const CHAMPS_AUTORISES = [
  "nom",
  "prenom",
  "telephone",
  "adresse",
  "sexe",
  "dateNaissance",
  "cin",
  "statut",
];

// Filtrer les données reçues
const filtrerDonnees = (donnees) => {
  const resultat = {};

  for (const champ of CHAMPS_AUTORISES) {
    if (Object.prototype.hasOwnProperty.call(donnees, champ)) {
      resultat[champ] = donnees[champ];
    }
  }

  return resultat;
};

// Construire le filtre selon l'utilisateur connecté
const getCultivateurFilter = (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  if (!req.user.cooperativeId) {
    throw new Error("Aucune coopérative associée à votre compte.");
  }

  const filter = {
    cooperativeId: req.user.cooperativeId,
  };

  // Un cultivateur ne consulte que son propre profil
  if (req.user.role === "cultivateur") {
    if (!req.user.cultivateurId) {
      throw new Error("Aucun profil cultivateur associé à votre compte.");
    }

    filter._id = req.user.cultivateurId;
  }

  return filter;
};

// Ajouter un cultivateur
exports.createCultivateur = async (req, res) => {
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

    const cultivateur = await Cultivateur.create({
      ...donnees,
      cooperativeId,
    });

    return res.status(201).json({
      success: true,
      message: "Cultivateur ajouté avec succès.",
      data: cultivateur,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message:
        error.code === 11000
          ? "Ce numéro de téléphone existe déjà."
          : error.message,
    });
  }
};

// Afficher tous les cultivateurs autorisés
exports.getCultivateurs = async (req, res) => {
  try {
    const filter = getCultivateurFilter(req);

    const cultivateurs = await Cultivateur.find(filter).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      total: cultivateurs.length,
      data: cultivateurs,
    });
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }
};

// Afficher un cultivateur par ID
exports.getCultivateurById = async (req, res) => {
  try {
    const filter = {
      _id: req.params.id,
      ...getCultivateurFilter(req),
    };

    const cultivateur = await Cultivateur.findOne(filter);

    if (!cultivateur) {
      return res.status(404).json({
        success: false,
        message: "Cultivateur introuvable ou accès non autorisé.",
      });
    }

    return res.status(200).json({
      success: true,
      data: cultivateur,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Identifiant invalide ou accès non autorisé.",
    });
  }
};

// Modifier un cultivateur
exports.updateCultivateur = async (req, res) => {
  try {
    const filter = {
      _id: req.params.id,
      ...getCultivateurFilter(req),
    };

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucune donnée valide à modifier.",
      });
    }

    const cultivateur = await Cultivateur.findOneAndUpdate(
      filter,
      { $set: donnees },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!cultivateur) {
      return res.status(404).json({
        success: false,
        message: "Cultivateur introuvable ou accès non autorisé.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Cultivateur modifié avec succès.",
      data: cultivateur,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message:
        error.code === 11000
          ? "Ce numéro de téléphone existe déjà."
          : error.message,
    });
  }
};

// Supprimer un cultivateur
exports.deleteCultivateur = async (req, res) => {
  try {
    const filter = {
      _id: req.params.id,
      ...getCultivateurFilter(req),
    };

    const cultivateur = await Cultivateur.findOneAndDelete(filter);

    if (!cultivateur) {
      return res.status(404).json({
        success: false,
        message: "Cultivateur introuvable ou accès non autorisé.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Cultivateur supprimé avec succès.",
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Identifiant invalide ou accès non autorisé.",
    });
  }
};
