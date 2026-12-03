const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const login = async (req, res) => {
  try {
    const { email, motDePasse } = req.body;

    // Vérifier les champs obligatoires.
    if (!email || !motDePasse) {
      return res.status(400).json({
        success: false,
        message: "Email et mot de passe obligatoires.",
      });
    }

    // Vérifier le format des données reçues.
    if (
      typeof email !== "string" ||
      typeof motDePasse !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Format des identifiants invalide.",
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

    // Rechercher l'utilisateur.
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+motDePasse");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email ou mot de passe incorrect.",
      });
    }

    // Vérifier le statut du compte.
    if (user.statut !== "Actif") {
      return res.status(403).json({
        success: false,
        message: "Votre compte n'est pas encore actif.",
      });
    }

    // Vérifier le mot de passe.
    const passwordIsValid = await bcrypt.compare(
      motDePasse,
      user.motDePasse
    );

    if (!passwordIsValid) {
      return res.status(401).json({
        success: false,
        message: "Email ou mot de passe incorrect.",
      });
    }

    // Générer le token JWT.
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        cooperativeId: user.cooperativeId,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "8h",
        algorithm: "HS256",
      }
    );

    // Retourner les informations utilisateur sans le mot de passe.
    return res.status(200).json({
      success: true,
      message: "Connexion réussie.",
      token,
      user: {
        id: user._id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        cooperativeId: user.cooperativeId,
        cultivateurId: user.cultivateurId,
        permissions: user.permissions,
      },
    });
  } catch (error) {
    console.error("Erreur connexion :", error.message);

    return res.status(500).json({
      success: false,
      message: "Erreur lors de la connexion.",
    });
  }
};

// Récupérer le profil de l'utilisateur authentifié.
const getMe = async (req, res) => {
  try {
    const user = req.user;

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        role: user.role,
        cooperativeId: user.cooperativeId,
        cultivateurId: user.cultivateurId,
        permissions: user.permissions,
        statut: user.statut,
      },
    });
  } catch (error) {
    console.error("Erreur récupération profil :", error.message);

    return res.status(500).json({
      success: false,
      message: "Impossible de récupérer le profil utilisateur.",
    });
  }
};

module.exports = {
  login,
  getMe,
};
