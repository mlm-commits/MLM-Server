import {Request, Response} from "express";
import * as admin from "firebase-admin";
import {Property} from "../types";
// import {v4 as uuidv4} from "uuid";
// import multer from "multer";
// import path from "path";
// import {getStorage} from "firebase-admin/storage";

// Multer config (to handle multipart/form-data)
/*
const storage = multer.memoryStorage();
export const upload = multer({storage});
*/

const db = admin.firestore();

/*
export const getProperties = async (_: Request, res: Response) => {
  try {
    const snapshot = await db.collection("properties")
      // .orderBy("createdAt", "desc")
      .get();
    const properties = snapshot.docs.map((doc) => ({
      id: doc.id, ...doc.data(),
    }));
    console.log("Fetched properties:", properties);
    res.json(properties);
  } catch (error) {
    console.error("Error fetching properties:", error);
    res.status(500).json({error: `Failed to fetch properties: ${error}`});
  }
};
*/

/*
export const getProperties = async (req: Request, res: Response) => {
  try {
    const {user} = req as any;
    const userId = user?.uid;
    if (!userId) return res.status(401).json({error: "Unauthorized"});

    // Get brokerIds linked to the user from the userBrokers collection
    const brokerLinksSnapshot = await db
      .collection("userBrokers")
      .where("userId", "==", userId)
      .get();

    const brokerIds = brokerLinksSnapshot.docs.map(
      (doc) => doc.data().brokerId as string
    );

    const ownerIds = [userId, ...brokerIds];

    // Firestore supports a maximum of 10 elements in 'in' queries
    const chunks: string[][] = [];
    for (let i = 0; i < ownerIds.length; i += 10) {
      chunks.push(ownerIds.slice(i, i + 10));
    }

    const results: FirebaseFirestore.QueryDocumentSnapshot<
      FirebaseFirestore.DocumentData
    >[] = [];
    for (const chunk of chunks) {
      const snapshot = await db
        .collection("properties")
        .where("ownerId", "in", chunk)
        .get();
      results.push(...snapshot.docs);
    }

    const properties: Property[] = results.map((doc) => {
      const data = doc.data() as Property;
      return {
        id: doc.id,
        ...data,
      };
    });

    res.json(properties);
  } catch (error) {
    console.error("Error fetching properties:", error);
    res.status(500).json({error: `Failed to fetch properties: ${error}`});
  }
};
*/


export const addProperty = async (req: Request, res: Response) => {
  const {user} = req as any;
  console.log("req", req);
  const data = req.body.data;

  try {
    /*
    // assuming data comes as a JSON string
    const files = (req as any).files as Express.Multer.File[];
    console.log("files", files);
    console.log("data", data);
    const imageUrls: string[] = [];

    // Upload each file to Firebase Storage
    for (const file of files) {
      console.log("file", file);
      const bucket = getStorage().bucket();
      const ext = path.extname(file.originalname);
      const fileName = `properties/${uuidv4()}${ext}`;
      const fileRef = bucket.file(fileName);

      await fileRef.save(file.buffer, {
        metadata: {
          contentType: file.mimetype,
        },
      });

      // Make URL accessible
      await fileRef.makePublic();
      imageUrls.push(fileRef.publicUrl());
    }

    console.log(imageUrls);
    */

    const newProperty = {
      ...data,
      ownerId: user.uid,
      // images: imageUrls,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const ref = await admin.firestore()
      .collection("properties")
      .add(newProperty);
    res.json({id: ref.id, ...newProperty});
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({error: "Failed to add property"});
  }
};

/*
export const addProperty = async (req: Request, res: Response) => {
  const { user } = req as any;
  const data = req.body;

  try {
    const newProperty = {
      ...data,
      ownerId: user.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const ref = await db.collection("properties").add(newProperty);
    res.status(201).json({ id: ref.id, ...newProperty });
  } catch (error) {
    console.error('Error adding property:', error);
    res.status(500).json({ error: 'Failed to add property' });
  }
};
*/

export const getProperties = async (req: Request, res: Response) => {
  try {
    const {user} = req as any;
    const userId = user?.uid;
    if (!userId) return res.status(401).json({error: "Unauthorized"});

    // 1. Get all owners where current user is broker
    const brokerSnap = await db
      .collection("userBrokers")
      .where("brokerId", "==", userId)
      .get();

    const ownerIds = brokerSnap.docs.map((doc) => doc.data().userId as string);

    // 2. Add current user (to get their own properties too)
    ownerIds.push(userId);

    // 3. Split into chunks of max 10 (Firestore `in` query limit)
    const chunks: string[][] = [];
    for (let i = 0; i < ownerIds.length; i += 10) {
      chunks.push(ownerIds.slice(i, i + 10));
    }

    // 4. Query all properties where ownerId is in one of those chunks
    const results: FirebaseFirestore.QueryDocumentSnapshot<
      FirebaseFirestore.DocumentData
    >[] = [];

    for (const chunk of chunks) {
      const snapshot = await db
        .collection("properties")
        .where("ownerId", "in", chunk)
        .get();
      results.push(...snapshot.docs);
    }

    // 5. Map and return properties
    const properties: Property[] = results.map((doc) => {
      const data = doc.data() as Property;
      return {
        id: doc.id,
        ...data,
      };
    });

    res.json(properties);
  } catch (error) {
    console.error("Error fetching properties:", error);
    res.status(500).json({error: `Failed to fetch properties: ${error}`});
  }
};

export const updateProperty = async (
  req: Request, res: Response
): Promise<void> => {
  try {
    const {id} = req.params;
    const {user} = req as any;

    const docRef = db.collection("properties").doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({error: "Not found"});
      return;
    }

    if (doc.data()?.ownerId !== user.uid) {
      res.status(403).json({error: "Forbidden"});
      return;
    }

    await docRef.update(req.body);
    res.json({id, ...req.body});
  } catch (error) {
    console.error("Update failed:", error);
    res.status(500).json({error: "Internal server error"});
  }
};

export const deleteProperty = async (
  req: Request, res: Response
): Promise<void> => {
  try {
    const {id} = req.params;
    const {user} = req as any;

    const docRef = db.collection("properties").doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({error: "Not found"});
      return;
    }

    if (doc.data()?.ownerId !== user.uid) {
      res.status(403).json({error: "Forbidden"});
      return;
    }

    await docRef.delete();
    res.status(204).end();
  } catch (error) {
    console.error("Delete failed:", error);
    res.status(500).json({error: "Internal server error"});
  }
};
