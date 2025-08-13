// src/middleware/authenticate.ts
import {Request, Response, NextFunction} from "express";
import * as admin from "firebase-admin";

export const authenticate = (
  req: Request, res: Response, next: NextFunction
): void => {
  const authHeader = req.headers.authorization;
  console.log(authHeader);
  console.log("heeee auth");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({error: "Unauthorized: No token provided"});
    return;
  }

  const idToken = authHeader.split("Bearer ")[1];

  admin
    .auth()
    .verifyIdToken(idToken)
    .then((decodedToken) => {
      (req as any).user = decodedToken;
      next();
    })
    .catch((error) => {
      console.error("Authentication error:", error);
      res.status(401).json({error: "Unauthorized -Invalid token"});
    });
};
