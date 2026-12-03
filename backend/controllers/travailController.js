
const mongoose = require("mongoose");

const Travail = require("../models/Travail");
const Parcelle = require("../models/Parcelle");
const Cooperative = require("../models/Cooperative");
const { calculerTravailleurs } = require("../utils/calculTravailleurs");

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

// Créer une erreur avec son statut HTTP
const creerErreur = (message, statut = 400) => {
  const error = new Error(message);
  error.status = statut;
  return error;
};

// Vérifier le format d'un identifiant MongoDB
const estObjectIdValide = (id) => {
  return (
    typeof id === "string" &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

// Vérifier les données reçues
const verifierCorpsRequete = (body) => {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw creerErreur("Les données envoyées sont invalides.");
  }
};

// Garder uniquement les champs autorisés
const filtrerDonnees = (donnees) => {
  verifierCorpsRequete(donnees);

  const resultat = {};

  for (const champ of CHAMPS_AUTORISES) {
    if (
      Object.prototype.hasOwnProperty.call(
        donnees,
        champ
      )
    ) {
      resultat[champ] = donnees[champ];
    }
  }

  return resultat;
};

// Vérifier le nombre de travailleurs
const verifierNombreTravailleurs = (valeur) => {
  if (
    valeur === null ||
    valeur === undefined ||
    valeur === "" ||
    typeof valeur === "boolean"
  ) {
    throw creerErreur(
      "Le nombre de travailleurs est invalide."
    );
  }

  const nombre = Number(valeur);

  if (!Number.isFinite(nombre) || nombre < 0) {
    throw creerErreur(
      "Le nombre de travailleurs doit être un nombre positif ou nul."
    );
  }

  return nombre;
};

// Déterminer si le nombre a été modifié manuellement
const travailleursModifies = (calcule, reel) => {
  return Math.abs(Number(calcule) - Number(reel)) > 0.001;
};

// Calculer les travailleurs et convertir les erreurs métier en 400
const calculerTravailleursValide = (
  superficie,
  unite,
  type
) => {
  try {
    return calculerTravailleurs(
      superficie,
      unite,
      type
    );
  } catch (error) {
    const erreursAttendues = [
      "Unité de superficie inconnue",
      "Le calcul automatique est disponible uniquement entre 4 et 7 ares.",
    ];

    if (
      erreursAttendues.includes(error.message) ||
      (
        typeof error.message === "string" &&
        error.message.startsWith("Type de travail inconnu :")
      )
    ) {
      throw creerErreur(error.message, 400);
    }

    throw error;
  }
};

// Gérer les erreurs sans exposer les détails internes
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
      message: "Les données fournies sont invalides.",
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Un enregistrement similaire existe déjà.",
    });
  }

  console.error("[TravailController]", error);

  return res.status(500).json({
    success: false,
    message,
  });
};

// Construire le filtre selon l'utilisateur connecté
const getTravailFilter = async (req) => {
  if (req.user.role === "super_admin") {
    return {};
  }

  if (
    !req.user.cooperativeId ||
    !mongoose.Types.ObjectId.isValid(
      String(req.user.cooperativeId)
    )
  ) {
    throw creerErreur(
      "Aucune coopérative valide associée à votre compte.",
      403
    );
  }

  const filter = {
    cooperativeId: req.user.cooperativeId,
  };

  if (req.user.role === "cultivateur") {
    if (
      !req.user.cultivateurId ||
      !mongoose.Types.ObjectId.isValid(
        String(req.user.cultivateurId)
      )
    ) {
      throw creerErreur(
        "Aucun profil cultivateur associé à votre compte.",
        403
      );
    }

    const parcelles = await Parcelle.find({
      cooperativeId: req.user.cooperativeId,
      cultivateur: req.user.cultivateurId,
    }).select("_id");

    filter.parcelle = {
      $in: parcelles.map(
        (parcelle) => parcelle._id
      ),
    };
  }

  return filter;
};

// Vérifier qu'une parcelle est accessible
const verifierParcelle = async (req, parcelleId) => {
  if (!parcelleId) {
    throw creerErreur("La parcelle est obligatoire.");
  }

  if (!estObjectIdValide(String(parcelleId))) {
    throw creerErreur(
      "Identifiant de parcelle invalide."
    );
  }

  let parcelle;

  if (req.user.role === "super_admin") {
    parcelle = await Parcelle.findById(parcelleId);

    if (!parcelle) {
      throw creerErreur("Parcelle introuvable.", 404);
    }

    if (!parcelle.cooperativeId) {
      throw creerErreur(
        "Cette parcelle n'est associée à aucune coopérative.",
        400
      );
    }

    const cooperative = await Cooperative.findOne({
      _id: parcelle.cooperativeId,
      statut: "Active",
    });

    if (!cooperative) {
      throw creerErreur(
        "La coopérative de cette parcelle est introuvable ou inactive.",
        400
      );
    }
  } else {
    if (
      !req.user.cooperativeId ||
      !mongoose.Types.ObjectId.isValid(
        String(req.user.cooperativeId)
      )
    ) {
      throw creerErreur(
        "Aucune coopérative associée à votre compte.",
        403
      );
    }

    const filtreParcelle = {
      _id: parcelleId,
      cooperativeId: req.user.cooperativeId,
    };

    if (req.user.role === "cultivateur") {
      if (
        !req.user.cultivateurId ||
        !mongoose.Types.ObjectId.isValid(
          String(req.user.cultivateurId)
        )
      ) {
        throw creerErreur(
          "Aucun profil cultivateur associé à votre compte.",
          403
        );
      }

      filtreParcelle.cultivateur =
        req.user.cultivateurId;
    }

    parcelle = await Parcelle.findOne(
      filtreParcelle
    );

    if (!parcelle) {
      throw creerErreur(
        "Parcelle introuvable ou accès non autorisé.",
        404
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
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération des travaux."
    );
  }
};

// ===============================
// OBTENIR UN TRAVAIL PAR ID
// ===============================
exports.getTravailById = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur(
        "Identifiant de travail invalide."
      );
    }

    const filter = await getTravailFilter(req);

    const travail = await Travail.findOne({
      _id: req.params.id,
      ...filter,
    }).populate("parcelle");

    if (!travail) {
      throw creerErreur(
        "Travail introuvable ou accès non autorisé.",
        404
      );
    }

    return res.status(200).json({
      success: true,
      data: travail,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la récupération du travail."
    );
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

    if (
      typeof donnees.type !== "string" ||
      !donnees.type.trim()
    ) {
      throw creerErreur(
        "Le type de travail est obligatoire."
      );
    }

    const nombreCalcule =
      calculerTravailleursValide(
        parcelle.superficie,
        parcelle.unite,
        donnees.type.trim()
      );

    const nombreTravailleurs =
      Object.prototype.hasOwnProperty.call(
        donnees,
        "nombreTravailleurs"
      )
        ? verifierNombreTravailleurs(
            donnees.nombreTravailleurs
          )
        : nombreCalcule;

    const travail = new Travail({
      cooperativeId: parcelle.cooperativeId,
      parcelle: parcelle._id,
      periode: donnees.periode,
      type: donnees.type.trim(),
      description: donnees.description ?? "",
      date: donnees.date ?? Date.now(),
      nombreTravailleursCalcule: nombreCalcule,
      nombreTravailleurs,
      travailleursModifies: travailleursModifies(
        nombreCalcule,
        nombreTravailleurs
      ),
      tarifJournalier:
        donnees.tarifJournalier ?? 6000,
      nourritures: donnees.nourritures ?? [],
      fraisDeplacement:
        donnees.fraisDeplacement ?? 0,
    });

    await travail.save();

    return res.status(201).json({
      success: true,
      message: "Travail enregistré avec succès.",
      data: travail,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la création du travail."
    );
  }
};

// ===============================
// MODIFIER UN TRAVAIL
// ===============================
exports.updateTravail = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur(
        "Identifiant de travail invalide."
      );
    }

    const filter = await getTravailFilter(req);

    const travail = await Travail.findOne({
      _id: req.params.id,
      ...filter,
    });

    if (!travail) {
      throw creerErreur(
        "Travail introuvable ou accès non autorisé.",
        404
      );
    }

    const donnees = filtrerDonnees(req.body);

    if (Object.keys(donnees).length === 0) {
      throw creerErreur(
        "Aucune donnée valide à modifier."
      );
    }

    const parcelleId =
      donnees.parcelle ?? travail.parcelle;

    const parcelle = await verifierParcelle(
      req,
      parcelleId
    );

    const typeTravail =
      donnees.type ?? travail.type;

    if (
      typeof typeTravail !== "string" ||
      !typeTravail.trim()
    ) {
      throw creerErreur(
        "Le type de travail est invalide."
      );
    }

    const nombreCalcule =
      calculerTravailleursValide(
        parcelle.superficie,
        parcelle.unite,
        typeTravail.trim()
      );

    let nombreTravailleurs;

    if (
      Object.prototype.hasOwnProperty.call(
        donnees,
        "nombreTravailleurs"
      )
    ) {
      nombreTravailleurs =
        verifierNombreTravailleurs(
          donnees.nombreTravailleurs
        );
    } else if (
      donnees.parcelle !== undefined ||
      donnees.type !== undefined
    ) {
      nombreTravailleurs = nombreCalcule;
    } else {
      nombreTravailleurs =
        travail.nombreTravailleurs;
    }

    travail.cooperativeId =
      parcelle.cooperativeId;

    travail.parcelle = parcelle._id;

    travail.periode =
      donnees.periode ?? travail.periode;

    travail.type = typeTravail.trim();

    travail.description =
      donnees.description ?? travail.description;

    travail.date =
      donnees.date ?? travail.date;

    travail.nombreTravailleursCalcule =
      nombreCalcule;

    travail.nombreTravailleurs =
      nombreTravailleurs;

    travail.travailleursModifies =
      travailleursModifies(
        nombreCalcule,
        nombreTravailleurs
      );

    travail.tarifJournalier =
      donnees.tarifJournalier ??
      travail.tarifJournalier;

    travail.nourritures =
      donnees.nourritures ??
      travail.nourritures;

    travail.fraisDeplacement =
      donnees.fraisDeplacement ??
      travail.fraisDeplacement;

    await travail.save();

    return res.status(200).json({
      success: true,
      message: "Travail modifié avec succès.",
      data: travail,
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la modification du travail."
    );
  }
};

// ===============================
// SUPPRIMER UN TRAVAIL
// ===============================
exports.deleteTravail = async (req, res) => {
  try {
    if (!estObjectIdValide(req.params.id)) {
      throw creerErreur(
        "Identifiant de travail invalide."
      );
    }

    const filter = await getTravailFilter(req);

    const travail = await Travail.findOneAndDelete({
      _id: req.params.id,
      ...filter,
    });

    if (!travail) {
      throw creerErreur(
        "Travail introuvable ou accès non autorisé.",
        404
      );
    }

    return res.status(200).json({
      success: true,
      message: "Travail supprimé avec succès.",
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors de la suppression du travail."
    );
  }
};

// ===============================
// CALCULER LES TRAVAILLEURS AVANT ENREGISTREMENT
// ===============================
exports.calculerTravail = async (req, res) => {
  try {
    const parcelleId = req.query.parcelle;
    const type = req.query.type;

    if (
      !type ||
      typeof type !== "string" ||
      !type.trim()
    ) {
      throw creerErreur(
        "Le type de travail est obligatoire."
      );
    }

    const parcelle = await verifierParcelle(
      req,
      parcelleId
    );

    const nombreTravailleurs =
      calculerTravailleursValide(
        parcelle.superficie,
        parcelle.unite,
        type.trim()
      );

    return res.status(200).json({
      success: true,
      data: {
        parcelle: parcelle._id,
        type: type.trim(),
        superficie: parcelle.superficie,
        unite: parcelle.unite,
        nombreTravailleurs,
        tarifJournalier: 6000,
        montantSalaires:
          nombreTravailleurs * 6000,
      },
    });
  } catch (error) {
    return repondreErreur(
      res,
      error,
      "Erreur lors du calcul des travailleurs."
    );
  }
};
