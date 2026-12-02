
const Vente = require("../models/Vente");
const Cultivateur = require("../models/Cultivateur");
const Recolte = require("../models/Recolte");
const Cooperative = require("../models/Cooperative");

const CHAMPS_AUTORISES = [
  "cultivateur",
  "recolte",
  "client",
  "telephoneClient",
  "dateVente",
  "quantite",
  "unite",
  "prixUnitaire",
  "montantPaye",
  "description",
];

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
const getVenteFilter = (req) => {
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

// Vérifier les associations entre cultivateur, récolte et coopérative
const verifierAssociations = async (
  cultivateurId,
  recolteId,
  cooperativeId
) => {
  if (!cultivateurId || !recolteId || !cooperativeId) {
    return {
      valide: false,
      message: "Le cultivateur et la récolte sont obligatoires.",
    };
  }

  const [cultivateur, recolte] = await Promise.all([
    Cultivateur.findOne({
      _id: cultivateurId,
      cooperativeId,
    }),
    Recolte.findOne({
      _id: recolteId,
      cooperativeId,
    }),
  ]);

  if (!cultivateur) {
    return {
      valide: false,
      message: "Le cultivateur n'appartient pas à cette coopérative.",
    };
  }

  if (!recolte) {
    return {
      valide: false,
      message: "La récolte n'appartient pas à cette coopérative.",
    };
  }

  if (String(recolte.cultivateur) !== String(cultivateurId)) {
    return {
      valide: false,
      message: "Cette récolte n'appartient pas au cultivateur sélectionné.",
    };
  }

  return { valide: true };
};

// Préparer les données d'affichage
const populateVente = (query) => {
  return query
    .populate("cultivateur", "nom prenom telephone")
    .populate("recolte", "dateRecolte quantite unite qualite");
};

// Récupérer toutes les ventes
exports.getVentes = async (req, res) => {
  try {
    if (
      req.user.role !== "super_admin" &&
      !req.user.cooperativeId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucune coopérative associée à votre compte.",
      });
    }

    if (
      req.user.role === "cultivateur" &&
      !req.user.cultivateurId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucun profil cultivateur associé à votre compte.",
      });
    }

    const ventes = await populateVente(
      Vente.find(getVenteFilter(req))
    ).sort({ dateVente: -1 });

    return res.status(200).json({
      success: true,
      total: ventes.length,
      data: ventes,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des ventes.",
      error: error.message,
    });
  }
};

// Récupérer une vente par ID
exports.getVenteById = async (req, res) => {
  try {
    if (
      req.user.role !== "super_admin" &&
      !req.user.cooperativeId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucune coopérative associée à votre compte.",
      });
    }

    if (
      req.user.role === "cultivateur" &&
      !req.user.cultivateurId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucun profil cultivateur associé à votre compte.",
      });
    }

    const vente = await populateVente(
      Vente.findOne({
        _id: req.params.id,
        ...getVenteFilter(req),
      })
    );

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      data: vente,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération de la vente.",
      error: error.message,
    });
  }
};

// Créer une vente
exports.createVente = async (req, res) => {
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

    const {
      cultivateur,
      recolte,
      client,
      telephoneClient,
      dateVente,
      quantite,
      unite,
      prixUnitaire,
      montantPaye,
      description,
    } = req.body;

    if (
      req.user.role === "cultivateur" &&
      (
        !req.user.cultivateurId ||
        String(cultivateur) !== String(req.user.cultivateurId)
      )
    ) {
      return res.status(403).json({
        success: false,
        message: "Vous ne pouvez enregistrer que vos propres ventes.",
      });
    }

    const verification = await verifierAssociations(
      cultivateur,
      recolte,
      cooperativeId
    );

    if (!verification.valide) {
      return res.status(400).json({
        success: false,
        message: verification.message,
      });
    }

    const vente = await Vente.create({
      cooperativeId,
      cultivateur,
      recolte,
      client,
      telephoneClient,
      dateVente,
      quantite,
      unite,
      prixUnitaire,
      montantPaye,
      description,
    });

    const venteComplete = await populateVente(
      Vente.findById(vente._id)
    );

    return res.status(201).json({
      success: true,
      message: "Vente créée avec succès.",
      data: venteComplete,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Erreur lors de la création de la vente.",
      error: error.message,
    });
  }
};

// Modifier une vente
exports.updateVente = async (req, res) => {
  try {
    if (
      req.user.role !== "super_admin" &&
      !req.user.cooperativeId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucune coopérative associée à votre compte.",
      });
    }

    if (
      req.user.role === "cultivateur" &&
      !req.user.cultivateurId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucun profil cultivateur associé à votre compte.",
      });
    }

    const vente = await Vente.findOne({
      _id: req.params.id,
      ...getVenteFilter(req),
    });

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable.",
      });
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucune donnée valide à modifier.",
      });
    }

    const cultivateur =
      donnees.cultivateur || vente.cultivateur;

    const recolte =
      donnees.recolte || vente.recolte;

    if (
      req.user.role === "cultivateur" &&
      String(cultivateur) !== String(req.user.cultivateurId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Vous ne pouvez modifier que vos propres ventes.",
      });
    }

    const verification = await verifierAssociations(
      cultivateur,
      recolte,
      vente.cooperativeId
    );

    if (!verification.valide) {
      return res.status(400).json({
        success: false,
        message: verification.message,
      });
    }

    vente.set({
      ...donnees,
      cultivateur,
      recolte,
    });

    await vente.save();

    const venteComplete = await populateVente(
      Vente.findById(vente._id)
    );

    return res.status(200).json({
      success: true,
      message: "Vente modifiée avec succès.",
      data: venteComplete,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Erreur lors de la modification de la vente.",
      error: error.message,
    });
  }
};

// Supprimer une vente
exports.deleteVente = async (req, res) => {
  try {
    if (
      req.user.role !== "super_admin" &&
      !req.user.cooperativeId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucune coopérative associée à votre compte.",
      });
    }

    if (
      req.user.role === "cultivateur" &&
      !req.user.cultivateurId
    ) {
      return res.status(403).json({
        success: false,
        message: "Aucun profil cultivateur associé à votre compte.",
      });
    }

    const vente = await Vente.findOneAndDelete({
      _id: req.params.id,
      ...getVenteFilter(req),
    });

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Vente supprimée avec succès.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de la vente.",
      error: error.message,
    });
  }
};
