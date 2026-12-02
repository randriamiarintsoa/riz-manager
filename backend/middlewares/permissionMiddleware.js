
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

      // Vérifier la permission personnalisée de l'utilisateur.
      if (!req.user.permissions?.[permission]) {
        return res.status(403).json({
          success: false,
          message: "Vous n'avez pas l'autorisation nécessaire.",
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Erreur lors de la vérification des permissions.",
      });
    }
  };
};

module.exports = authorizePermission;
