
const Travail = require("../models/Travail");
const Parcelle = require("../models/Parcelle");
const {
  calculerTravailleurs,
} = require("../utils/calculTravailleurs");

// Vérifier et convertir le nombre de travailleurs
const verifierNombreTravailleurs = (valeur) => {
  const nombre = Number(valeur);

  if (!Number.isFinite(nombre) || nombre < 0) {
    throw new Error("Le nombre de travailleurs doit être un nombre positif ou nul");
  }

  return nombre;
};

// Vérifier si le nombre réel diffère du calcul de référence
const travailleursModifies = (calcule, reel) => {
  return Math.abs(calcule - reel) > 0.001;
};

// Récupérer tous les travaux
exports.getTravaux = async (req, res) => {
  try {
    const travaux = await Travail.find()
      .populate("parcelle", "nom superficie unite localisation")
      .sort({ date: -1 });

    res.status(200).json({
      success: true,
      total: travaux.length,
      data: travaux,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Récupérer un travail par ID
exports.getTravailById = async (req, res) => {
  try {
    const travail = await Travail.findById(req.params.id)
      .populate("parcelle", "nom superficie unite localisation");

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable",
      });
    }

    res.status(200).json({
      success: true,
      data: travail,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Créer un travail
exports.createTravail = async (req, res) => {
  try {
    const {
      parcelle: parcelleId,
      periode,
      type,
      description,
      date,
      tarifJournalier,
      nourritures,
      fraisDeplacement,
      nombreTravailleurs: nombreSaisi,
    } = req.body;

    const parcelle = await Parcelle.findById(parcelleId);

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable",
      });
    }

    // Calcul du nombre de référence selon la superficie et le type
    const nombreCalcule = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      type
    );

    // Utiliser la valeur manuelle si elle est fournie
    const nombreReel =
      nombreSaisi !== undefined && nombreSaisi !== null
        ? verifierNombreTravailleurs(nombreSaisi)
        : nombreCalcule;

    const travail = await Travail.create({
      parcelle: parcelleId,
      periode,
      type,
      description,
      date,
      nombreTravailleursCalcule: nombreCalcule,
      nombreTravailleurs: nombreReel,
      travailleursModifies: travailleursModifies(
        nombreCalcule,
        nombreReel
      ),
      tarifJournalier: tarifJournalier ?? 6000,
      nourritures: nourritures ?? [],
      fraisDeplacement: fraisDeplacement ?? 0,
    });

    res.status(201).json({
      success: true,
      message: "Travail enregistré avec succès",
      data: travail,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Modifier un travail
exports.updateTravail = async (req, res) => {
  try {
    const travail = await Travail.findById(req.params.id);

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable",
      });
    }

    const parcelleId = req.body.parcelle || travail.parcelle;
    const type = req.body.type || travail.type;

    const parcelle = await Parcelle.findById(parcelleId);

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable",
      });
    }

    // Recalculer le nombre de référence
    const nombreCalcule = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      type
    );

    const parcelleChangee =
      parcelleId.toString() !== travail.parcelle.toString();

    const typeChange = type !== travail.type;

    const calculAActualiser = parcelleChangee || typeChange;

    let nombreReel;

    if (
      Object.prototype.hasOwnProperty.call(
        req.body,
        "nombreTravailleurs"
      )
    ) {
      // Le responsable a saisi un nouveau nombre
      nombreReel = verifierNombreTravailleurs(
        req.body.nombreTravailleurs
      );
    } else if (calculAActualiser) {
      // Nouvelle parcelle ou nouveau type : reprendre le calcul automatique
      nombreReel = nombreCalcule;
    } else {
      // Modification ordinaire : conserver le nombre déjà enregistré
      nombreReel = travail.nombreTravailleurs;
    }

    // Mettre à jour les informations autorisées
    travail.parcelle = parcelleId;
    travail.periode = req.body.periode ?? travail.periode;
    travail.type = type;
    travail.description = req.body.description ?? travail.description;
    travail.date = req.body.date ?? travail.date;

    travail.nombreTravailleursCalcule = nombreCalcule;
    travail.nombreTravailleurs = nombreReel;
    travail.travailleursModifies = travailleursModifies(
      nombreCalcule,
      nombreReel
    );

    travail.tarifJournalier =
      req.body.tarifJournalier ?? travail.tarifJournalier;

    travail.nourritures =
      req.body.nourritures ?? travail.nourritures;

    travail.fraisDeplacement =
      req.body.fraisDeplacement ?? travail.fraisDeplacement;

    await travail.save();

    res.status(200).json({
      success: true,
      message: "Travail modifié avec succès",
      data: travail,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Supprimer un travail
exports.deleteTravail = async (req, res) => {
  try {
    const travail = await Travail.findByIdAndDelete(req.params.id);

    if (!travail) {
      return res.status(404).json({
        success: false,
        message: "Travail introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Travail supprimé avec succès",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Prévisualiser le nombre de travailleurs avant enregistrement
exports.calculerTravail = async (req, res) => {
  try {
    const { parcelle: parcelleId, type } = req.query;

    if (!parcelleId || !type) {
      return res.status(400).json({
        success: false,
        message: "La parcelle et le type de travail sont obligatoires",
      });
    }

    const parcelle = await Parcelle.findById(parcelleId);

    if (!parcelle) {
      return res.status(404).json({
        success: false,
        message: "Parcelle introuvable",
      });
    }

    const nombreTravailleurs = calculerTravailleurs(
      parcelle.superficie,
      parcelle.unite,
      type
    );

    const tarifJournalier = 6000;

    res.status(200).json({
      success: true,
      data: {
        parcelle: parcelle._id,
        superficie: parcelle.superficie,
        unite: parcelle.unite,
        type,
        nombreTravailleurs,
        tarifJournalier,
        montantSalaires: nombreTravailleurs * tarifJournalier,
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
