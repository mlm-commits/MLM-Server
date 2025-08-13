import * as admin from "firebase-admin";
import {
  onDocumentCreated,
  onDocumentDeleted,
} from "firebase-functions/v2/firestore";
import {UserBrokerDoc} from "./types";

const db = admin.firestore();

// When a broker is linked to a user
export const onUserBrokerCreated = onDocumentCreated(
  "userBrokers/{docId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const {userId, brokerId} = snap.data();

    // Get broker info
    const brokerSnap = await db.collection("brokers").doc(brokerId).get();
    if (!brokerSnap.exists) return;

    const broker = brokerSnap.data();

    // Update user's brokersPreview
    const userRef = db.collection("users").doc(userId);
    await userRef.update({
      brokersPreview: admin.firestore.FieldValue.arrayUnion({
        id: brokerId,
        name: broker?.name || "Unknown",
      }),
    });
  }
);

// When a broker is unlinked from a user
export const onUserBrokerDeleted = onDocumentDeleted(
  "userBrokers/{docId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const {userId, brokerId} = snap.data() as UserBrokerDoc;

    const userRef = db.collection("users").doc(userId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) return;

    const preview = (
      userSnap.data()?.brokersPreview || []
    ) as { id: string; name: string }[];
    const updated = preview.filter((b) => b.id !== brokerId);

    await userRef.update({brokersPreview: updated});
  }
);
