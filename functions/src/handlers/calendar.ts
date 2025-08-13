import {Request, Response} from "express";
import * as admin from "firebase-admin";

const db = admin.firestore();

export const getAvailability = async (req: Request, res: Response) => {
  try {
    const {propertyId} = req.params;

    const snapshot = await db
      .collection("properties")
      .doc(propertyId)
      .collection("calendar")
      .get();

    const overrides = snapshot.docs.map((doc) => ({
      id: doc.id, // date string
      ...doc.data(),
    }));

    res.json(overrides); // only days with custom statuses
  } catch (error) {
    console.error("Error fetching availability:", error);
    res.status(500).json({error: "Failed to fetch availability"});
  }
};

export const updateAvailability = async (
  req: Request,
  res: Response
) => {
  try {
    const {propertyId} = req.params;
    // const {date, rangeStart, rangeEnd, status, price} = req.body;
    const {user} = req as any;

    if (!user?.uid) {
      return res.status(401).json({error: "Unauthorized"});
    }

    /*
    if (status && !["available", "booked", "unavailable"].includes(status)) {
      return res.status(400).json({error: "Invalid status"});
    }
    */

    const docRef = admin.firestore().collection("properties").doc(propertyId);
    const propertySnap = await docRef.get();

    if (!propertySnap.exists) {
      return res.status(404).json({error: "Property not found"});
    }

    const propertyData = propertySnap.data();
    const ownerId = propertyData?.ownerId;
    const userId = user.uid;

    const isOwner = userId === ownerId;

    let isBroker = false;
    if (!isOwner) {
      const brokerSnap = await admin
        .firestore()
        .collection("userBrokers")
        .where("userId", "==", ownerId)
        .where("brokerId", "==", userId)
        .limit(1)
        .get();
      isBroker = !brokerSnap.empty;
    }

    if (!isOwner && !isBroker) {
      return res.status(403).json({error: "Forbidden"});
    }

    const calendarRef = docRef.collection("calendar");

    // 🗓 Feature 1: Book a date range
    if (req.body.rangeStart && req.body.rangeEnd) {
      const start = new Date(req.body.rangeStart);
      const end = new Date(req.body.rangeEnd);

      if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
        return res.status(400).json({error: "Invalid date range"});
      }

      // Step 1: Generate date keys (YYYY-MM-DD)
      const datesToBook: string[] = [];
      const current = new Date(start);
      while (current <= end) {
        datesToBook.push(current.toISOString().slice(0, 10));
        current.setDate(current.getDate() + 1);
      }

      // Step 2: Fetch all existing docs in the range
      // using individual gets (supports any size)
      const existingDocsSnapshots = await Promise.all(
        datesToBook.map((date) => calendarRef.doc(date).get())
      );

      // Step 3: Filter out booked dates
      const batch = admin.firestore().batch();
      const bookedDates: string[] = [];

      for (let i = 0; i < existingDocsSnapshots.length; i++) {
        const snapshot = existingDocsSnapshots[i];
        const date = datesToBook[i];

        const data = snapshot.exists ? snapshot.data() : {};
        const status = data?.status;

        // Book only if not already booked
        if (status !== "booked") {
          const ref = calendarRef.doc(date);
          // batch.set(ref, {status: "booked"}, {merge: true});
          batch.set(ref, {
            status: "booked",
            bookedBy: userId,
          }, {merge: true});
          bookedDates.push(date);
        }
      }

      // Step 4: Commit if at least one date was booked
      if (bookedDates.length === 0) {
        return res.status(409).json({
          message: "No available dates to book in the selected range.",
        });
      }

      await batch.commit();

      return res.json({
        message: "Dates booked",
        bookedDates,
        rangeStart: req.body.rangeStart,
        rangeEnd: req.body.rangeEnd,
      });
    }

    // 🗓 Feature 2: Update a single date
    /*
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({error: "Invalid or missing date format"});
    }
    */

    const update: any = {};
    if (req.body.status) update.status = req.body.status;
    if (req.body.price !== undefined) update.price = req.body.price;

    await calendarRef.doc(req.body.date).set(update, {merge: true});

    return res.json({
      message: "Availability updated",
      date: req.body.date,
      ...update,
    });
  } catch (error) {
    console.error("Update availability error:", error);
    return res.status(500).json({error: "Internal server error"});
  }
};

