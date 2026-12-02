
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Cooperative = require("../models/Cooperative");
const Cultivateur = require("../models/Cultivateur");

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token manquant.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Utilisateur introuvable.",
      });
    }

    if (user.statut !== "Actif") {
      return res.status(403).json({
        success: false,
        message: "Ce compte n'est pas actif.",
      });
    }

    // Le Super Admin n'appartient à aucune coopérative.
    if (user.role !== "super_admin") {
      if (!user.cooperativeId) {
        return res.status(403).json({
          success: false,
          message: "Aucune coopérative associée à votre compte.",
        });
      }

      const cooperative = await Cooperative.findById(
        user.cooperativeId
      );

      if (!cooperative) {
        return res.status(403).json({
          success: false,
          message: "Votre coopérative est introuvable.",
        });
      }

      if (cooperative.statut !== "Active") {
        return res.status(403).json({
          success: false,
          message: "Votre coopérative est suspendue.",
        });
      }
    }

    // Vérifier le profil associé aux comptes cultivateurs.
    if (user.role === "cultivateur") {
      if (!user.cultivateurId) {
        return res.status(403).json({
          success: false,
          message: "Aucun profil cultivateur associé à votre compte.",
        });
      }

      const cultivateur = await Cultivateur.findOne({
        _id: user.cultivateurId,
        cooperativeId: user.cooperativeId,
      });

      if (!cultivateur) {
        return res.status(403).json({
          success: false,
          message:
            "Votre profil cultivateur est introuvable ou n'appartient pas à votre coopérative.",
        });
      }
    }

    req.user = user;

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token invalide ou expiré.",
      });
    }

    console.error("Erreur authentification :", error.message);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la vérification de l'authentification.",
    });
  }
};

module.exports = authMiddleware;
