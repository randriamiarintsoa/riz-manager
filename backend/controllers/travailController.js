
const Travail = require("../models/Travail");
const Parcelle = require("../models/Parcelle");
const Cooperative = require("../models/Cooperative");
const { calculerTravailleurs } = require("../utils/calculTravailleurs");

// Champs autorisés pour la création et la modification
const CHAMPS_AUTORISES = [
  "parcelle",
  "periode",
  "type",
  "description",
  "date",
  "nombreTravailleurs",
  "tarifJournalier",
  "nourritures",
  "fraisDeplacement",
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

// Vérifier le nombre de travailleurs
const verifierNombreTravailleurs = (valeur) => {
  const nombre = Number(valeur);

  if (!Number.isFinite(nombre) || nombre < 0) {
    throw new Error("Le nombre de travailleurs doit être un nombre positif ou nul.");
  }

  return nombre;
};

// Déterminer si le nombre de travailleurs a été modifié manuellement
const travailleursModifies = (calcule, reel) => {
  return Math.abs(Number(calcule) - Number(reel)) > 0.001;
};

// Construire le filtre selon l'utilisateur connecté
const getTravailFilter = async (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  if (!req.user.cooperativeId) {
    throw new Error("Aucune coopérative associée à votre compte.");
  }

  const filter = {
    cooperativeId: req.user.cooperativeId,
  };

  // Un cultivateur ne voit que ses propres travaux
  if (req.user.role === "cultivateur") {
    if (!req.user.cultivateurId) {
      throw new Error("Aucun profil cultivateur associé à votre compte.");
    }

    const parcelles = await Parcelle.find({
      cooperativeId: req.user.cooperativeId,
      cultivateur: req.user.cultivateurId,
    }).select("_id");

    filter.parcelle = {
      $in: parcelles.map((parcelle) => parcelle._id),
    };
  }

  return filter;
};

// Vérifier qu'une parcelle appartient à la coopérative autorisée
const verifierParcelle = async (req, parcelleId) => {
  if (!parcelleId) {
    throw new Error("La parcelle est obligatoire.");
  }

  let parcelle;

  if (req.user.role === "super_admin") {
    parcelle = await Parcelle.findById(parcelleId);

    if (!parcelle) {
      throw new Error("Parcelle introuvable.");
    }

    const cooperative = await Cooperative.findById(
      parcelle.cooperativeId
    );

    if (!cooperative || cooperative.statut !== "Active") {
      throw new Error("La coopérative de cette parcelle n'est pas active.");
    }
  } else {
    if (!req.user.cooperativeId) {
      throw new Error("Aucune coopérative associée à votre compte.");
    }

    const filtreParcelle = {
      _id: parcelleId,
      cooperativeId: req.user.cooperativeId,
    };

    if (req.user.role === "cultivateur") {
      if (!req.user.cultivateurId) {
        throw new Error("Aucun profil cultivateur associé à votre compte.");
      }

      filtreParcelle.cultivateur = req.user.cultivateurId;
    }

    parcelle = await Parcelle.findOne(filtreParcelle);

    if (!parcelle) {
      throw new Error(
        "Parcelle introuvable ou vous n'avez pas accès à cette parcelle."
      );
    }
  }

  return parcelle;
};

// ===============================
// LISTER LES TRAVAUX
// ===============================
exports.getTravaux = async (req, res) => {
  try {
    const filter = await getTravailFilter(req);

    const travaux = await Travail.find(filter)
      .populate("parcelle")
      .sort({ date: -1 });

    return res.status(200).json({
      success: true,
      total: travaux.length,
      data: travaux,
    });
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// OBTENIR UN TRAVAIL PAR ID
// ===============================
exports.getTravailById = async (req, res) => {
  try {
    const filter = await getTravailFilter(req);

    const travail = await Travail.findOne({
      _id: req.params.id,
      ...filter,
    }).populate("parcelle");

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable ou accès non autorisé.",
      });
    }

    return res.status(200).json({
      success: true,
      data: travail,
    });
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// CRÉER UN TRAVAIL
// ===============================
exports.createTravail = async (req, res) => {
  try {
    const donnees = filtrerDonnees(req.body);

    const parcelle = await verifierParcelle(
      req,
      donnees.parcelle
    );

    const nombreCalcule = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      donnees.type
    );

    const nombreTravailleurs =
      Object.prototype.hasOwnProperty.call(
        donnees,
        "nombreTravailleurs"
      )
        ? verifierNombreTravailleurs(donnees.nombreTravailleurs)
        : nombreCalcule;

    const travail = new Travail({
      cooperativeId: parcelle.cooperativeId,
      parcelle: parcelle._id,
      periode: donnees.periode,
      type: donnees.type,
      description: donnees.description || "",
      date: donnees.date || Date.now(),
      nombreTravailleursCalcule: nombreCalcule,
      nombreTravailleurs,
      travailleursModifies: travailleursModifies(
        nombreCalcule,
        nombreTravailleurs
      ),
      tarifJournalier: donnees.tarifJournalier ?? 6000,
      nourritures: donnees.nourritures ?? [],
      fraisDeplacement: donnees.fraisDeplacement ?? 0,
    });

    await travail.save();

    return res.status(201).json({
      success: true,
      message: "Travail enregistré avec succès.",
      data: travail,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// MODIFIER UN TRAVAIL
// ===============================
exports.updateTravail = async (req, res) => {
  try {
    const filter = await getTravailFilter(req);

    const travail = await Travail.findOne({
      _id: req.params.id,
      ...filter,
    });

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable ou accès non autorisé.",
      });
    }

    // Ne conserver que les champs autorisés
    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Aucune donnée valide à modifier.",
      });
    }

    // Vérifier la parcelle
    const parcelleId = donnees.parcelle ?? travail.parcelle;

    const parcelle = await verifierParcelle(
      req,
      parcelleId
    );

    // Déterminer le type de travail
    const typeTravail = donnees.type ?? travail.type;

    // Recalculer le nombre de travailleurs
    const nombreCalcule = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      typeTravail
    );

    let nombreTravailleurs;

    if (
      Object.prototype.hasOwnProperty.call(
        donnees,
        "nombreTravailleurs"
      )
    ) {
      nombreTravailleurs = verifierNombreTravailleurs(
        donnees.nombreTravailleurs
      );
    } else if (
      donnees.parcelle !== undefined ||
      donnees.type !== undefined
    ) {
      nombreTravailleurs = nombreCalcule;
    } else {
      nombreTravailleurs = travail.nombreTravailleurs;
    }

    // Mettre à jour les informations
    travail.cooperativeId = parcelle.cooperativeId;
    travail.parcelle = parcelle._id;
    travail.periode = donnees.periode ?? travail.periode;
    travail.type = typeTravail;
    travail.description =
      donnees.description ?? travail.description;
    travail.date = donnees.date ?? travail.date;

    travail.nombreTravailleursCalcule = nombreCalcule;
    travail.nombreTravailleurs = nombreTravailleurs;

    travail.travailleursModifies = travailleursModifies(
      nombreCalcule,
      nombreTravailleurs
    );

    travail.tarifJournalier =
      donnees.tarifJournalier ?? travail.tarifJournalier;

    travail.nourritures =
      donnees.nourritures ?? travail.nourritures;

    travail.fraisDeplacement =
      donnees.fraisDeplacement ?? travail.fraisDeplacement;

    await travail.save();

    return res.status(200).json({
      success: true,
      message: "Travail modifié avec succès.",
      data: travail,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// SUPPRIMER UN TRAVAIL
// ===============================
exports.deleteTravail = async (req, res) => {
  try {
    const filter = await getTravailFilter(req);

    const travail = await Travail.findOneAndDelete({
      _id: req.params.id,
      ...filter,
    });

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable ou accès non autorisé.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Travail supprimé avec succès.",
    });
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: error.message,
    });
  }
};

// ===============================
// CALCULER LES TRAVAILLEURS AVANT ENREGISTREMENT
// ===============================
exports.calculerTravail = async (req, res) => {
  try {
    const { parcelle: parcelleId, type } = req.query;

    const parcelle = await verifierParcelle(
      req,
      parcelleId
    );

    const nombreTravailleurs = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      type
    );

    return res.status(200).json({
      success: true,
      data: {
        parcelle: parcelle._id,
        type,
        superficie: parcelle.superficie,
        unite: parcelle.unite,
        nombreTravailleurs,
        tarifJournalier: 6000,
        montantSalaires: nombreTravailleurs * 6000,
      },
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
