// handlers/brokers.ts
import {Request, Response} from "express";
import * as admin from "firebase-admin";
import {UserBroker, Broker, LinkedUserResponse} from "../types";

const db = admin.firestore();

const brokerConverter: FirebaseFirestore.FirestoreDataConverter<Broker> = {
  toFirestore(broker: Broker): FirebaseFirestore.DocumentData {
    return broker;
  },
  fromFirestore(
    snapshot: FirebaseFirestore.QueryDocumentSnapshot
  ): Broker {
    return snapshot.data() as Broker;
  },
};

export const addBroker = async (req: Request, res: Response) => {
  try {
    const {name, email, phone} = req.body;
    if (!name || !email || !phone) {
      return res.status(400).json({error: "Missing broker fields"});
    }

    const brokerDoc = await db.collection("brokers").add({
      name,
      email,
      phone,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.status(201).json({id: brokerDoc.id, name, email, phone});
  } catch (error) {
    console.error("Error adding broker:", error);
    res.status(500).json({error: "Failed to add broker"});
  }
};

export const searchBrokers = async (req: Request, res: Response) => {
  try {
    const {search} = req.query;
    if (!search || typeof search !== "string") {
      return res.status(400).json({error: "Missing or invalid search query"});
    }

    const keyword = search.toLowerCase();

    const snapshot = await admin
      .firestore()
      .collection("users")
      .withConverter(brokerConverter)
      .get();

    const matched = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
        };
      })
      .filter((broker) => {
        const fields = [
          broker.name,
          broker.email,
          broker.phone,
        ].map((f) => (f ?? "").toLowerCase());

        return fields.some((f) => f.includes(keyword));
      });

    res.json(matched);
  } catch (error) {
    console.error("Error searching brokers:", error);
    res.status(500).json({error: "Failed to search brokers"});
  }
};

export const linkBrokerToUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.uid;
    const {brokerIds} = req.body;

    if (!Array.isArray(brokerIds) || brokerIds.length === 0) {
      return res.status(400).json({
        error: "brokerIds must be a non-empty array",
      });
    }

    const dbRef = db.collection("users");
    const userBrokersRef = db.collection("userBrokers");
    const timestamp = admin.firestore.FieldValue.serverTimestamp();

    const results: LinkedUserResponse[] = [];

    for (const brokerId of brokerIds) {
      try {
        // Check if broker exists
        const brokerDoc = await dbRef.doc(brokerId).get();
        if (!brokerDoc.exists) {
          results.push({
            brokerId, status: "failed", message: "Broker not found",
          });
          continue;
        }

        // Check for existing link
        const existing = await userBrokersRef
          .where("userId", "==", userId)
          .where("brokerId", "==", brokerId)
          .limit(1)
          .get();

        if (!existing.empty) {
          results.push({
            brokerId, status: "skipped", message: "Already linked",
          });
          continue;
        }

        // Create link
        await userBrokersRef.add({
          userId,
          brokerId,
          linkedAt: timestamp,
        });

        results.push({brokerId, status: "linked"});
      } catch (err) {
        results.push({
          brokerId, status: "error", message: (err as Error).message,
        });
      }
    }

    res.status(207).json({
      success: true,
      message: "Processed broker linking",
      results,
    });
  } catch (error) {
    console.error("Error linking brokers to user:", error);
    res.status(500).json({error: "Failed to link brokers to user"});
  }
};


export const getUserBrokers = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.uid;
    // Step 1: Get brokerIds from userBrokers
    const userBrokersSnap = await admin
      .firestore()
      .collection("userBrokers")
      .where("userId", "==", userId)
      .get();

    const brokerIds: string[] = userBrokersSnap.docs.map(
      (doc) => (doc.data() as UserBroker).brokerId
    );

    if (brokerIds.length === 0) {
      return res.json([]);
    }

    // Step 2: Batch get brokers in chunks of 10
    const chunks = chunkArray(brokerIds, 10);
    const brokerDocs: FirebaseFirestore.QueryDocumentSnapshot<Broker>[] = [];

    for (const chunk of chunks) {
      const snap = await admin
        .firestore()
        .collection("users")
        .withConverter(brokerConverter)
        .where(admin.firestore.FieldPath.documentId(), "in", chunk)
        .get();
      brokerDocs.push(...snap.docs);
    }

    const brokers: (Broker & { id: string })[] = brokerDocs.map((doc) => ({
      id: doc.id,
      ...(doc.data() ),
    }));

    res.json(brokers);
  } catch (error) {
    console.error("Error getting user brokers:", error);
    res.status(500).json({error: "Failed to retrieve user brokers"});
  }
};

export const unlinkBrokerFromUser = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.uid;
    const {brokerId} = req.params;

    if (!brokerId) {
      return res.status(400).json({error: "Missing brokerId in URL"});
    }

    // Find the user-broker link
    const snapshot = await db.collection("userBrokers")
      .where("userId", "==", userId)
      .where("brokerId", "==", brokerId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({error: "Broker not linked to user"});
    }

    // Delete the link document
    await snapshot.docs[0].ref.delete();

    res.json({success: true, message: "Broker unlinked from user"});
  } catch (error) {
    console.error("Error unlinking broker from user:", error);
    res.status(500).json({error: "Failed to unlink broker from user"});
  }
};

export const updateUserBrokerMetadata = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.uid;
    const {brokerId} = req.params;
    const metadata = req.body;

    if (!brokerId || !metadata || typeof metadata !== "object") {
      return res.status(400).json({error: "Invalid brokerId or body"});
    }

    const snapshot = await db.collection("userBrokers")
      .where("userId", "==", userId)
      .where("brokerId", "==", brokerId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({error: "Broker not linked to user"});
    }

    const ref = snapshot.docs[0].ref;

    await ref.update({
      ...metadata,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.json({success: true, message: "User-broker metadata updated"});
  } catch (error) {
    console.error("Error updating broker metadata:", error);
    res.status(500).json({error: "Failed to update broker metadata"});
  }
};

// Helper
const chunkArray = <T>(arr: T[], size: number): T[][] => {
  return Array.from({length: Math.ceil(arr.length / size)}, (_, i) =>
    arr.slice(i * size, i * size + size)
  );
};
