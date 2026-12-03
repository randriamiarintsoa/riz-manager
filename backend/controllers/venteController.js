
const mongoose = require("mongoose");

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

const creerErreur = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const estObjectIdValide = (id) =>
  typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const verifierCorpsRequete = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw creerErreur("Corps de requête invalide.");
  }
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

const verifierContexteUtilisateur = (req) => {
  if (req.user.role === "super_admin") {
    return;
  }

  if (!estObjectIdValide(String(req.user.cooperativeId || ""))) {
    throw creerErreur(
      "Aucune coopérative valide associée à votre compte.",
      403
    );
  }

  if (
    req.user.role === "cultivateur" &&
    !estObjectIdValide(String(req.user.cultivateurId || ""))
  ) {
    throw creerErreur(
      "Aucun profil cultivateur valide associé à votre compte.",
      403
    );
  }
};

const verifierAssociations = async (
  cultivateurId,
  recolteId,
  cooperativeId
) => {
  if (
    !estObjectIdValide(String(cultivateurId || "")) ||
    !estObjectIdValide(String(recolteId || "")) ||
    !estObjectIdValide(String(cooperativeId || ""))
  ) {
    throw creerErreur(
      "Identifiant du cultivateur, de la récolte ou de la coopérative invalide."
    );
  }

  const [cultivateur, recolte] = await Promise.all([
    Cultivateur.findOne({
      _id: cultivateurId,
      cooperativeId,
      statut: "Actif",
    }),
    Recolte.findOne({
      _id: recolteId,
      cooperativeId,
    }),
  ]);

  if (!cultivateur) {
    throw creerErreur(
      "Cultivateur introuvable, inactif ou non associé à cette coopérative.",
      404
    );
  }

  if (!recolte) {
    throw creerErreur(
      "Récolte introuvable ou non associée à cette coopérative.",
      404
    );
  }

  if (String(recolte.cultivateur) !== String(cultivateurId)) {
    throw creerErreur(
      "Cette récolte n'appartient pas au cultivateur sélectionné."
    );
  }

  return { cultivateur, recolte };
};

const verifierCooperativeActive = async (cooperativeId) => {
  if (!estObjectIdValide(String(cooperativeId || ""))) {
    throw creerErreur("Identifiant de coopérative invalide.");
  }

  const cooperative = await Cooperative.findOne({
    _id: cooperativeId,
    statut: "Active",
  });

  if (!cooperative) {
    throw creerErreur(
      "Coopérative introuvable ou suspendue.",
      404
    );
  }

  return cooperative;
};

const verifierQuantiteDisponible = async (
  recolte,
  quantiteDemandee,
  uniteDemandee,
  venteExclueId = null
) => {
  const quantite = Number(quantiteDemandee);

  if (!Number.isFinite(quantite) || quantite <= 0) {
    throw creerErreur("La quantité vendue doit être supérieure à zéro.");
  }

  if (!["kg", "tonne"].includes(uniteDemandee)) {
    throw creerErreur("Unité de vente invalide.");
  }

  const quantiteRecolteeKg =
    recolte.unite === "tonne"
      ? recolte.quantite * 1000
      : recolte.quantite;

  const quantiteDemandeeKg =
    uniteDemandee === "tonne"
      ? quantite * 1000
      : quantite;

  const filtreVentes = {
    cooperativeId: recolte.cooperativeId,
    recolte: recolte._id,
  };

  if (venteExclueId) {
    filtreVentes._id = { $ne: venteExclueId };
  }

  const ventesExistantes = await Vente.find(filtreVentes).select(
    "quantite unite"
  );

  const totalVenduKg = ventesExistantes.reduce((total, vente) => {
    const quantiteKg =
      vente.unite === "tonne"
        ? vente.quantite * 1000
        : vente.quantite;

    return total + quantiteKg;
  }, 0);

  const totalApresVente = totalVenduKg + quantiteDemandeeKg;

  if (totalApresVente > quantiteRecolteeKg + 0.000001) {
    const disponibleKg = Math.max(
      0,
      quantiteRecolteeKg - totalVenduKg
    );

    throw creerErreur(
      `Quantité insuffisante. Quantité disponible : ${disponibleKg} kg.`,
      400
    );
  }
};

const populateVente = (query) =>
  query
    .populate("cultivateur", "nom prenom telephone")
    .populate("recolte", "dateRecolte quantite unite qualite");

const repondreErreur = (res, error, message) => {
  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError" ||
    error.name === "StrictModeError"
  ) {
    return res.status(400).json({
      success: false,
      message: "Données invalides. Vérifiez les informations envoyées.",
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Une donnée unique existe déjà.",
    });
  }

  console.error("Erreur module ventes :", error);

  return res.status(500).json({
    success: false,
    message,
  });
};

// Récupérer toutes les ventes
exports.getVentes = async (req, res) => {
  try {
    verifierContexteUtilisateur(req);

    const ventes = await populateVente(
      Vente.find(getVenteFilter(req))
    ).sort({ dateVente: -1 });

    return res.status(200).json({
      success: true,
      total: ventes.length,
      data: ventes,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération des ventes."
    );
  }
};

// Récupérer une vente par ID
exports.getVenteById = async (req, res) => {
  try {
    verifierContexteUtilisateur(req);

    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur("Identifiant de vente invalide.");
    }

    const vente = await populateVente(
      Vente.findOne({
        _id: req.params.id,
        ...getVenteFilter(req),
      })
    );

    if (!vente) {
      throw creerErreur("Vente introuvable.", 404);
    }

    return res.status(200).json({
      success: true,
      data: vente,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération de la vente."
    );
  }
};

// Créer une vente
exports.createVente = async (req, res) => {
  try {
    verifierCorpsRequete(req.body);

    let cooperativeId;

    if (req.user.role === "super_admin") {
      cooperativeId = req.body.cooperativeId;

      if (!estObjectIdValide(String(cooperativeId || ""))) {
        throw creerErreur("Veuillez sélectionner une coopérative valide.");
      }
    } else {
      verifierContexteUtilisateur(req);
      cooperativeId = req.user.cooperativeId;
    }

    await verifierCooperativeActive(cooperativeId);

    const donnees = filtrerDonnees(req.body);

    if (req.user.role === "cultivateur") {
      if (
        String(donnees.cultivateur || "") !==
        String(req.user.cultivateurId)
      ) {
        throw creerErreur(
          "Vous ne pouvez enregistrer que vos propres ventes.",
          403
        );
      }
    }

    const { recolte } = await verifierAssociations(
      donnees.cultivateur,
      donnees.recolte,
      cooperativeId
    );

    await verifierQuantiteDisponible(
      recolte,
      donnees.quantite,
      donnees.unite || "kg"
    );

    const vente = await Vente.create({
      ...donnees,
      cooperativeId,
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
    return repondreErreur(
      res,
      error,
      "Erreur lors de la création de la vente."
    );
  }
};

// Modifier une vente
exports.updateVente = async (req, res) => {
  try {
    verifierCorpsRequete(req.body);
    verifierContexteUtilisateur(req);

    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur("Identifiant de vente invalide.");
    }

    const vente = await Vente.findOne({
      _id: req.params.id,
      ...getVenteFilter(req),
    });

    if (!vente) {
      throw creerErreur("Vente introuvable.", 404);
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      throw creerErreur("Aucune donnée valide à modifier.");
    }

    const cultivateur =
      donnees.cultivateur ?? String(vente.cultivateur);

    const recolteId =
      donnees.recolte ?? String(vente.recolte);

    if (
      req.user.role === "cultivateur" &&
      String(cultivateur) !== String(req.user.cultivateurId)
    ) {
      throw creerErreur(
        "Vous ne pouvez modifier que vos propres ventes.",
        403
      );
    }

    const { recolte } = await verifierAssociations(
      String(cultivateur),
      String(recolteId),
      String(vente.cooperativeId)
    );

    const quantiteFinale = donnees.quantite ?? vente.quantite;
    const uniteFinale = donnees.unite ?? vente.unite;

    await verifierQuantiteDisponible(
      recolte,
      quantiteFinale,
      uniteFinale,
      vente._id
    );

    vente.set(donnees);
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
    return repondreErreur(
      res,
      error,
      "Erreur lors de la modification de la vente."
    );
  }
};

// Supprimer une vente
exports.deleteVente = async (req, res) => {
  try {
    verifierContexteUtilisateur(req);

    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur("Identifiant de vente invalide.");
    }

    const vente = await Vente.findOneAndDelete({
      _id: req.params.id,
      ...getVenteFilter(req),
    });

    if (!vente) {
      throw creerErreur("Vente introuvable.", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Vente supprimée avec succès.",
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la suppression de la vente."
    );
  }
};
