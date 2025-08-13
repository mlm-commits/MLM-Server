// handlers/brokers.ts
import {Request, Response} from "express";
import * as admin from "firebase-admin";
import {SecurityClearanceApplication} from "../types";

const db = admin.firestore();

export const addSecurityClearance = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.uid;
    const {securityClearanceApplications} = req.body;

    if (!Array.isArray(securityClearanceApplications) ||
      securityClearanceApplications.length === 0) {
      return res.status(400).json({
        error: "There must be at least one Security clearance application",
      });
    }

    const dbRef = db.collection("securityClearance");
    const timestamp = admin.firestore.FieldValue.serverTimestamp();

    for (const securityClearanceApplication of securityClearanceApplications) {
      // Create security clearance application
      await dbRef.add({
        userId,
        ...securityClearanceApplication,
        createdAt: timestamp,
        status: "pending",
      });
    }

    res.status(207).json({
      success: true,
      message: "Added security clearance applications",
    });
  } catch (error) {
    console.error("Error adding security clearance applications:", error);
    res.status(500).json({
      error: "Failed to add security clearance applications",
    });
  }
};


export const getSecurityClearanceApplications = async (
  req: Request, res: Response
) => {
  try {
    const userId = (req as any).user.uid;
    const secuirtyClearanceSnap = await db
      .collection("securityClearance")
      .where("userId", "==", userId)
      .orderBy("createdAt", "desc")
      .get();

    const securityClearanceApplicationsDocs = secuirtyClearanceSnap.docs;

    const securityClearanceApplications: SecurityClearanceApplication[] =
      securityClearanceApplicationsDocs.map((doc) => {
        const data = doc.data() as SecurityClearanceApplication;
        return {
          ...data,
        };
      });

    res.json(securityClearanceApplications);
  } catch (error) {
    console.error("Error getting security clearance applications:", error);
    res.status(500).json({
      error: "Failed to retrieve security clearance applications",
    });
  }
};
