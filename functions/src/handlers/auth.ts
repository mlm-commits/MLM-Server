// src/middleware/authenticate.ts


// import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import {Router, Request, Response} from "express";
import * as nodemailer from "nodemailer";
import {ValidationData} from "../types";

// eslint-disable-next-line new-cap
const authRouter = Router();
const auth = admin.auth();
const db = admin.firestore();

const transporter = nodemailer.createTransport({
  pool: true,
  //host: "smtpout.secureserver.net", -- old
  host: 'smtp.gmail.com',
  port: 465,
  secure: true, // use TLS
  requireTLS: true,
  auth: {
    user: "no-reply@mlifeservices.com",
    pass: "6dRe6bJ*j*ZU9gJ*",
    // pass: "uwer bqzq urlr yhdw"
  },
});

const sendEmail = async (
  emailData: { email: string; subject: string; text: string; link?: string}
) => {
  const {email, subject, text} = emailData;
  const link = emailData?.link ?? "test.com";
  const mailOptions = {
    from: "OaScript <noreply@oascript.com>",
    to: email,
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Welcome!</h2>
        <p>Hi ${email},</p>
        <p>
          You have requested a verification code to change your password.
          ${text}
        </p>
        <p>This code will expire in 10 minutes.</p>
        <hr />
        <small>
          If you didn’t request this, you can safely ignore this email.
        </small>
      </div>
    `,
    text: `Welcome! Please verify your email: ${link}`,
  };

  await transporter.sendMail(mailOptions);
};

/*

// Email transporter (using SendGrid SMTP example)
const transporter = nodemailer.createTransport({
  service: "SendGrid",
  auth: {
    user: functions.config().sendgrid.user,
    pass: functions.config().sendgrid.key,
  },
});

const sendVerificationEmail = async (email: string, link: string) => {
  const mailOptions = {
    from: "noreply@property-app.com",
    to: email,
    subject: "Verify your email",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Welcome to Property app!</h2>
        <p>Hi ${email},</p>
        <p>
          Thank you for signing up.
          Please verify your email address by clicking the link below:
        </p>
        <p><a href="${link}" style="color: #4CAF50;">Verify My Email</a></p>
        <p>This link will expire in 1 hour.</p>
        <hr />
        <small>
          If you didn’t request this, you can safely ignore this email.
        </small>
      </div>
    `,
    text: `Welcome! Please verify your email: ${link}`,
  };

  await transporter.sendMail(mailOptions);
};

*/

// Middleware to authenticate user

// Register
authRouter.post("/register", async (req: Request, res: Response) => {
  console.log(req.body.data);
  const {email, password, fName, lName, phone, gender} = req.body.data;

  try {
    const userRecord = await auth.createUser({
      email, password, displayName: `${fName} ${lName}`,
    });
    console.log("userRecord", userRecord);

    // const link = await auth.generateEmailVerificationLink(email);
    // await sendVerificationEmail(email, link);

    const newUser = {
      email,
      firstName: fName,
      lastName: lName,
      uid: userRecord.uid,
      phone,
      gender,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    await db.collection("users")
      .doc(userRecord.uid)
      .set(newUser);
    // res.json({id: ref.id, ...newUser});

    return res.status(201).json({newUser});
  } catch (error: any) {
    console.error("Registration failed:", error); // <-- key line
    res.status(400).json({error});
  }
});

// Get User details by uid
authRouter.get("/getUserDetails/:uid",
  async (req: Request, res: Response) => {
    try {
      const {uid} = req.params;
      const docRef = db.collection("users").doc(uid);
      const userSnap = await docRef.get();

      if (!userSnap.exists) {
        return res.status(404).json({error: "User not found"});
      } else {
        const user = userSnap.data();
        console.log(user);
        res.json(user); // userSnap.data() as User;
      }
    } catch (error: any) {
      console.error("Couldn't get user:", error); // <-- key line
      res.status(400).json({error});
    }
  });

// Get User details by email
authRouter.get("/getUserDetails/:email",
  async (req: Request, res: Response) => {
    const {email} = req.params;
    try {
      const userSnap = await db.collection("users")
        .where("email", "==", email)
        .limit(1)
        .get();

      if (!userSnap.empty) {
        const user = userSnap.docs[0].data();
        console.log(user);
        res.json(user);
      } else {
        return res.status(404).json({error: "User not found"});
      }
    } catch (error: any) {
      console.error("Couldn't get user:", error); // <-- key line
      res.status(400).json({error});
    }
  });

const sendValidation = async (email: string) => {
  const code = generateCode();
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + 10);

  console.log(code, email, "Generated Code");

  // Save to Firestore
  await db.collection("validations").add({
    email,
    code,
    expiry: admin.firestore.Timestamp.fromDate(expiry),
  });

  const emailData = {
    email,
    subject: "Verification Code",
    text: `Your verification code is ${code}`,
  };

  await sendEmail(emailData);
};

// Send verification code
authRouter.post("/send-verificationCode/:email", async (
  req: Request, res: Response
) => {
  const {email} = req.params;

  try {
    // Check email exist
    const snapshot = await db.collection("users")
      .where("email", "==", email)
      .get();

    if (!snapshot.empty) {
      await sendValidation(email); // send code
      return res.send({
        status: true,
        msg: "Validation code was sent to your email address",
      });
    } else {
      return res.send({status: false, msg: "Invalid email address!"});
    }
  } catch (error) {
    console.error(error);
    return res.status(500).send({msg: "Server error", error});
  }
});

authRouter.post("/verifyCode", async (req, res) => {
  const {email, code} = req.body;
  console.log("lll:", code, email);

  try {
    // Query for the email and code
    const snapshot = await db.collection("validations")
      .where("email", "==", email)
      .where("code", "==", code)
      .get();

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      const data = doc.data() as ValidationData;

      if (data.expiry.toDate() > new Date()) {
        return res.send({status: "Success"});
      } else {
        // Delete expired entries
        const deletePromises = snapshot.docs.map((doc) => doc.ref.delete());
        await Promise.all(deletePromises);

        await sendValidation(email); // resend new code

        return res.send({
          status: false,
          msg: "Expired code! A new code was sent to your email",
        });
      }
    } else {
      return res.send({status: false, msg: "Invalid code!"});
    }
  } catch (error) {
    console.error(error);
    return res.status(500).send({msg: "Server error", error});
  }
});

// Login - note: use Firebase client SDK to get ID token
authRouter.post("/login", async (req: Request, res: Response) => {
  res.status(400).json({
    error: "Use Firebase client SDK to log in and obtain ID token.",
  });
});

// Forgot password
authRouter.post("/forgot-password", async (
  req: Request, res: Response
) => {
  const {email} = req.body;
  try {
    const link = await auth.generatePasswordResetLink(email);
    res.json({resetLink: link});
  } catch (error: any) {
    res.status(400).json({error: error.message});
  }
});

// Change password (admin-only)
authRouter.post("/change-password", async (
  req: Request, res: Response
) => {
  const {email, newPassword} = req.body;

  try {
    const userSnap = await db.collection("users")
      .where("email", "==", email)
      .limit(1)
      .get();

    if (!userSnap.empty) {
      const user = userSnap.docs[0].data();
      const uid = user.uid;
      console.log(user);
      await auth.updateUser(uid, {password: newPassword});
      res.json({status: true, message: "Password updated"});
    } else {
      return res.status(404).json({error: "User not found"});
    }
    // const requesterRecord = await auth.getUser(requester.uid);
    /*
    if (!requesterRecord.customClaims?.admin) {
      return res.status(403).json({
        error: "Only admins can change passwords for others",
      });
    }
    */
  } catch (error: any) {
    res.status(400).json({error: error.message});
  }
});

// Email verification
authRouter.post("/send-verification-email", async (
  req: Request, res: Response
) => {
  const {email} = req.body;
  try {
    // const link = await auth.generateEmailVerificationLink(email);
    // await sendVerificationEmail(email, link);
    res.json({message: "Verification email sent"});
  } catch (error: any) {
    res.status(400).json({error: error.message});
  }
});

const generateCode = () => {
  let i=0;
  let code="";
  let tmp;
  while (i<6) {
    tmp = Math.round(Math.random()*10);
    if (tmp<10) {
      code += tmp;
      i++;
    }
  }
  return code;
};

export {authRouter};

/*
import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';

export const authenticate = (
  req: Request, res: Response, next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: No token provided' });
    return;
  }

  const idToken = authHeader.split('Bearer ')[1];

  admin
    .auth()
    .verifyIdToken(idToken)
    .then((decodedToken) => {
      (req as any).user = decodedToken;
      next();
    })
    .catch((error) => {
      console.error('Authentication error:', error);
      res.status(401).json({ error: 'Unauthorized' });
    });
};
*/
