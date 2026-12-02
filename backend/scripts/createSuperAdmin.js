
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

const createSuperAdmin = async () => {
  try {
    const {
      SUPER_ADMIN_NOM,
      SUPER_ADMIN_PRENOM,
      SUPER_ADMIN_EMAIL,
      SUPER_ADMIN_PASSWORD,
    } = process.env;

    if (
      !SUPER_ADMIN_NOM ||
      !SUPER_ADMIN_PRENOM ||
      !SUPER_ADMIN_EMAIL ||
      !SUPER_ADMIN_PASSWORD
    ) {
      throw new Error(
        "Les variables SUPER_ADMIN du fichier .env sont incomplètes."
      );
    }

    await connectDB();

    const email = SUPER_ADMIN_EMAIL.trim().toLowerCase();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      console.log("Un utilisateur avec cet email existe déjà.");
      return;
    }

    const hashedPassword = await bcrypt.hash(
      SUPER_ADMIN_PASSWORD,
      12
    );

    const superAdmin = await User.create({
      nom: SUPER_ADMIN_NOM,
      prenom: SUPER_ADMIN_PRENOM,
      email,
      motDePasse: hashedPassword,
      role: "super_admin",
      cooperativeId: null,
      cultivateurId: null,
      statut: "Actif",
      permissions: {
        consulter: true,
        declarer: true,
        modifier: true,
        supprimer: true,
      },
    });

    console.log("Super Administrateur créé avec succès !");
    console.log("Email :", superAdmin.email);
    console.log("Rôle :", superAdmin.role);
    console.log("Statut :", superAdmin.statut);
  } catch (error) {
    console.error(
      "Erreur lors de la création :",
      error.message
    );
  } finally {
    await mongoose.disconnect();
  }
};

createSuperAdmin();
