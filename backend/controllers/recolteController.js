
const Recolte = require("../models/Recolte");

// Récupérer toutes les récoltes
exports.getRecoltes = async (req, res) => {
  try {
    const recoltes = await Recolte.find()
      .populate("cultivateur", "nom prenom telephone")
      .populate("parcelle", "nom superficie unite localisation")
      .populate("campagne", "nom annee")
      .sort({ dateRecolte: -1 });

    res.status(200).json({
      success: true,
      total: recoltes.length,
      data: recoltes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des récoltes",
      error: error.message,
    });
  }
};

// Récupérer une récolte par son ID
exports.getRecolteById = async (req, res) => {
  try {
    const recolte = await Recolte.findById(req.params.id)
      .populate("cultivateur", "nom prenom telephone")
      .populate("parcelle", "nom superficie unite localisation")
      .populate("campagne", "nom annee");

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable",
      });
    }

    res.status(200).json({
      success: true,
      data: recolte,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération de la récolte",
      error: error.message,
    });
  }
};

// Créer une récolte
exports.createRecolte = async (req, res) => {
  try {
    const recolte = await Recolte.create(req.body);

    const recolteComplete = await Recolte.findById(recolte._id)
      .populate("cultivateur", "nom prenom telephone")
      .populate("parcelle", "nom superficie unite localisation")
      .populate("campagne", "nom annee");

    res.status(201).json({
      success: true,
      message: "Récolte créée avec succès",
      data: recolteComplete,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la création de la récolte",
      error: error.message,
    });
  }
};

// Modifier une récolte
exports.updateRecolte = async (req, res) => {
  try {
    const recolte = await Recolte.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    )
      .populate("cultivateur", "nom prenom telephone")
      .populate("parcelle", "nom superficie unite localisation")
      .populate("campagne", "nom annee");

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Récolte modifiée avec succès",
      data: recolte,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la modification de la récolte",
      error: error.message,
    });
  }
};

// Supprimer une récolte
exports.deleteRecolte = async (req, res) => {
  try {
    const recolte = await Recolte.findByIdAndDelete(req.params.id);

    if (!recolte) {
      return res.status(404).json({
        success: false,
        message: "Récolte introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Récolte supprimée avec succès",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de la récolte",
      error: error.message,
    });
  }
};
