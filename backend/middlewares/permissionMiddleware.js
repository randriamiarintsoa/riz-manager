
const authorizePermission = (permission) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentification requise.",
        });
      }

      const permissionsAutorisees = [
        "consulter",
        "declarer",
        "modifier",
        "supprimer",
      ];

      // Vérifier que la permission demandée existe.
      if (!permissionsAutorisees.includes(permission)) {
        return res.status(500).json({
          success: false,
          message: "Permission non reconnue.",
        });
      }

      // Le Super Administrateur possède tous les droits.
      if (req.user.role === "super_admin") {
        return next();
      }

      // Vérifier les rôles autorisés.
      const rolesAutorises = [
        "admin",
        "gestionnaire",
        "comptable",
        "cultivateur",
      ];

      if (!rolesAutorises.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Rôle non autorisé.",
        });
      }

      // Le cultivateur possède uniquement le droit de consultation.
      if (
        req.user.role === "cultivateur" &&
        permission !== "consulter"
      ) {
        return res.status(403).json({
          success: false,
          message:
            "Les cultivateurs ne sont pas autorisés à effectuer cette opération.",
        });
      }

      // Vérifier la permission personnalisée depuis MongoDB.
      if (req.user.permissions?.[permission] !== true) {
        return res.status(403).json({
          success: false,
          message: "Vous n'avez pas l'autorisation nécessaire.",
        });
      }

      return next();
    } catch (error) {
      console.error(
        "Erreur vérification permissions :",
        error.message
      );

      return res.status(500).json({
        success: false,
        message: "Erreur lors de la vérification des permissions.",
      });
    }
  };
};

module.exports = authorizePermission;
