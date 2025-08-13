// src/types.ts

export type DayStatus = "available" | "booked" | "unavailable";

export interface Property {
  name: string;
  location: string;
  price: number;
  image: string;
  ownerId: string;
  createdAt: FirebaseFirestore.Timestamp;
}

export type SecurityClearanceApplication = {
  createdAt: FirebaseFirestore.Timestamp;
  documents: Array<string>;
  id: string;
  name: string;
  status: string;
  type: string;
  userId: string;
}

export type User = {
  createdAt: FirebaseFirestore.Timestamp;
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  phone: string;
  uid: string;
}

export interface CalendarEntry {
  date: string; // format YYYY-MM-DD
  price: number;
  status: DayStatus;
}

export type UserBrokerDoc = {
  userId: string;
  brokerId: string;
};

export type Broker = {
  name: string;
  company?: string;
  phone?: string;
  email?: string;
  // Add any other broker fields you use
};

export type LinkedUserResponse = {
  brokerId: string;
  status: string;
  message?: string
};

export type UserBroker = {
  userId: string;
  brokerId: string;
};

export type ValidationData = {
  email: string;
  code: string;
  expiry: FirebaseFirestore.Timestamp;
};


/*
// types/express/index.d.ts
import 'express';

declare module 'express' {
  interface Request {
    user?: admin.auth.DecodedIdToken;
  }
}
*/
