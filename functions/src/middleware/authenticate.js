"use strict";
exports.__esModule = true;
exports.authenticate = void 0;
const admin = require("firebase-admin");
const authenticate = function(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({error: "Unauthorized: No token provided"});
    return;
  }
  const idToken = authHeader.split("Bearer ")[1];
  admin
    .auth()
    .verifyIdToken(idToken)
    .then(function(decodedToken) {
      req.user = decodedToken;
      next();
    })["catch"](function(error) {
      console.error("Authentication error:", error);
      res.status(401).json({error: "Unauthorized -Invalid token"});
    });
};
exports.authenticate = authenticate;
