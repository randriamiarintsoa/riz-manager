
const Vente = require("../models/Vente");

// Récupérer toutes les ventes
exports.getVentes = async (req, res) => {
  try {
    const ventes = await Vente.find()
      .populate("cultivateur", "nom prenom telephone")
      .populate("recolte", "dateRecolte quantite unite qualite")
      .sort({ dateVente: -1 });

    res.status(200).json({
      success: true,
      total: ventes.length,
      data: ventes,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des ventes",
      error: error.message,
    });
  }
};

// Récupérer une vente par ID
exports.getVenteById = async (req, res) => {
  try {
    const vente = await Vente.findById(req.params.id)
      .populate("cultivateur", "nom prenom telephone")
      .populate("recolte", "dateRecolte quantite unite qualite");

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable",
      });
    }

    res.status(200).json({
      success: true,
      data: vente,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération de la vente",
      error: error.message,
    });
  }
};

// Créer une vente
exports.createVente = async (req, res) => {
  try {
    const vente = await Vente.create(req.body);

    const venteComplete = await Vente.findById(vente._id)
      .populate("cultivateur", "nom prenom telephone")
      .populate("recolte", "dateRecolte quantite unite qualite");

    res.status(201).json({
      success: true,
      message: "Vente créée avec succès",
      data: venteComplete,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la création de la vente",
      error: error.message,
    });
  }
};

// Modifier une vente
exports.updateVente = async (req, res) => {
  try {
    const vente = await Vente.findById(req.params.id);

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable",
      });
    }

    vente.set(req.body);
    await vente.save();

    const venteComplete = await Vente.findById(vente._id)
      .populate("cultivateur", "nom prenom telephone")
      .populate("recolte", "dateRecolte quantite unite qualite");

    res.status(200).json({
      success: true,
      message: "Vente modifiée avec succès",
      data: venteComplete,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Erreur lors de la modification de la vente",
      error: error.message,
    });
  }
};

// Supprimer une vente
exports.deleteVente = async (req, res) => {
  try {
    const vente = await Vente.findByIdAndDelete(req.params.id);

    if (!vente) {
      return res.status(404).json({
        success: false,
        message: "Vente introuvable",
      });
    }

    res.status(200).json({
      success: true,
      message: "Vente supprimée avec succès",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la suppression de la vente",
      error: error.message,
    });
  }
};
