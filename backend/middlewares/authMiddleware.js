
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Cooperative = require("../models/Cooperative");
const Cultivateur = require("../models/Cultivateur");

const authMiddleware = async (req, res, next) => {
  try {
    // Vérifier la présence du token.
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise.",
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Token manquant.",
      });
    }

    // Vérifier la configuration JWT.
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET est absent du fichier .env.");

      return res.status(500).json({
        success: false,
        message: "Configuration de sécurité indisponible.",
      });
    }

    // Vérifier la signature, l'algorithme et l'expiration.
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    // Vérifier la structure du payload.
    if (
      !decoded ||
      typeof decoded !== "object" ||
      typeof decoded.userId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(decoded.userId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Token invalide.",
      });
    }

    // Récupérer l'utilisateur depuis MongoDB.
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Utilisateur introuvable.",
      });
    }

    // Vérifier le statut du compte utilisateur.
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

      // Vérifier l'existence de la coopérative.
      const cooperative = await Cooperative.findById(
        user.cooperativeId
      );

      if (!cooperative) {
        return res.status(403).json({
          success: false,
          message: "Votre coopérative est introuvable.",
        });
      }

      // Bloquer les accès si la coopérative est suspendue.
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

      // Vérifier que le profil cultivateur est actif.
      if (cultivateur.statut !== "Actif") {
        return res.status(403).json({
          success: false,
          message: "Votre profil cultivateur est inactif.",
        });
      }
    }

    // Mettre l'utilisateur authentifié à disposition des routes.
    req.user = user;

    return next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Token invalide ou expiré.",
      });
    }

    console.error("Erreur authentification :", error.message);

    return res.status(500).json({
      success: false,
      message:
        "Erreur lors de la vérification de l'authentification.",
    });
  }
};

module.exports = authMiddleware;
