/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {ServiceAccount} from "firebase-admin";
import {onRequest} from "firebase-functions/v2/https";
// import * as logger from "firebase-functions/logger";

import * as admin from "firebase-admin";

import express from "express";
import cors from "cors";

import serviceAccount from
  "./mlm-property-firebase-adminsdk-fbsvc-01b956372d.json";

// Initialize Firebase Admin once at the top of your file
admin.initializeApp({
  // Or use service account
  credential: admin.credential.cert(serviceAccount as ServiceAccount),
});

const app = express();

import {
  getProperties,
  addProperty,
  updateProperty,
  deleteProperty,
} from "./handlers/properties";

import {
  getAvailability,
  updateAvailability,
} from "./handlers/calendar";

import {authenticate} from "./middleware/authenticate";
import {authRouter} from "./handlers/auth";
import {
  addBroker,
  getUserBrokers,
  linkBrokerToUser,
  searchBrokers,
  unlinkBrokerFromUser,
  updateUserBrokerMetadata,
} from "./handlers/brokers";
import {
  addSecurityClearance,
  getSecurityClearanceApplications,
} from "./handlers/securityClearance";

app.use(cors({origin: true}));
app.use(express.json());
// app.use(express.json({limit: "10mb"}));
// app.use(express.urlencoded({extended: true, limit: "10mb"}));


// Auth routes (no auth required here)
app.use("/auth", authRouter);

app.get("/properties", authenticate, getProperties);
app.post(
  "/properties",
  authenticate,
  addProperty
);
app.put("/properties/:id", authenticate, updateProperty);
app.delete("/properties/:id", authenticate, deleteProperty);

app.get("/properties/calendar/:propertyId", authenticate, getAvailability);
app.put(
  "/properties/calendar/:propertyId",
  authenticate,
  updateAvailability)
;

app.post("/brokers", authenticate, addBroker);
app.get("/brokers", authenticate, searchBrokers);
app.post("/brokers/user-brokers", authenticate, linkBrokerToUser);
app.get("/brokers/user-brokers", authenticate, getUserBrokers);
app.delete("/brokers/user-brokers/:brokerId",
  authenticate,
  unlinkBrokerFromUser
);
app.patch("/user-brokers/:brokerId", authenticate, updateUserBrokerMetadata);

app.post("/security-clearance", authenticate, addSecurityClearance);
app.get(
  "/security-clearance",
  authenticate,
  getSecurityClearanceApplications
);

export const api = onRequest(app);

// 👇 Import and re-export Firestore triggers
// export {onUserBrokerCreated, onUserBrokerDeleted} from "./firestoreTriggers";

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

// export const helloWorld = onRequest((request, response) => {
//   logger.info("Hello logs!", {structuredData: true});
//   response.send("Hello from Firebase!");
// });
